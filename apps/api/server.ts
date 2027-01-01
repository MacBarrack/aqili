import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  BOOK_CATEGORIES,
  DEFAULT_VOTE_PRICE_KES_CENTS,
  DEFAULT_VOTE_PRICE_USD_CENTS,
  computeEffectivePrice,
  type AdCampaign,
  type BadgeItem,
  type BookTypography,
  type ChapterStyleMeta,
  type CurrencyCode,
  type GamificationProfile,
  type MissionItem,
  type MonetizationApplication,
  type PartnerApplication,
  type PartnershipType,
  type Publication,
  type PublicationFormat,
  type PublishingStatus,
  type StreakCalendarDay,
  type TopReaderInfo,
  type UserRole,
  type WriterFollowerInfo,
} from '../../packages/shared/types.ts';
import { fileURLToPath } from 'node:url';
import {
  addAuditLog,
  buildAwardsWithResults,
  ensureStoreReady,
  flushDb,
  getDb,
  getWriterBalanceUsdCents,
  hasPendingDbWrite,
  hashPassword,
  invalidateDbCache,
  isAdminRole,
  isPostgresStoreMode,
  makeInitials,
  matchesBootstrapAdminCredentials,
  newUuid,
  promoteOrCreateBootstrapAdmin,
  pushNotification,
  recomputeAuthorStats,
  recomputePublicationStats,
  saveDb,
  slugify,
  toPublicUser,
  verifyPassword,
  type StoredUser,
} from './server/store.ts';
import {
  cacheDel,
  cacheGet,
  cacheSet,
  checkRateLimit,
  isRedisConfigured,
  isTokenHashRevoked,
  revokeTokenHash,
} from './server/redis.ts';
import { checkPostgresConnection, isPostgresConfigured } from './database/index.ts';
import { formatSafePostgresError } from './database/pg-options.ts';
import {
  isDatabaseConfigured,
} from './server/supabase.ts';

dotenv.config({ path: ['.env.local', '.env'], override: false });

const configuredTokenSecret =
  process.env.SESSION_SECRET?.trim() ||
  process.env.AUTH_SECRET?.trim() ||
  process.env.JWT_SECRET?.trim();
const TOKEN_SECRET_ERROR =
  process.env.NODE_ENV === 'production' && (!configuredTokenSecret || configuredTokenSecret.length < 32)
    ? 'SESSION_SECRET must be configured with at least 32 characters in production.'
    : null;
if (TOKEN_SECRET_ERROR) {
  console.error(`[api] Configuration error: ${TOKEN_SECRET_ERROR}`);
}
const TOKEN_SECRET = configuredTokenSecret || crypto.randomBytes(32).toString('hex');

function asyncHandler(
  handler: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function isConfiguredEnvValue(value: string | undefined): boolean {
  const trimmed = value?.trim();
  return Boolean(
    trimmed &&
      !/(REPLACE_|YOUR_|PASSWORD|HOST)/i.test(trimmed)
  );
}

type PaystackMetadata = Record<string, string | number | null>;

interface PaystackCharge {
  reference: string;
  status: string;
  amount: number;
  currency: CurrencyCode;
  customerEmail: string;
  metadata: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPaystackCallbackUrl(): string | undefined {
  const appUrl =
    process.env.APP_URL?.trim() ||
    (process.env.VERCEL_URL?.trim() ? `https://${process.env.VERCEL_URL.trim()}` : '');
  if (!appUrl) return undefined;

  const base = new URL(appUrl);
  if (!['http:', 'https:'].includes(base.protocol)) {
    throw new Error('APP_URL must use HTTP or HTTPS.');
  }
  if (process.env.NODE_ENV === 'production' && base.protocol !== 'https:') {
    throw new Error('APP_URL must use HTTPS in production.');
  }
  return new URL('/api/v1/payments/paystack/return', base).toString();
}

async function initializePaystackTransaction(input: {
  email: string;
  amount: number;
  currency: CurrencyCode;
  reference: string;
  metadata: PaystackMetadata;
  channels?: string[];
}): Promise<{ reference: string; authorizationUrl: string }> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) throw new Error('Payment provider is not configured.');

  const callbackUrl = getPaystackCallbackUrl();
  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      email: input.email,
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      metadata: input.metadata,
      ...(input.channels ? { channels: input.channels } : {}),
      ...(callbackUrl ? { callback_url: callbackUrl } : {}),
    }),
  });
  const payload: unknown = await response.json();
  const data = isRecord(payload) && isRecord(payload.data) ? payload.data : undefined;
  const authorizationUrl =
    data && typeof data.authorization_url === 'string' ? data.authorization_url : '';
  const responseReference = data && typeof data.reference === 'string' ? data.reference : '';

  let checkoutUrl: URL | undefined;
  try {
    checkoutUrl = new URL(authorizationUrl);
  } catch {
    checkoutUrl = undefined;
  }

  if (
    !response.ok ||
    !isRecord(payload) ||
    payload.status !== true ||
    responseReference !== input.reference ||
    !checkoutUrl ||
    checkoutUrl.protocol !== 'https:' ||
    checkoutUrl.hostname !== 'checkout.paystack.com'
  ) {
    throw new Error('Paystack initialization failed.');
  }

  return { reference: input.reference, authorizationUrl: checkoutUrl.toString() };
}

function parsePaystackCharge(value: unknown): PaystackCharge | undefined {
  if (!isRecord(value) || !isRecord(value.customer) || !isRecord(value.metadata)) return undefined;
  const currency = value.currency;
  const amount = value.amount;
  const reference = value.reference;
  const customerEmail = value.customer.email;
  if (
    value.status !== 'success' ||
    typeof amount !== 'number' ||
    !Number.isSafeInteger(amount) ||
    (currency !== 'KES' && currency !== 'USD') ||
    typeof reference !== 'string' ||
    !reference ||
    typeof customerEmail !== 'string' ||
    !customerEmail
  ) {
    return undefined;
  }
  return {
    reference,
    status: value.status,
    amount,
    currency,
    customerEmail: customerEmail.toLowerCase(),
    metadata: value.metadata,
  };
}

function chargeMatchesMetadata(charge: PaystackCharge): boolean {
  return (
    charge.metadata.expectedAmount === charge.amount &&
    charge.metadata.currency === charge.currency
  );
}

function processVerifiedPaystackCharge(
  charge: PaystackCharge
): { purpose: string; returnPath: string; duplicate: boolean } | undefined {
  if (!chargeMatchesMetadata(charge)) return undefined;

  const purpose = charge.metadata.purpose;
  const userId = charge.metadata.userId;
  if (
    typeof purpose !== 'string' ||
    typeof userId !== 'string'
  ) {
    return undefined;
  }

  const returnPaths: Record<string, string> = {
    publication_purchase: '/reader/library?payment=success',
    writer_subscription: '/writer/subscription?payment=success',
    award_vote: '/awards?payment=success',
    reader_premium: '/reader/premium?payment=success',
  };
  const returnPath = returnPaths[purpose];
  if (!returnPath) return undefined;

  const db = getDb();
  const user = db.users.find(
    (candidate) =>
      candidate.id === userId &&
      candidate.status === 'active' &&
      candidate.email.toLowerCase() === charge.customerEmail
  );
  if (!user) return undefined;

  const alreadyProcessed =
    db.purchases.some((purchase) => purchase.reference === charge.reference) ||
    db.awardVotes.some((vote) => vote.paymentReference === charge.reference) ||
    db.subscriptions.some((subscription) => subscription.paymentReference === charge.reference) ||
    db.readerPremiumSubscriptions.some((subscription) => subscription.providerReference === charge.reference);
  if (alreadyProcessed) return { purpose, returnPath, duplicate: true };

  if (purpose === 'publication_purchase') {
    const publicationId = charge.metadata.publicationId;
    if (typeof publicationId !== 'string') return undefined;
    const publication = db.publications.find((item) => item.id === publicationId);
    if (!publication) return undefined;

    const paymentMethod = charge.metadata.paymentMethod;
    const allowedMethods = ['paystack_mpesa', 'paystack_card', 'paystack_bank'] as const;
    const method =
      typeof paymentMethod === 'string' &&
      allowedMethods.some((allowedMethod) => allowedMethod === paymentMethod)
        ? paymentMethod as (typeof allowedMethods)[number]
        : charge.currency === 'KES'
          ? 'paystack_mpesa'
          : 'paystack_card';
    const commissionRatePct = db.settings.commissionRatePct;
    const commissionAmountCents = Math.round((charge.amount * commissionRatePct) / 100);
    const idempotencyKey =
      typeof charge.metadata.idempotencyKey === 'string'
        ? charge.metadata.idempotencyKey
        : undefined;
    db.purchases.unshift({
      id: newUuid(),
      idempotencyKey,
      reference: charge.reference,
      userId: user.id,
      userName: user.name,
      publicationId: publication.id,
      publicationTitle: publication.title,
      authorId: publication.authorId,
      currency: charge.currency,
      paymentMethod: method,
      grossAmountCents: charge.amount,
      discountAmountCents: 0,
      netPaidCents: charge.amount,
      commissionRatePct,
      commissionAmountCents,
      writerEarningsCents: Math.max(0, charge.amount - commissionAmountCents),
      status: 'completed',
      createdAt: new Date().toISOString(),
    });
    if (!db.entitlements.some((item) => item.userId === user.id && item.publicationId === publication.id)) {
      db.entitlements.unshift({
        id: newUuid(),
        userId: user.id,
        publicationId: publication.id,
        acquiredVia: 'purchase',
        formats: publication.format,
        readingProgress: 0,
        lastChapterIndex: 0,
        listeningProgressSec: 0,
        completedReading: false,
        completedListening: false,
        acquiredAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
      });
      publication.acquisitionsCount += 1;
    }
    publication.purchasesCount += 1;
    pushNotification(
      user.id,
      `Receipt ${charge.reference}`,
      `Your purchase of ${publication.title} is confirmed and unlocked across devices.`,
      'purchase',
      '/reader/library'
    );
  } else if (purpose === 'writer_subscription') {
    const authorId = charge.metadata.authorId;
    const packageCode = charge.metadata.packageCode;
    if (typeof authorId !== 'string' || authorId !== user.authorId || typeof packageCode !== 'string') {
      return undefined;
    }
    const pkg = db.packages.find((item) => item.code === packageCode);
    if (!pkg) return undefined;
    const currentPeriodEnd = new Date(Date.now() + 30 * 86_400_000).toISOString();
    let subscription = db.subscriptions.find((item) => item.writerId === authorId);
    if (!subscription) {
      subscription = {
        id: newUuid(),
        writerId: authorId,
        packageId: pkg.id,
        packageCode: pkg.code,
        packageName: pkg.name,
        status: 'active',
        currentPeriodEnd,
        amountUsdCents: pkg.priceUsdCents,
        currency: charge.currency,
        paymentReference: charge.reference,
      };
      db.subscriptions.push(subscription);
    } else {
      subscription.packageId = pkg.id;
      subscription.packageCode = pkg.code;
      subscription.packageName = pkg.name;
      subscription.status = 'active';
      subscription.currentPeriodEnd = currentPeriodEnd;
      subscription.amountUsdCents = pkg.priceUsdCents;
      subscription.currency = charge.currency;
      subscription.paymentReference = charge.reference;
    }
    pushNotification(
      user.id,
      `${pkg.name} activated`,
      `Your ${pkg.name} plan payment is confirmed.`,
      'subscription',
      '/writer/subscription'
    );
  } else if (purpose === 'award_vote') {
    const awardId = charge.metadata.awardId;
    const authorId = charge.metadata.authorId;
    const votesCount = charge.metadata.votesCount;
    const unitPriceKesCents = charge.metadata.unitPriceKesCents;
    const amountKesCents = charge.metadata.amountKesCents;
    const unitPriceUsdCents = charge.metadata.unitPriceUsdCents;
    const amountUsdCents = charge.metadata.amountUsdCents;
    const paymentMethod = charge.metadata.paymentMethod;
    const allowedPaymentMethods = ['paystack_mpesa', 'paystack_card', 'paystack_bank'] as const;
    const validatedPaymentMethod =
      typeof paymentMethod === 'string'
        ? allowedPaymentMethods.find((method) => method === paymentMethod)
        : undefined;
    if (
      typeof awardId !== 'string' ||
      typeof authorId !== 'string' ||
      !Number.isSafeInteger(votesCount) ||
      Number(votesCount) < 1 ||
      Number(votesCount) > 100 ||
      !Number.isSafeInteger(unitPriceKesCents) ||
      !Number.isSafeInteger(amountKesCents) ||
      !Number.isSafeInteger(unitPriceUsdCents) ||
      !Number.isSafeInteger(amountUsdCents) ||
      Number(unitPriceKesCents) <= 0 ||
      Number(unitPriceUsdCents) <= 0 ||
      Number(amountKesCents) !== Number(unitPriceKesCents) * Number(votesCount) ||
      Number(amountUsdCents) !== Number(unitPriceUsdCents) * Number(votesCount) ||
      !validatedPaymentMethod
    ) {
      return undefined;
    }
    const award = db.awards.find((item) => item.id === awardId);
    const contestant = db.authors.find((item) => item.id === authorId);
    if (!award || !contestant || !award.nomineeAuthorIds.includes(authorId)) return undefined;
    const voteCount = Number(votesCount);
    const vote = {
      id: newUuid(),
      awardId: award.id,
      userId: user.id,
      voterName: user.name,
      authorId,
      votesCount: voteCount,
      currency: charge.currency,
      unitPriceKesCents: Number(unitPriceKesCents),
      amountKesCents: Number(amountKesCents),
      unitPriceUsdCents: Number(unitPriceUsdCents),
      amountUsdCents: Number(amountUsdCents),
      paymentMethod: validatedPaymentMethod,
      paymentReference: charge.reference,
      paymentStatus: 'paid' as const,
      createdAt: new Date().toISOString(),
    };
    db.awardVotes.push(vote);
    const amountLabel =
      charge.currency === 'USD'
        ? `$${(vote.amountUsdCents / 100).toFixed(2)} USD`
        : `KES ${Math.round(vote.amountKesCents / 100).toLocaleString()}`;
    pushNotification(
      user.id,
      `Vote receipt · ${amountLabel}`,
      `Your ${voteCount} vote${voteCount === 1 ? '' : 's'} for ${contestant.name} in "${award.title}" (Ref: ${charge.reference}) helps fund contestant gifts & rising global writers.`,
      'purchase',
      '/awards'
    );
    const contestantUser = db.users.find((candidate) => candidate.authorId === contestant.id);
    if (contestantUser && contestantUser.id !== user.id) {
      pushNotification(
        contestantUser.id,
        `+${voteCount} vote${voteCount === 1 ? '' : 's'} in ${award.title}`,
        `${user.name} contributed ${amountLabel} toward your nomination in "${award.title}".`,
        'system',
        '/awards'
      );
    }
    addAuditLog(
      user,
      'award.vote_paid',
      'award',
      award.id,
      `${voteCount} vote(s) for ${contestant.name} (${amountLabel}, ref ${charge.reference}).`
    );
  } else if (purpose === 'reader_premium') {
    const periodEnd = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const existingIndex = db.readerPremiumSubscriptions.findIndex((item) => item.userId === user.id);
    const subscription = {
      id: existingIndex >= 0
        ? db.readerPremiumSubscriptions[existingIndex].id
        : newUuid(),
      userId: user.id,
      status: 'active' as const,
      amountUsdCents: charge.currency === 'USD' ? charge.amount : db.settings.readerPremiumUsdCents ?? 799,
      amountKesCents: charge.currency === 'KES' ? charge.amount : db.settings.readerPremiumKesCents ?? 103071,
      currency: charge.currency,
      currentPeriodEnd: periodEnd,
      provider: 'paystack' as const,
      providerReference: charge.reference,
      createdAt: new Date().toISOString(),
    };
    if (existingIndex >= 0) db.readerPremiumSubscriptions[existingIndex] = subscription;
    else db.readerPremiumSubscriptions.unshift(subscription);
    user.premium = true;
    user.premiumEndsAt = periodEnd;
  }

  saveDb();
  void invalidateCatalogCache();
  return { purpose, returnPath, duplicate: false };
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, iat: Date.now(), exp: Date.now() + 7 * 86_400_000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (typeof parsed.exp === 'number' && parsed.exp < Date.now()) return null;
    return typeof parsed.sub === 'string' ? parsed.sub : null;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  user?: StoredUser;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function extractUser(req: AuthedRequest): Promise<StoredUser | undefined> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return undefined;
  const token = header.slice(7).trim();
  const userId = verifyToken(token);
  if (userId) {
    const revoked = await isTokenHashRevoked(hashToken(token));
    if (revoked) return undefined;
    return getDb().users.find((u) => u.id === userId && u.status === 'active');
  }
  return undefined;
}

async function attachOptionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    req.user = await extractUser(req);
    next();
  } catch (err) {
    next(err);
  }
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await extractUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await extractUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!isAdminRole(user.roles)) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

async function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await extractUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!user.roles.includes('super_admin')) {
      res.status(403).json({ error: 'Super Administrator role required for this action.' });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function rateLimit(prefix: string, limit: number, windowSec: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const result = await checkRateLimit(`${prefix}:${ip}`, limit, windowSec);
      if (!result.allowed) {
        res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

const BOOTSTRAP_CACHE_KEY = 'aqili:bootstrap';
async function invalidateCatalogCache() {
  await cacheDel([BOOTSTRAP_CACHE_KEY]);
}

function stripChaptersForPublic(pub: Publication): Publication {
  return {
    ...pub,
    chapters: pub.chapters.map((ch) => ({
      ...ch,
      content: ch.isPreview ? ch.content : `${ch.content.slice(0, 140)}…`,
      audioUrl: ch.isPreview ? ch.audioUrl : undefined,
    })),
  };
}

function hasFullAccess(user: StoredUser | undefined, pub: Publication): boolean {
  if (pub.isFree) return true;
  if (!user) return false;
  if (isAdminRole(user.roles)) return true;
  if (user.authorId && user.authorId === pub.authorId) return true;
  const db = getDb();
  return db.entitlements.some((e) => e.userId === user.id && e.publicationId === pub.id);
}

function hasActiveReaderPremium(user: StoredUser | undefined): boolean {
  if (!user) return false;
  const db = getDb();
  return db.readerPremiumSubscriptions.some(
    (subscription) =>
      subscription.userId === user.id &&
      (subscription.status === 'active' || subscription.status === 'trial') &&
      new Date(subscription.currentPeriodEnd).getTime() > Date.now()
  );
}

const app = express();
app.set('trust proxy', 1);
app.use('/api/v1/payments/webhooks/paystack', express.raw({ type: 'application/json', limit: '5mb' }));
app.use(express.json({ limit: '5mb' }));

const UPLOADS_DIR = path.resolve(
  process.env.AQILI_STORAGE_DIR?.trim()
    ? path.join(process.env.AQILI_STORAGE_DIR.trim(), 'uploads')
    : path.join(process.cwd(), 'public', 'uploads')
);
const PORTRAITS_DIR = path.join(UPLOADS_DIR, 'portraits');
const COVERS_DIR = path.join(UPLOADS_DIR, 'covers');
const AUDIO_DIR = path.join(UPLOADS_DIR, 'audio');
const MANUSCRIPTS_DIR = path.join(UPLOADS_DIR, 'manuscripts');

function isEphemeralStorage(): boolean {
  if (process.env.VERCEL && !process.env.AQILI_STORAGE_DIR?.trim()) return true;
  const storageDir = process.env.AQILI_STORAGE_DIR?.trim();
  if (!storageDir) return false;
  const resolved = path.resolve(storageDir);
  const tmpRoot = path.resolve(os.tmpdir());
  return resolved.startsWith(tmpRoot + path.sep) || resolved === tmpRoot;
}

function isSafePortraitUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/uploads/portraits/') && !trimmed.includes('..')) return trimmed.slice(0, 300);
  if (/^https:\/\/.+/i.test(trimmed)) return trimmed.slice(0, 500);
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= 500_000) {
    return trimmed;
  }
  return undefined;
}

function isSafeAudioUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/uploads/audio/') && !trimmed.includes('..')) return trimmed.slice(0, 300);
  if (/^https:\/\/.+/i.test(trimmed)) return trimmed.slice(0, 500);
  return undefined;
}

function isSafeCoverUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/uploads/covers/') && !trimmed.includes('..')) return trimmed.slice(0, 300);
  if (trimmed.startsWith('/images/') && !trimmed.includes('..')) return trimmed.slice(0, 300);
  if (/^https:\/\/.+/i.test(trimmed)) return trimmed.slice(0, 500);
  // Allow compact compressed inline WebP/JPEG/PNG data URLs for serverless persistence
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 480_000) {
    return trimmed;
  }
  return undefined;
}

function isSafePdfUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/uploads/manuscripts/') && !trimmed.includes('..')) return trimmed.slice(0, 300);
  if (/^https:\/\/.+/i.test(trimmed)) return trimmed.slice(0, 500);
  return undefined;
}

const VALID_FONTS = new Set(['serif', 'sans', 'georgia', 'playfair', 'mono']);
const VALID_ALIGNS = new Set(['left', 'center', 'justify']);

function sanitizeStyleMeta(raw: unknown): ChapterStyleMeta | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const fontFamily = typeof obj.fontFamily === 'string' && VALID_FONTS.has(obj.fontFamily)
    ? (obj.fontFamily as ChapterStyleMeta['fontFamily'])
    : undefined;
  const fontSize = typeof obj.fontSize === 'number' && Number.isFinite(obj.fontSize)
    ? Math.min(28, Math.max(14, Math.round(obj.fontSize)))
    : undefined;
  const textColor = typeof obj.textColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.textColor)
    ? obj.textColor
    : undefined;
  const align = typeof obj.align === 'string' && VALID_ALIGNS.has(obj.align)
    ? (obj.align as ChapterStyleMeta['align'])
    : undefined;
  if (!fontFamily && !fontSize && !textColor && !align) return undefined;
  return { fontFamily, fontSize, textColor, align };
}

function sanitizeBookTypography(raw: unknown): BookTypography | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const fontFamily = typeof obj.fontFamily === 'string' && VALID_FONTS.has(obj.fontFamily)
    ? (obj.fontFamily as BookTypography['fontFamily'])
    : 'serif';
  const fontSize = typeof obj.fontSize === 'number' && Number.isFinite(obj.fontSize)
    ? Math.min(28, Math.max(14, Math.round(obj.fontSize)))
    : 18;
  const textColor = typeof obj.textColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.textColor)
    ? obj.textColor
    : '#1A1A1A';
  const bgColor = typeof obj.bgColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.bgColor)
    ? obj.bgColor
    : undefined;
  return { fontFamily, fontSize, textColor, bgColor };
}

function sanitizeWaveformPeaks(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return raw
    .slice(0, 120)
    .map((v) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0.05, Number(v.toFixed(2)))) : 0.25));
}

function sanitizePlainHtml(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 600_000);
  if (!trimmed) return undefined;
  // Strip script/style/iframe/event handlers defensively
  return trimmed
    .replace(/<(script|style|iframe|object|embed|form|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|link|meta)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

function toDayKey(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function recordUserActivityDate(user: StoredUser, when: Date | string = new Date()): void {
  const key = toDayKey(when);
  const current = Array.isArray(user.activityDates) ? user.activityDates : [];
  if (!current.includes(key)) {
    user.activityDates = [...current, key].sort().slice(-180);
  }
}

function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const local = parts[0];
  const domain = parts[1];
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, Math.min(4, local.length - visible.length)))}@${domain}`;
}

function computeStreakMetrics(activityDateCounts: Map<string, number>): {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  checkedInToday: boolean;
  calendarDays: StreakCalendarDay[];
} {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const todayKey = toDayKey(today);
  const activeSet = new Set(
    Array.from(activityDateCounts.entries())
      .filter(([, count]) => count > 0)
      .map(([k]) => k)
  );
  const sortedDates = Array.from(activeSet).sort();

  let longestStreak = 0;
  let running = 0;
  let prevMs: number | null = null;
  for (const ds of sortedDates) {
    const ms = new Date(`${ds}T00:00:00Z`).getTime();
    if (prevMs !== null && Math.round((ms - prevMs) / 86_400_000) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevMs = ms;
  }

  let currentStreak = 0;
  const cursor = new Date(today);
  if (!activeSet.has(todayKey)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (activeSet.has(toDayKey(cursor))) {
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const calendarDays: StreakCalendarDay[] = [];
  for (let i = 83; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toDayKey(d);
    const count = activityDateCounts.get(key) || 0;
    calendarDays.push({
      date: key,
      count,
      active: count > 0,
      isToday: key === todayKey,
    });
  }

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: activeSet.size,
    checkedInToday: activeSet.has(todayKey),
    calendarDays,
  };
}

function buildGamificationProfile(user: StoredUser): GamificationProfile {
  const db = getDb();
  const counts = new Map<string, number>();
  const bump = (rawDate?: string) => {
    if (!rawDate) return;
    const key = toDayKey(rawDate);
    counts.set(key, (counts.get(key) || 0) + 1);
  };

  for (const d of user.activityDates || []) bump(d);
  bump(user.createdAt);

  const userEnts = db.entitlements.filter((e) => e.userId === user.id);
  const userPurchases = db.purchases.filter((p) => p.userId === user.id && p.status === 'completed');
  const userReviews = db.reviews.filter((r) => r.userId === user.id);
  const userFollows = db.follows.filter((f) => f.userId === user.id);
  const userBookmarks = db.bookmarks.filter((b) => b.userId === user.id);
  const userNotes = db.notes.filter((n) => n.userId === user.id);

  userEnts.forEach((e) => { bump(e.acquiredAt); bump(e.lastActivityAt); });
  userPurchases.forEach((p) => bump(p.createdAt));
  userReviews.forEach((r) => bump(r.createdAt));
  userFollows.forEach((f) => bump(f.createdAt));
  userBookmarks.forEach((b) => bump(b.createdAt));
  userNotes.forEach((n) => bump(n.createdAt));

  db.auditLogs
    .filter((l) => l.actorId === user.id)
    .slice(0, 120)
    .forEach((l) => bump(l.createdAt));

  const writerPubs = user.authorId ? db.publications.filter((p) => p.authorId === user.authorId) : [];
  const writerAuthor = user.authorId ? db.authors.find((a) => a.id === user.authorId) : undefined;
  const writerPubIds = new Set(writerPubs.map((p) => p.id));
  const writerSales = user.authorId
    ? db.purchases.filter((p) => p.authorId === user.authorId && p.status === 'completed')
    : [];
  const writerFollowers = user.authorId
    ? Math.max(writerAuthor?.followersCount || 0, db.follows.filter((f) => f.authorId === user.authorId).length)
    : 0;
  const writerReviewsReceived = user.authorId
    ? db.reviews.filter((r) => writerPubIds.has(r.targetId) || r.targetId === user.authorId).length
    : 0;
  const hasAudioPub = writerPubs.some((p) => p.format === 'audiobook' || p.format === 'bundle' || p.chapters.some((c) => Boolean(c.audioUrl)));
  const publishedWriterCount = writerPubs.filter((p) => p.status === 'published').length;
  writerPubs.forEach((p) => { bump(p.createdAt); bump(p.updatedAt); });

  const streak = computeStreakMetrics(counts);
  const completedReads = userEnts.filter((e) => e.completedReading).length;
  const listeningBooks = userEnts.filter((e) => (e.listeningProgressSec || 0) > 0 || e.completedListening).length;
  const totalNotesAndBookmarks = userBookmarks.length + userNotes.length;

  const readerBadges: BadgeItem[] = [
    {
      id: 'reader_first_chapter',
      track: 'reader',
      title: 'First Chapter',
      description: 'Add your first book or audiobook to your library.',
      tier: 'bronze',
      symbol: 'book',
      unlocked: userEnts.length >= 1,
      progress: Math.min(1, userEnts.length),
      target: 1,
    },
    {
      id: 'reader_7day_flame',
      track: 'reader',
      title: '7-Day Flame',
      description: 'Stay active reading or listening for 7 consecutive days.',
      tier: 'silver',
      symbol: 'flame',
      unlocked: streak.longestStreak >= 7,
      progress: Math.min(7, streak.longestStreak),
      target: 7,
    },
    {
      id: 'reader_night_listener',
      track: 'reader',
      title: 'Night Listener',
      description: 'Listen to an audiobook track inside AQILI.',
      tier: 'bronze',
      symbol: 'headphones',
      unlocked: listeningBooks >= 1,
      progress: Math.min(1, listeningBooks),
      target: 1,
    },
    {
      id: 'reader_book_critic',
      track: 'reader',
      title: 'Voice of Insight',
      description: 'Write 2 thoughtful reviews for books or audiobooks.',
      tier: 'gold',
      symbol: 'star',
      unlocked: userReviews.length >= 2,
      progress: Math.min(2, userReviews.length),
      target: 2,
    },
    {
      id: 'reader_curator',
      track: 'reader',
      title: 'Shelf Curator',
      description: 'Collect 5 titles in your library and follow 2 authors.',
      tier: 'gold',
      symbol: 'library',
      unlocked: userEnts.length >= 5 && userFollows.length >= 2,
      progress: Math.min(5, userEnts.length) + Math.min(2, userFollows.length),
      target: 7,
    },
    {
      id: 'reader_30day_scholar',
      track: 'reader',
      title: '30-Day Scholar',
      description: 'Reach a 30-day streak or finish 3 full editions.',
      tier: 'platinum',
      symbol: 'crown',
      unlocked: streak.longestStreak >= 30 || completedReads >= 3,
      progress: Math.min(30, Math.max(streak.longestStreak, completedReads * 10)),
      target: 30,
    },
  ];

  const writerBadges: BadgeItem[] = [
    {
      id: 'writer_first_manuscript',
      track: 'writer',
      title: 'First Manuscript',
      description: 'Create and save your first book in Writer Studio.',
      tier: 'bronze',
      symbol: 'quill',
      unlocked: writerPubs.length >= 1,
      progress: Math.min(1, writerPubs.length),
      target: 1,
    },
    {
      id: 'writer_voice_of_story',
      track: 'writer',
      title: 'Voice of Story',
      description: 'Upload or publish an audiobook track.',
      tier: 'silver',
      symbol: 'mic',
      unlocked: hasAudioPub,
      progress: hasAudioPub ? 1 : 0,
      target: 1,
    },
    {
      id: 'writer_studio_streak',
      track: 'writer',
      title: 'Studio Streak',
      description: 'Log in and craft inside AQILI for 7 days.',
      tier: 'silver',
      symbol: 'spark',
      unlocked: streak.longestStreak >= 7,
      progress: Math.min(7, streak.longestStreak),
      target: 7,
    },
    {
      id: 'writer_published_author',
      track: 'writer',
      title: 'Published Author',
      description: 'Have at least 1 title approved and live on AQILI.',
      tier: 'gold',
      symbol: 'compass',
      unlocked: publishedWriterCount >= 1,
      progress: Math.min(1, publishedWriterCount),
      target: 1,
    },
    {
      id: 'writer_crowd_favorite',
      track: 'writer',
      title: 'Crowd Favorite',
      description: 'Reach 5 followers or earn 3 reader reviews.',
      tier: 'gold',
      symbol: 'heart',
      unlocked: writerFollowers >= 5 || writerReviewsReceived >= 3,
      progress: Math.min(5, Math.max(writerFollowers, writerReviewsReceived)),
      target: 5,
    },
    {
      id: 'writer_bestseller_quill',
      track: 'writer',
      title: 'Bestseller Quill',
      description: 'Achieve 10 reader purchases across your catalog.',
      tier: 'platinum',
      symbol: 'trophy',
      unlocked: writerSales.length >= 10,
      progress: Math.min(10, writerSales.length),
      target: 10,
    },
  ];

  const claimedSet = new Set(user.claimedMissionIds || []);
  const missions: MissionItem[] = [
    {
      id: 'm_daily_checkin',
      track: 'reader',
      cadence: 'daily',
      title: 'Daily Reading Check-In',
      description: 'Check in today to keep your reading streak alive.',
      progress: streak.checkedInToday ? 1 : 0,
      target: 1,
      xpReward: 40,
      completed: streak.checkedInToday,
      claimed: claimedSet.has('m_daily_checkin'),
    },
    {
      id: 'm_save_note',
      track: 'reader',
      cadence: 'weekly',
      title: 'Bookmark or Highlight',
      description: 'Save 2 bookmarks or reading notes across any book.',
      progress: Math.min(2, totalNotesAndBookmarks),
      target: 2,
      xpReward: 80,
      completed: totalNotesAndBookmarks >= 2,
      claimed: claimedSet.has('m_save_note'),
    },
    {
      id: 'm_follow_author',
      track: 'reader',
      cadence: 'milestone',
      title: 'Follow Creators',
      description: 'Follow 2 independent authors on AQILI.',
      progress: Math.min(2, userFollows.length),
      target: 2,
      xpReward: 100,
      completed: userFollows.length >= 2,
      claimed: claimedSet.has('m_follow_author'),
    },
    {
      id: 'm_leave_review',
      track: 'reader',
      cadence: 'milestone',
      title: 'Share a Reader Review',
      description: 'Post a rating and review on a book or audiobook.',
      progress: Math.min(1, userReviews.length),
      target: 1,
      xpReward: 120,
      completed: userReviews.length >= 1,
      claimed: claimedSet.has('m_leave_review'),
    },
    ...(user.roles.includes('writer')
      ? [
          {
            id: 'mw_draft_book',
            track: 'writer' as const,
            cadence: 'milestone' as const,
            title: 'Ship Your Manuscript',
            description: 'Publish or draft a book inside Writer Studio.',
            progress: Math.min(1, writerPubs.length),
            target: 1,
            xpReward: 150,
            completed: writerPubs.length >= 1,
            claimed: claimedSet.has('mw_draft_book'),
          },
          {
            id: 'mw_upload_audio',
            track: 'writer' as const,
            cadence: 'milestone' as const,
            title: 'Record an Audio Track',
            description: 'Attach an audiobook track or release a bundle.',
            progress: hasAudioPub ? 1 : 0,
            target: 1,
            xpReward: 160,
            completed: hasAudioPub,
            claimed: claimedSet.has('mw_upload_audio'),
          },
          {
            id: 'mw_reply_review',
            track: 'writer' as const,
            cadence: 'weekly' as const,
            title: 'Engage Your Readers',
            description: 'Earn your first reader review on any published work.',
            progress: Math.min(1, writerReviewsReceived),
            target: 1,
            xpReward: 120,
            completed: writerReviewsReceived >= 1,
            claimed: claimedSet.has('mw_reply_review'),
          },
        ]
      : []),
  ];

  const unlockedCount = [...readerBadges, ...writerBadges].filter((b) => b.unlocked).length;
  const xp = (user.xpBonus || 0) + streak.totalActiveDays * 25 + unlockedCount * 75 + userEnts.length * 30;
  const level = Math.max(1, Math.floor(xp / 300) + 1);
  const nextLevelXp = level * 300;
  const LEVEL_TITLES = ['Reader', 'Page Turner', 'Curator', 'Story Keeper', 'Literary Fellow', 'AQILI Luminary'];
  const levelTitle = LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)];

  return {
    ...streak,
    level,
    xp,
    nextLevelXp,
    levelTitle,
    readerBadges,
    writerBadges,
    missions,
  };
}

const VALID_PAYOUT_PREFS = new Set(['mpesa', 'airtel_money', 'buy_goods', 'bank', 'card']);
const VALID_PAYOUT_CHANNELS = new Set(['mpesa', 'airtel_money', 'buy_goods', 'bank', 'mobile_money']);

app.use('/uploads', express.static(UPLOADS_DIR, {
  acceptRanges: true,
  maxAge: '7d',
  setHeaders(res, filePath) {
    if (filePath.includes(`${path.sep}covers${path.sep}`) || filePath.includes(`${path.sep}portraits${path.sep}`)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  },
}));

// Security headers & CORS
const allowedOrigins = new Set<string>(
  [
    process.env.APP_URL?.trim(),
    process.env.VERCEL_URL?.trim() ? `https://${process.env.VERCEL_URL.trim()}` : undefined,
    ...(process.env.ALLOWED_ORIGINS?.split(',').map((s) => s.trim()) || []),
  ]
    .filter((v): v is string => Boolean(v))
    .map((v) => {
      try {
        return new URL(v).origin;
      } catch {
        return '';
      }
    })
    .filter(Boolean)
);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const origin = req.headers.origin;
  if (origin) {
    const isDevLocal =
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    if (allowedOrigins.has(origin) || isDevLocal) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Idempotency-Key');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const api = express.Router();

// Ensure PostgreSQL store is loaded before routes and flushed before responding on writes.
api.use(async (req, res, next) => {
  if (req.path === '/health') {
    next();
    return;
  }
  if (TOKEN_SECRET_ERROR) {
    res.status(503).json({ error: `The API service is misconfigured: ${TOKEN_SECRET_ERROR}` });
    return;
  }
  if (
    process.env.NODE_ENV === 'production' &&
    !isPostgresStoreMode() &&
    process.env.AQILI_STORE_DRIVER !== 'json'
  ) {
    res.status(503).json({
      error: 'The API service is misconfigured: DATABASE_URL must be configured in production.',
    });
    return;
  }
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  const isViewCounter = req.method === 'POST' && /^\/publications\/[^/]+\/view$/.test(req.path);
  try {
    await ensureStoreReady({ forceRefresh: isMutation && !isViewCounter, maxAgeMs: 5000 });
  } catch (err) {
    const safe = formatSafePostgresError(err);
    console.error(`[api] Store initialization failed (${safe.code}):`, err instanceof Error ? err.message : err);
    res.status(503).json({
      error: isPostgresStoreMode() ? safe.message : 'Database service is temporarily unavailable.',
      code: safe.code,
    });
    return;
  }

  if (isMutation && isPostgresStoreMode()) {
    const originalJson = res.json.bind(res);
    let flushed = false;
    res.json = ((body?: unknown) => {
      if (flushed || !hasPendingDbWrite()) {
        return originalJson(body);
      }
      flushed = true;
      flushDb()
        .then(() => originalJson(body))
        .catch((err) => {
          const safe = formatSafePostgresError(err);
          invalidateDbCache();
          console.error(`[api] Failed persisting database changes (${safe.code}):`, err instanceof Error ? err.message : err);
          if (!res.headersSent) {
            res.status(500);
            originalJson({ error: safe.message, code: safe.code });
          }
        });
      return res;
    }) as Response['json'];
  }

  next();
});

// ---------- HEALTH / ENV READINESS (booleans only, never exposes secrets) ----------
async function handleHealth(_req: Request, res: Response) {
  const postgres = await checkPostgresConnection();
  const pgMode = isPostgresStoreMode();
  const dbMissingInProd =
    process.env.NODE_ENV === 'production' && !pgMode && process.env.AQILI_STORE_DRIVER !== 'json';
  const healthy = (!pgMode || postgres.ok) && !TOKEN_SECRET_ERROR && !dbMissingInProd;
  res.status(healthy ? 200 : 503).json({
    ok: healthy,
    storeMode: pgMode ? 'postgres' : 'json',
    services: {
      postgresConfigured: isPostgresConfigured(),
      postgresConnected: postgres.ok,
      redisConfigured: isRedisConfigured(),
      databaseConfigured: isDatabaseConfigured(),
      paystackConfigured:
        isConfiguredEnvValue(process.env.PAYSTACK_SECRET_KEY) &&
        isConfiguredEnvValue(process.env.PAYSTACK_PUBLIC_KEY),
      smtpConfigured:
        isConfiguredEnvValue(process.env.SMTP_HOST) &&
        isConfiguredEnvValue(process.env.SMTP_USER) &&
        isConfiguredEnvValue(process.env.SMTP_PASS),
      sessionSecretConfigured: !TOKEN_SECRET_ERROR && isConfiguredEnvValue(process.env.SESSION_SECRET),
    },
    ...(healthy
      ? {}
      : {
          diagnostics: {
            ...(TOKEN_SECRET_ERROR ? { sessionSecretError: TOKEN_SECRET_ERROR } : {}),
            ...(dbMissingInProd ? { databaseError: 'DATABASE_URL must be configured in production.' } : {}),
            ...(pgMode && !postgres.ok
              ? { postgresErrorCode: postgres.errorCode, postgresError: postgres.error }
              : {}),
          },
        }),
  });
}

app.get('/', (_req, res) => {
  res.json({ service: 'aqili-api', ok: true, health: '/api/v1/health' });
});
app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});
app.get('/health', handleHealth);
api.get('/health', handleHealth);

// ---------- BOOTSTRAP / PUBLIC MARKETPLACE (Redis-cached) ----------
api.get('/bootstrap', async (_req, res, next) => {
  try {
  const cached = await cacheGet<Record<string, unknown>>(BOOTSTRAP_CACHE_KEY);
  if (cached) {
    res.json(cached);
    return;
  }
  const db = getDb();
  const published = db.publications.filter((p) => p.status === 'published');
  const categoryMap = new Map<string, { name: string; slug: string; count: number }>();
  for (const name of BOOK_CATEGORIES) {
    const slug = slugify(name);
    categoryMap.set(slug, { name, slug, count: 0 });
  }
  for (const pub of published) {
    const existing = categoryMap.get(pub.categorySlug);
    if (existing) {
      existing.count += 1;
    } else {
      categoryMap.set(pub.categorySlug, { name: pub.category, slug: pub.categorySlug, count: 1 });
    }
  }
  const premiumAuthorIds = new Set<string>();
  for (const sub of db.subscriptions) {
    if (sub.packageCode === 'premium' && (sub.status === 'active' || sub.status === 'trial')) {
      premiumAuthorIds.add(sub.writerId);
    }
  }
  const payload = {
    publications: published.map((pub) => ({
      ...stripChaptersForPublic(pub),
      authorIsPremium: premiumAuthorIds.has(pub.authorId),
    })),
    authors: db.authors,
    offers: db.offers.filter((o) => o.status === 'active'),
    reviews: db.reviews,
    packages: db.packages,
    categories: Array.from(categoryMap.values()).sort((a, b) => b.count - a.count),
    settings: db.settings,
  };
  await cacheSet(BOOTSTRAP_CACHE_KEY, payload, 60);
  res.json(payload);
  } catch (err) {
    next(err);
  }
});

// ---------- AUTH ----------
api.post('/auth/register', rateLimit('auth-register', 10, 60), (req, res) => {
  const db = getDb();
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const wantWriter = Boolean(req.body?.activateWriter);
  const currency: CurrencyCode = req.body?.currency === 'KES' ? 'KES' : 'USD';

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }
  if (db.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = newUuid();
  let authorId: string | undefined;

  if (wantWriter) {
    authorId = newUuid();
    const baseSlug = slugify(name) || `author-${Date.now()}`;
    const slug = db.authors.some((a) => a.slug === baseSlug) ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    db.authors.push({
      id: authorId,
      userId,
      slug,
      name,
      headline: 'Independent Author on AQILI',
      bio: `${name} publishes ebooks and audiobooks on AQILI.`,
      location: 'Global',
      initials: makeInitials(name),
      avatarBg: '#2C6E6A',
      ratingAvg: 0,
      ratingCount: 0,
      followersCount: 0,
      publicationsCount: 0,
      verified: false,
    });
    const basicPkg = db.packages.find((p) => p.code === 'basic') || db.packages[0];
    if (basicPkg) {
      db.subscriptions.push({
        id: newUuid(),
        writerId: authorId,
        packageId: basicPkg.id,
        packageCode: basicPkg.code,
        packageName: basicPkg.name,
        status: 'trial',
        trialStartedAt: new Date().toISOString(),
        trialEndsAt: new Date(Date.now() + basicPkg.trialDays * 86_400_000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + basicPkg.trialDays * 86_400_000).toISOString(),
        amountUsdCents: basicPkg.priceUsdCents,
        currency,
      });
    }
  }

  const newUser: StoredUser = {
    id: userId,
    email,
    name,
    initials: makeInitials(name),
    roles: wantWriter ? ['reader', 'writer'] : ['reader'],
    status: 'active',
    preferredCurrency: currency,
    preferredLanguage: 'English',
    authorId,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  pushNotification(
    userId,
    'Welcome to AQILI',
    wantWriter
      ? 'Your Reader & Writer account is ready with a 14-day Basic trial.'
      : 'Explore independent ebooks, audiobooks, and free open editions.',
    'system',
    wantWriter ? '/writer' : '/discover'
  );
  saveDb();

  const token = signToken(newUser.id);
  res.status(201).json({ token, user: toPublicUser(newUser) });
});

api.post('/auth/login', rateLimit('auth-login', 15, 60), (req, res) => {
  const db = getDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const isBootstrapMatch = matchesBootstrapAdminCredentials(email, password);
  let user = db.users.find((u) => u.email.toLowerCase() === email);

  if (user && user.status === 'revoked') {
    res.status(403).json({
      error: `This account has been permanently revoked${user.revokedReason ? `: ${user.revokedReason}` : '. Contact lteaqili@gmail.com for appeals.'}`,
    });
    return;
  }
  if (user && user.status === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended. Contact support.' });
    return;
  }

  if (!user && isBootstrapMatch) {
    if (promoteOrCreateBootstrapAdmin(db, { syncPasswordAlways: true })) {
      saveDb();
    }
    user = db.users.find((u) => u.email.toLowerCase() === email);
  }

  const passwordValid = Boolean(user && verifyPassword(password, user.passwordHash));
  if (!user || (!passwordValid && !isBootstrapMatch)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (isBootstrapMatch) {
    const promoted = promoteOrCreateBootstrapAdmin(db, { syncPasswordAlways: true });
    if (promoted) {
      saveDb();
    }
  }

  recordUserActivityDate(user);
  addAuditLog(user, 'auth.login', 'user', user.id, `User signed in (${user.email})`);
  saveDb();

  const token = signToken(user.id);
  res.json({ token, user: toPublicUser(user) });
});

api.post('/auth/logout', asyncHandler(async (req, res) => {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    await revokeTokenHash(hashToken(token), 7 * 86_400);
  }
  res.json({ ok: true });
}));

api.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const author = user.authorId ? db.authors.find((a) => a.id === user.authorId) : undefined;
  res.json({ user: toPublicUser(user), author });
});

api.patch('/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : undefined;
  const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 500) : undefined;
  const currency = req.body?.preferredCurrency === 'KES' || req.body?.preferredCurrency === 'USD'
    ? req.body.preferredCurrency
    : undefined;
  const preferredLanguage = typeof req.body?.preferredLanguage === 'string'
    ? req.body.preferredLanguage.trim().slice(0, 40)
    : undefined;
  if (name && name.length >= 2) {
    user.name = name.slice(0, 80);
    user.initials = makeInitials(user.name);
  }
  if (bio !== undefined) user.bio = bio;
  if (currency) user.preferredCurrency = currency;
  if (preferredLanguage && preferredLanguage.length >= 2) {
    user.preferredLanguage = preferredLanguage;
  }
  if (req.body?.notificationPrefs && typeof req.body.notificationPrefs === 'object') {
    const raw = req.body.notificationPrefs as Record<string, unknown>;
    const current = user.notificationPrefs ?? {
      emailUpdates: true,
      salesAlerts: true,
      releaseAlerts: true,
      marketing: false,
    };
    user.notificationPrefs = {
      emailUpdates: typeof raw.emailUpdates === 'boolean' ? raw.emailUpdates : current.emailUpdates,
      salesAlerts: typeof raw.salesAlerts === 'boolean' ? raw.salesAlerts : current.salesAlerts,
      releaseAlerts: typeof raw.releaseAlerts === 'boolean' ? raw.releaseAlerts : current.releaseAlerts,
      marketing: typeof raw.marketing === 'boolean' ? raw.marketing : current.marketing,
    };
  }
  if (req.body?.billingContact && typeof req.body.billingContact === 'object') {
    const raw = req.body.billingContact as Record<string, unknown>;
    const current = user.billingContact ?? {};
    const rawPref = typeof raw.payoutPreference === 'string' ? raw.payoutPreference : '';
    const pref = VALID_PAYOUT_PREFS.has(rawPref)
      ? (rawPref as 'mpesa' | 'airtel_money' | 'buy_goods' | 'bank' | 'card')
      : current.payoutPreference;
    const payoutProvider = typeof raw.payoutProvider === 'string'
      ? raw.payoutProvider.trim().slice(0, 80) || undefined
      : current.payoutProvider;
    let safeMask = current.payoutMask;
    if (typeof raw.payoutMask === 'string') {
      const cleaned = raw.payoutMask.trim().slice(0, 64);
      if (!cleaned) {
        safeMask = undefined;
      } else {
        // Never persist full card/account numbers; keep only masked hint + last 4 digits when long digit sequences appear.
        const digitsOnly = cleaned.replace(/\D/g, '');
        if (digitsOnly.length >= 10) {
          safeMask = `•••• ${digitsOnly.slice(-4)}`;
        } else {
          safeMask = cleaned;
        }
      }
    }
    const billingEmail = typeof raw.billingEmail === 'string'
      ? raw.billingEmail.trim().toLowerCase().slice(0, 120)
      : current.billingEmail;
    user.billingContact = {
      companyName: typeof raw.companyName === 'string' ? raw.companyName.trim().slice(0, 100) : current.companyName,
      billingEmail: billingEmail && billingEmail.includes('@') ? billingEmail : billingEmail === '' ? undefined : current.billingEmail,
      country: typeof raw.country === 'string' ? raw.country.trim().slice(0, 60) : current.country,
      payoutPreference: pref,
      payoutProvider,
      payoutMask: safeMask,
    };
  }
  if (req.body?.avatarUrl === null || req.body?.avatarUrl === '') {
    user.avatarUrl = undefined;
    if (user.authorId) {
      const linkedAuthor = getDb().authors.find((a) => a.id === user.authorId);
      if (linkedAuthor) linkedAuthor.portraitUrl = undefined;
    }
  } else if (typeof req.body?.avatarUrl === 'string') {
    const safeUrl = isSafePortraitUrl(req.body.avatarUrl);
    if (safeUrl) {
      user.avatarUrl = safeUrl;
      if (user.authorId) {
        const linkedAuthor = getDb().authors.find((a) => a.id === user.authorId);
        if (linkedAuthor) linkedAuthor.portraitUrl = safeUrl;
      }
      void invalidateCatalogCache();
    }
  }
  saveDb();
  res.json({ user: toPublicUser(user) });
});

api.post('/auth/uploads/avatar', requireAuth, rateLimit('auth-avatar-upload', 20, 300), (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WebP profile photo.' });
    return;
  }
  const ext = match[1] === 'jpeg' || match[1] === 'jpg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
    res.status(400).json({ error: 'Profile image must be under 2 MB.' });
    return;
  }
  const applyAvatar = (url: string) => {
    user.avatarUrl = url;
    if (user.authorId) {
      const linkedAuthor = db.authors.find((a) => a.id === user.authorId);
      if (linkedAuthor) linkedAuthor.portraitUrl = url;
    }
    recordUserActivityDate(user);
    saveDb();
    void invalidateCatalogCache();
  };
  if (isEphemeralStorage() || isPostgresStoreMode()) {
    if (dataUrl.length > 500_000) {
      res.status(400).json({ error: 'Please choose a smaller image (compressed under 360 KB).' });
      return;
    }
    applyAvatar(dataUrl);
    res.status(201).json({ avatarUrl: dataUrl, user: toPublicUser(user) });
    return;
  }
  try {
    fs.mkdirSync(PORTRAITS_DIR, { recursive: true });
    const safeUserId = user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `u-${safeUserId}-${Date.now()}.${ext}`;
    const resolvedBase = path.resolve(PORTRAITS_DIR);
    const destPath = path.resolve(PORTRAITS_DIR, fileName);
    if (!destPath.startsWith(resolvedBase + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    const avatarUrl = `/uploads/portraits/${fileName}`;
    applyAvatar(avatarUrl);
    res.status(201).json({ avatarUrl, user: toPublicUser(user) });
  } catch (err) {
    console.error('[avatar] Upload failed:', err);
    if (dataUrl.length <= 500_000) {
      applyAvatar(dataUrl);
      res.status(201).json({ avatarUrl: dataUrl, user: toPublicUser(user) });
      return;
    }
    res.status(500).json({ error: 'Failed to store profile image.' });
  }
});

api.post('/auth/password', requireAuth, rateLimit('auth-password', 10, 60), (req: AuthedRequest, res) => {
  const user = req.user!;
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }
  if (newPassword === currentPassword) {
    res.status(400).json({ error: 'New password must be different from your current password.' });
    return;
  }
  user.passwordHash = hashPassword(newPassword);
  addAuditLog(user, 'auth.password_changed', 'user', user.id, `Updated password for ${user.email}.`);
  saveDb();
  res.json({ ok: true, message: 'Password updated successfully.' });
});

api.post('/activity/visit', rateLimit('activity-visit', 60, 60), requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const rawPath = String(req.body?.path || '').split('?')[0].split('#')[0].trim().slice(0, 120);
  if (!rawPath || !/^\/[a-zA-Z0-9/_-]*$/.test(rawPath)) {
    res.status(400).json({ error: 'Invalid path.' });
    return;
  }
  const db = getDb();
  const now = Date.now();
  const recentDup = db.auditLogs.find(
    (entry) =>
      entry.action === 'page.visit' &&
      entry.actorId === user.id &&
      entry.entityId === rawPath &&
      now - new Date(entry.createdAt).getTime() < 10_000
  );
  if (recentDup) {
    res.json({ ok: true, deduplicated: true });
    return;
  }
  recordUserActivityDate(user);
  addAuditLog(user, 'page.visit', 'page', rawPath, `Visited ${rawPath}`);
  let visitCount = 0;
  db.auditLogs = db.auditLogs.filter((entry) => {
    if (entry.action !== 'page.visit') return true;
    visitCount += 1;
    return visitCount <= 200;
  });
  saveDb();
  res.json({ ok: true });
});

// ---------- GAMIFICATION: STREAKS, CALENDAR, MISSIONS & BADGES ----------
api.get('/gamification/me', requireAuth, (req: AuthedRequest, res) => {
  res.json(buildGamificationProfile(req.user!));
});

api.post('/gamification/checkin', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const before = (user.activityDates || []).includes(toDayKey());
  recordUserActivityDate(user);
  if (!before) {
    user.xpBonus = (user.xpBonus || 0) + 25;
  }
  saveDb();
  res.json({ alreadyCheckedIn: before, profile: buildGamificationProfile(user) });
});

api.post('/gamification/missions/:id/claim', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const missionId = String(req.params.id || '');
  const profile = buildGamificationProfile(user);
  const mission = profile.missions.find((m) => m.id === missionId);
  if (!mission) {
    res.status(404).json({ error: 'Mission not found.' });
    return;
  }
  if (!mission.completed) {
    res.status(400).json({ error: 'Complete this mission before claiming the reward.' });
    return;
  }
  if (mission.claimed) {
    res.json({ alreadyClaimed: true, profile });
    return;
  }
  user.claimedMissionIds = Array.from(new Set([...(user.claimedMissionIds || []), missionId]));
  user.xpBonus = (user.xpBonus || 0) + mission.xpReward;
  recordUserActivityDate(user);
  saveDb();
  res.json({ ok: true, xpAwarded: mission.xpReward, profile: buildGamificationProfile(user) });
});

api.get('/account/billing', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const readerSub = db.readerPremiumSubscriptions.find((item) => item.userId === user.id) || null;
  const writerSub = user.authorId
    ? db.subscriptions.find((s) => s.writerId === user.authorId) || null
    : null;
  const purchases = db.purchases
    .filter((p) => p.userId === user.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const awardVotes = db.awardVotes
    .filter((v) => v.userId === user.id)
    .map((v) => {
      const award = db.awards.find((a) => a.id === v.awardId);
      const author = db.authors.find((a) => a.id === v.authorId);
      return {
        ...v,
        awardTitle: award?.title,
        authorName: author?.name,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const adCampaigns = db.adCampaigns
    .filter((c) => c.advertiserEmail.toLowerCase() === user.email.toLowerCase())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const payouts = user.authorId
    ? db.payouts
        .filter((p) => p.writerId === user.authorId)
        .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime())
    : [];

  const spentUsdCents =
    purchases.filter((p) => p.currency === 'USD' && p.status === 'completed').reduce((sum, p) => sum + p.netPaidCents, 0) +
    awardVotes.filter((v) => v.paymentStatus === 'paid').reduce((sum, v) => sum + (v.amountUsdCents || 0), 0) +
    adCampaigns.reduce((sum, c) => sum + c.amountUsdCents, 0);
  const spentKesCents =
    purchases.filter((p) => p.currency === 'KES' && p.status === 'completed').reduce((sum, p) => sum + p.netPaidCents, 0) +
    awardVotes.filter((v) => v.paymentStatus === 'paid').reduce((sum, v) => sum + (v.amountKesCents || 0), 0) +
    adCampaigns.reduce((sum, c) => sum + c.amountKesCents, 0);
  const payoutsPaidUsdCents = payouts.filter((p) => p.status === 'paid').reduce((sum, p) => sum + p.amountUsdCents, 0);
  const payoutsPendingUsdCents = payouts
    .filter((p) => p.status === 'pending' || p.status === 'approved')
    .reduce((sum, p) => sum + p.amountUsdCents, 0);

  res.json({
    currency: user.preferredCurrency,
    billingContact: user.billingContact,
    readerPremium: readerSub
      ? {
          id: readerSub.id,
          status: readerSub.status,
          amountUsdCents: readerSub.amountUsdCents,
          amountKesCents: readerSub.amountKesCents,
          currency: readerSub.currency,
          currentPeriodEnd: readerSub.currentPeriodEnd,
          trialEndsAt: readerSub.trialEndsAt,
          paymentReference: readerSub.providerReference,
        }
      : null,
    writerSubscription: writerSub,
    purchases,
    awardVotes,
    adCampaigns,
    payouts,
    totals: {
      spentUsdCents,
      spentKesCents,
      payoutsPaidUsdCents,
      payoutsPendingUsdCents,
    },
  });
});

api.post('/auth/activate-writer', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.roles.includes('writer')) {
    user.roles.push('writer');
  }
  if (!user.authorId) {
    const authorName = String(req.body?.authorName || user.name).trim();
    const authorId = newUuid();
    const baseSlug = slugify(authorName) || `author-${Date.now()}`;
    const slug = db.authors.some((a) => a.slug === baseSlug) ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    user.authorId = authorId;
    db.authors.push({
      id: authorId,
      userId: user.id,
      slug,
      name: authorName,
      headline: String(req.body?.headline || 'Independent Author').trim().slice(0, 100),
      bio: String(req.body?.bio || user.bio || `${authorName} publishes on AQILI.`).trim().slice(0, 600),
      location: String(req.body?.location || 'Nairobi, Kenya').trim().slice(0, 80),
      initials: makeInitials(authorName),
      avatarBg: '#B85134',
      portraitUrl: user.avatarUrl,
      ratingAvg: 0,
      ratingCount: 0,
      followersCount: 0,
      publicationsCount: 0,
      verified: false,
    });
    const pkg = db.packages.find((p) => p.code === (req.body?.packageCode === 'premium' ? 'premium' : 'basic')) || db.packages[0];
    if (pkg) {
      db.subscriptions.push({
        id: newUuid(),
        writerId: authorId,
        packageId: pkg.id,
        packageCode: pkg.code,
        packageName: pkg.name,
        status: 'trial',
        trialStartedAt: new Date().toISOString(),
        trialEndsAt: new Date(Date.now() + pkg.trialDays * 86_400_000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + pkg.trialDays * 86_400_000).toISOString(),
        amountUsdCents: pkg.priceUsdCents,
        currency: user.preferredCurrency,
      });
    }
    pushNotification(
      user.id,
      'Writer studio activated',
      'Your 14-day free trial is now live. Publish your first ebook or audiobook.',
      'subscription',
      '/writer'
    );
    saveDb();
  }
  const author = db.authors.find((a) => a.id === user.authorId);
  res.json({ user: toPublicUser(user), author });
});

// ---------- PUBLICATIONS ----------
api.get('/publications', (req, res) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const format = String(req.query.format || '').trim();
  const category = String(req.query.category || '').trim();
  const price = String(req.query.price || '').trim();

  let list = db.publications.filter((p) => p.status === 'published');
  if (q) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }
  if (format === 'ebook') list = list.filter((p) => p.format === 'ebook' || p.format === 'bundle');
  if (format === 'audiobook') list = list.filter((p) => p.format === 'audiobook' || p.format === 'bundle');
  if (format === 'bundle') list = list.filter((p) => p.format === 'bundle');
  if (category && category !== 'all') list = list.filter((p) => p.categorySlug === category);
  if (price === 'free') list = list.filter((p) => p.isFree);
  if (price === 'paid') list = list.filter((p) => !p.isFree);
  if (price === 'offers') {
    const activeIds = new Set(db.offers.filter((o) => o.status === 'active').map((o) => o.publicationId));
    list = list.filter((p) => activeIds.has(p.id));
  }

  res.json({ publications: list.map(stripChaptersForPublic) });
});

api.get('/publications/:slug/content', attachOptionalAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const pub = db.publications.find((p) => p.slug === req.params.slug || p.id === req.params.slug);
  if (!pub) {
    res.status(404).json({ error: 'Publication not found.' });
    return;
  }
  const canPreviewUnpublished =
    Boolean(req.user) &&
    (isAdminRole(req.user!.roles) ||
      req.user!.authorId === pub.authorId ||
      db.entitlements.some(
        (entitlement) => entitlement.userId === req.user!.id && entitlement.publicationId === pub.id
      ));
  if (pub.status !== 'published' && !canPreviewUnpublished) {
    res.status(404).json({ error: 'Publication not found.' });
    return;
  }
  const full = hasFullAccess(req.user, pub);
  res.json({
    publicationId: pub.id,
    hasFullAccess: full,
    chapters: full
      ? pub.chapters
      : pub.chapters.map((ch, idx) => ({
          ...ch,
          content: idx === 0 || ch.isPreview ? ch.content : 'Purchase this publication to unlock the full chapter.',
          locked: idx !== 0 && !ch.isPreview,
        })),
  });
});

api.post('/publications/:id/view', (req, res) => {
  const db = getDb();
  const pub = db.publications.find((p) => p.id === req.params.id || p.slug === req.params.id);
  if (!pub) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  pub.viewsCount += 1;
  saveDb();
  res.json({ viewsCount: pub.viewsCount });
});

api.post('/publications', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.roles.includes('writer') || !user.authorId) {
    res.status(403).json({ error: 'Activate your Writer account before publishing.' });
    return;
  }
  const author = db.authors.find((a) => a.id === user.authorId);
  if (!author) {
    res.status(400).json({ error: 'Author profile missing.' });
    return;
  }

  const title = String(req.body?.title || '').trim();
  const subtitle = String(req.body?.subtitle || '').trim();
  const description = String(req.body?.description || '').trim();
  const category = String(req.body?.category || 'Literary Fiction').trim();
  const format: PublicationFormat = ['ebook', 'audiobook', 'bundle'].includes(req.body?.format)
    ? req.body.format
    : 'ebook';
  const isFree = Boolean(req.body?.isFree);
  const priceUsdCents = isFree ? 0 : Math.max(50, Math.round(Number(req.body?.priceUsd || 9.99) * 100));
  const priceKesCents = isFree ? 0 : Math.round(priceUsdCents * db.settings.kesPerUsd);
  const status: PublishingStatus = req.body?.status === 'draft' ? 'draft' : 'pending_review';

  if (title.length < 2) {
    res.status(400).json({ error: 'Title is required.' });
    return;
  }
  const humanAuthoredAttestation = Boolean(req.body?.humanAuthoredAttestation);
  if (status !== 'draft' && !humanAuthoredAttestation) {
    res.status(400).json({
      error:
        'Human-authenticity attestation is required. AQILI strictly prohibits AI-generated books and synthetic audio.',
    });
    return;
  }
  const baseSlug = slugify(title) || `book-${Date.now()}`;
  const slug = db.publications.some((p) => p.slug === baseSlug)
    ? `${baseSlug}-${Date.now().toString().slice(-4)}`
    : baseSlug;

  const rawChapters = Array.isArray(req.body?.chapters) ? req.body.chapters : [];
  const chapters = rawChapters.length > 0
    ? rawChapters.map((c: { title?: string; content?: string; contentHtml?: string; styleMeta?: unknown; durationSec?: number; audioUrl?: string; audioFileName?: string; waveformPeaks?: unknown }, i: number) => ({
        id: newUuid(),
        title: String(c.title || `Chapter ${i + 1}`).trim(),
        order: i + 1,
        durationSec: Math.max(15, Number(c.durationSec || 600)),
        wordCount: String(c.content || '').split(/\s+/).filter(Boolean).length,
        content: String(c.content || 'Draft chapter content.'),
        contentHtml: sanitizePlainHtml(c.contentHtml),
        styleMeta: sanitizeStyleMeta(c.styleMeta),
        isPreview: i === 0,
        audioUrl: isSafeAudioUrl(c.audioUrl),
        audioFileName: typeof c.audioFileName === 'string' ? c.audioFileName.slice(0, 140) : undefined,
        waveformPeaks: sanitizeWaveformPeaks(c.waveformPeaks),
        toneHz: 196 + i * 24,
      }))
    : [
        {
          id: newUuid(),
          title: 'Chapter 1: Opening',
          order: 1,
          durationSec: 720,
          wordCount: 120,
          content: description || 'Opening chapter manuscript uploaded through AQILI Writer Studio.',
          isPreview: true,
          toneHz: 220,
        },
      ];

  const paletteOptions = [
    { bg: '#2B3238', fg: '#F4F4F5', accent: '#C65D3B', style: 'editorial' as const },
    { bg: '#7A2E25', fg: '#FAF5EE', accent: '#C65D3B', style: 'serif' as const },
    { bg: '#2E4C47', fg: '#F2F6F5', accent: '#C65D3B', style: 'minimal' as const },
    { bg: '#1F1D1B', fg: '#F5EFE6', accent: '#C65D3B', style: 'arch' as const },
  ];

  const pub: Publication = {
    id: newUuid(),
    slug,
    title,
    subtitle: subtitle || `New ${format} by ${author.name}`,
    description: description || `${title} is a new ${format} edition published independently via AQILI.`,
    authorId: author.id,
    authorName: author.name,
    authorSlug: author.slug,
    narratorName: format === 'ebook' ? undefined : String(req.body?.narratorName || author.name).trim(),
    category,
    categorySlug: slugify(category) || 'general',
    language: String(req.body?.language || 'English').trim(),
    format,
    ebookFormats: format === 'audiobook' ? [] : ['EPUB', 'PDF'],
    audioFormats: format === 'ebook' ? [] : ['MP3', 'M4A'],
    isbn: String(req.body?.isbn || '').trim() || undefined,
    edition: 'First Digital Edition',
    publishedAt: new Date().toISOString(),
    pages: format === 'audiobook' ? undefined : Math.max(40, chapters.length * 48),
    totalDurationSec: format === 'ebook' ? 0 : chapters.reduce((s: number, c: { durationSec: number }) => s + c.durationSec, 0),
    coverUrl: isSafeCoverUrl(req.body?.coverUrl),
    pdfUrl: isSafePdfUrl(req.body?.pdfUrl),
    pdfFileName: typeof req.body?.pdfFileName === 'string' ? req.body.pdfFileName.trim().slice(0, 160) : undefined,
    bookTypography: sanitizeBookTypography(req.body?.bookTypography),
    coverTheme: paletteOptions[db.publications.length % paletteOptions.length],
    priceUsdCents,
    priceKesCents,
    isFree,
    status,
    ratingAvg: 0,
    ratingCount: 0,
    viewsCount: 1,
    uniqueVisitors: 1,
    acquisitionsCount: 0,
    purchasesCount: 0,
    listeningHours: 0,
    chapters,
    humanAuthoredAttestation,
    humanAuthoredAttestedAt: humanAuthoredAttestation ? new Date().toISOString() : undefined,
    humanAuthenticityStatus: 'pending_review',
    copyrightStatus: 'clear',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.publications.unshift(pub);
  db.entitlements.push({
    id: newUuid(),
    userId: user.id,
    publicationId: pub.id,
    acquiredVia: 'author_owner',
    formats: pub.format,
    readingProgress: 0,
    lastChapterIndex: 0,
    listeningProgressSec: 0,
    completedReading: false,
    completedListening: false,
    acquiredAt: new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
  });

  if (status === 'pending_review') {
    db.reports.unshift({
      id: newUuid(),
      type: 'publication',
      targetId: pub.id,
      targetTitle: pub.title,
      reporterName: 'Publishing Workflow',
      reason: `New ${pub.format} submission by ${author.name} awaiting editorial approval.`,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
    const adminUser = db.users.find((u) => isAdminRole(u.roles));
    if (adminUser) {
      pushNotification(
        adminUser.id,
        'New submission awaiting review',
        `${pub.title} by ${author.name} was submitted for moderation.`,
        'moderation',
        '/admin/moderation'
      );
    }
  }
  recordUserActivityDate(user);
  saveDb();
  void invalidateCatalogCache();
  res.status(201).json({ publication: pub });
});

api.patch('/publications/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const pub = db.publications.find((p) => p.id === req.params.id);
  if (!pub) {
    res.status(404).json({ error: 'Publication not found.' });
    return;
  }
  if (!isAdminRole(user.roles) && pub.authorId !== user.authorId) {
    res.status(403).json({ error: 'You can only edit your own publications.' });
    return;
  }
  if (req.body?.chapters !== undefined) {
    if (!Array.isArray(req.body.chapters) || req.body.chapters.length === 0 || req.body.chapters.length > 100) {
      res.status(400).json({ error: 'A publication must contain between 1 and 100 chapters.' });
      return;
    }
    if (!isAdminRole(user.roles) && pub.status !== 'draft' && req.body.status !== 'draft') {
      res.status(409).json({ error: 'Only drafts can be edited. Withdraw this submission before changing its chapters.' });
      return;
    }

    const updatedChapters: Publication['chapters'] = [];
    let totalContentLength = 0;
    for (const [index, value] of req.body.chapters.entries()) {
      if (!isRecord(value)) {
        res.status(400).json({ error: `Chapter ${index + 1} is invalid.` });
        return;
      }
      const title = typeof value.title === 'string' ? value.title.trim() : '';
      const content = typeof value.content === 'string' ? value.content : '';
      const durationSec = typeof value.durationSec === 'number' ? value.durationSec : 0;
      totalContentLength += content.length;
      if (
        !title || title.length > 160 || content.length > 500_000 ||
        !Number.isSafeInteger(durationSec) || durationSec < 0 || durationSec > 86_400 ||
        totalContentLength > 4_500_000
      ) {
        res.status(400).json({ error: `Chapter ${index + 1} has invalid or oversized content.` });
        return;
      }

      const previousChapter = typeof value.id === 'string'
        ? pub.chapters.find((chapter) => chapter.id === value.id)
        : undefined;
      updatedChapters.push({
        id: previousChapter?.id || newUuid(),
        title,
        order: index + 1,
        durationSec,
        wordCount: content.split(/\s+/).filter(Boolean).length,
        content,
        contentHtml: value.contentHtml === null ? undefined : (sanitizePlainHtml(value.contentHtml) ?? previousChapter?.contentHtml),
        styleMeta: sanitizeStyleMeta(value.styleMeta) ?? previousChapter?.styleMeta,
        isPreview: index === 0,
        audioUrl: value.audioUrl === null ? undefined : (isSafeAudioUrl(value.audioUrl) ?? previousChapter?.audioUrl),
        audioFileName: typeof value.audioFileName === 'string' ? value.audioFileName.slice(0, 140) : previousChapter?.audioFileName,
        waveformPeaks: sanitizeWaveformPeaks(value.waveformPeaks) ?? previousChapter?.waveformPeaks,
        toneHz: previousChapter?.toneHz,
      });
    }
    pub.chapters = updatedChapters;
    pub.totalDurationSec = pub.format === 'ebook'
      ? 0
      : updatedChapters.reduce((total, chapter) => total + chapter.durationSec, 0);
  }
  if (req.body?.coverUrl !== undefined) {
    pub.coverUrl = req.body.coverUrl === null || req.body.coverUrl === '' ? undefined : (isSafeCoverUrl(req.body.coverUrl) ?? pub.coverUrl);
  }
  if (req.body?.pdfUrl !== undefined) {
    pub.pdfUrl = req.body.pdfUrl === null || req.body.pdfUrl === '' ? undefined : (isSafePdfUrl(req.body.pdfUrl) ?? pub.pdfUrl);
  }
  if (typeof req.body?.pdfFileName === 'string') {
    pub.pdfFileName = req.body.pdfFileName.trim().slice(0, 160) || undefined;
  }
  if (req.body?.bookTypography !== undefined) {
    pub.bookTypography = sanitizeBookTypography(req.body.bookTypography) ?? pub.bookTypography;
  }
  if (typeof req.body?.title === 'string' && req.body.title.trim()) pub.title = req.body.title.trim();
  if (typeof req.body?.subtitle === 'string') pub.subtitle = req.body.subtitle.trim();
  if (typeof req.body?.description === 'string') pub.description = req.body.description.trim();
  if (typeof req.body?.category === 'string' && req.body.category.trim()) {
    pub.category = req.body.category.trim().slice(0, 80);
    pub.categorySlug = slugify(pub.category);
  }
  if (typeof req.body?.format === 'string' && ['ebook', 'audiobook', 'bundle'].includes(req.body.format)) {
    const nextFormat = req.body.format as PublicationFormat;
    pub.format = nextFormat;
    pub.ebookFormats = nextFormat === 'audiobook' ? [] : ['EPUB', 'PDF'];
    pub.audioFormats = nextFormat === 'ebook' ? [] : ['MP3', 'M4A'];
    pub.totalDurationSec = nextFormat === 'ebook'
      ? 0
      : pub.chapters.reduce((total, chapter) => total + (chapter.durationSec || 0), 0);
  }
  if (typeof req.body?.isFree === 'boolean') {
    pub.isFree = req.body.isFree;
    if (pub.isFree) {
      pub.priceUsdCents = 0;
      pub.priceKesCents = 0;
    }
  }
  if (!pub.isFree && typeof req.body?.priceUsd === 'number') {
    pub.priceUsdCents = Math.max(50, Math.round(req.body.priceUsd * 100));
    pub.priceKesCents = Math.round(pub.priceUsdCents * db.settings.kesPerUsd);
  }
  if (req.body?.humanAuthoredAttestation === true) {
    pub.humanAuthoredAttestation = true;
    pub.humanAuthoredAttestedAt = pub.humanAuthoredAttestedAt || new Date().toISOString();
    if (!pub.humanAuthenticityStatus) pub.humanAuthenticityStatus = 'pending_review';
  }
  if (
    typeof req.body?.status === 'string' &&
    ['draft', 'pending_review', 'unpublished', 'published'].includes(req.body.status)
  ) {
    const requestedStatus = req.body.status as PublishingStatus;
    const targetStatus: PublishingStatus =
      requestedStatus === 'published' && !isAdminRole(user.roles) && pub.status !== 'approved'
        ? 'pending_review'
        : requestedStatus;
    if (targetStatus === 'pending_review' && !pub.humanAuthoredAttestation && !isAdminRole(user.roles)) {
      res.status(400).json({
        error:
          'Human-authenticity attestation is required before submitting for review. AQILI strictly prohibits AI-generated books and synthetic audio.',
      });
      return;
    }
    pub.status = targetStatus;
  }
  pub.updatedAt = new Date().toISOString();
  recomputeAuthorStats(pub.authorId);
  saveDb();
  void invalidateCatalogCache();
  res.json({ publication: pub });
});

// ---------- AUTHORS & FOLLOW ----------
api.post('/authors/:id/follow', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const author = db.authors.find((a) => a.id === req.params.id);
  if (!author) {
    res.status(404).json({ error: 'Author not found.' });
    return;
  }
  const idx = db.follows.findIndex((f) => f.userId === user.id && f.authorId === author.id);
  let following = false;
  if (idx >= 0) {
    db.follows.splice(idx, 1);
    author.followersCount = Math.max(0, author.followersCount - 1);
    following = false;
  } else {
    db.follows.push({ userId: user.id, authorId: author.id, createdAt: new Date().toISOString() });
    author.followersCount += 1;
    following = true;
  }
  saveDb();
  res.json({ following, followersCount: author.followersCount });
});

// ---------- OFFERS ----------
api.get('/offers', (_req, res) => {
  res.json({ offers: getDb().offers });
});

api.post('/offers', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.authorId) {
    res.status(403).json({ error: 'Writer role required.' });
    return;
  }
  const pub = db.publications.find((p) => p.id === req.body?.publicationId);
  if (!pub || pub.authorId !== user.authorId) {
    res.status(403).json({ error: 'Select one of your own publications.' });
    return;
  }
  if (pub.isFree) {
    res.status(400).json({ error: 'Cannot create a discount offer on a free publication.' });
    return;
  }
  const discountType = req.body?.discountType === 'fixed_usd_cents' ? 'fixed_usd_cents' : 'percent';
  const rawVal = Number(req.body?.discountValue || 0);
  if (rawVal <= 0) {
    res.status(400).json({ error: 'Discount must be greater than zero.' });
    return;
  }
  if (discountType === 'percent' && rawVal > 85) {
    res.status(400).json({ error: 'Percentage discounts cannot exceed 85%.' });
    return;
  }
  if (discountType === 'fixed_usd_cents' && rawVal >= pub.priceUsdCents) {
    res.status(400).json({ error: 'Fixed discount must be less than the publication price.' });
    return;
  }

  // Pause prior active offers on same publication to avoid conflicts
  for (const existing of db.offers) {
    if (existing.publicationId === pub.id && existing.status === 'active') {
      existing.status = 'paused';
    }
  }
  const offer = {
    id: newUuid(),
    writerId: user.authorId,
    publicationId: pub.id,
    publicationTitle: pub.title,
    title: String(req.body?.title || 'Limited Reader Offer').trim().slice(0, 60),
    discountType: discountType as 'percent' | 'fixed_usd_cents',
    discountValue: Math.round(rawVal),
    startsAt: new Date().toISOString(),
    endsAt: new Date(Date.now() + Math.max(1, Number(req.body?.durationDays || 14)) * 86_400_000).toISOString(),
    status: 'active' as const,
    redemptionsCount: 0,
    revenueUsdCents: 0,
  };
  db.offers.unshift(offer);
  saveDb();
  void invalidateCatalogCache();
  res.status(201).json({ offer });
});

api.patch('/offers/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const offer = db.offers.find((o) => o.id === req.params.id);
  if (!offer) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  if (!isAdminRole(user.roles) && offer.writerId !== user.authorId) {
    res.status(403).json({ error: 'Unauthorized.' });
    return;
  }
  if (['active', 'paused', 'ended'].includes(req.body?.status)) {
    offer.status = req.body.status;
  }
  saveDb();
  void invalidateCatalogCache();
  res.json({ offer });
});

// ---------- PURCHASES & FREE ACQUISITIONS ----------
api.post('/purchases', rateLimit('purchases', 20, 60), requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const pubId = String(req.body?.publicationId || '');
  const currency: CurrencyCode = req.body?.currency === 'KES' ? 'KES' : 'USD';
  const paymentMethod = [
    'paystack_card',
    'paystack_mpesa',
    'paystack_bank',
    'mpesa',
    'card',
    'usd_card',
    'free',
  ].includes(req.body?.paymentMethod)
    ? req.body.paymentMethod
    : currency === 'KES'
      ? 'paystack_mpesa'
      : 'paystack_card';
  const idempotencyKey = typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;

  if (idempotencyKey) {
    const existingPurchase = db.purchases.find((p) => p.idempotencyKey === idempotencyKey);
    if (existingPurchase) {
      if (existingPurchase.userId !== user.id) {
        res.status(409).json({ error: 'This idempotency key is already in use.' });
        return;
      }
      res.json({ purchase: existingPurchase, duplicate: true });
      return;
    }
  }

  const pub = db.publications.find((p) => p.id === pubId);
  if (!pub || pub.status !== 'published') {
    res.status(404).json({ error: 'Publication is not available for acquisition.' });
    return;
  }

  const alreadyOwned = db.entitlements.find((e) => e.userId === user.id && e.publicationId === pub.id);
  if (alreadyOwned) {
    res.json({ entitlement: alreadyOwned, alreadyOwned: true });
    return;
  }

  const price = computeEffectivePrice(pub, db.offers, currency, db.settings.kesPerUsd);
  if (price.finalCents > 0) {
    res.status(402).json({ error: 'Paid publications must be purchased through Paystack checkout.' });
    return;
  }
  const commissionRatePct = db.settings.commissionRatePct;
  const commissionAmountCents = Math.round((price.finalCents * commissionRatePct) / 100);
  const writerEarningsCents = Math.max(0, price.finalCents - commissionAmountCents);

  const purchase = {
    id: newUuid(),
    idempotencyKey,
    reference: `AQ-2026-${Math.floor(2000 + Math.random() * 7999)}`,
    userId: user.id,
    userName: user.name,
    publicationId: pub.id,
    publicationTitle: pub.title,
    authorId: pub.authorId,
    currency,
    paymentMethod: price.finalCents === 0 ? ('free' as const) : (paymentMethod as 'mpesa' | 'card' | 'usd_card'),
    grossAmountCents: price.originalCents,
    discountAmountCents: price.discountCents,
    netPaidCents: price.finalCents,
    commissionRatePct: price.finalCents === 0 ? 0 : commissionRatePct,
    commissionAmountCents: price.finalCents === 0 ? 0 : commissionAmountCents,
    writerEarningsCents: price.finalCents === 0 ? 0 : writerEarningsCents,
    offerId: price.offerId,
    status: 'completed' as const,
    createdAt: new Date().toISOString(),
  };

  if (price.finalCents > 0) {
    db.purchases.unshift(purchase);
    pub.purchasesCount += 1;
    if (price.offerId) {
      const off = db.offers.find((o) => o.id === price.offerId);
      if (off) {
        off.redemptionsCount += 1;
        off.revenueUsdCents += currency === 'USD' ? price.finalCents : Math.round(price.finalCents / db.settings.kesPerUsd);
      }
    }
    const authorUser = db.users.find((u) => u.authorId === pub.authorId);
    if (authorUser) {
      pushNotification(
        authorUser.id,
        `New sale: ${pub.title}`,
        `${user.name} purchased your ${pub.format} edition.`,
        'sale',
        '/writer/earnings'
      );
    }
  }
  pub.acquisitionsCount += 1;

  const entitlement = {
    id: newUuid(),
    userId: user.id,
    publicationId: pub.id,
    acquiredVia: price.finalCents === 0 ? ('free' as const) : ('purchase' as const),
    purchaseId: price.finalCents === 0 ? undefined : purchase.id,
    formats: pub.format,
    readingProgress: 0,
    lastChapterIndex: 0,
    listeningProgressSec: 0,
    completedReading: false,
    completedListening: false,
    acquiredAt: new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
  };
  db.entitlements.unshift(entitlement);

  pushNotification(
    user.id,
    price.finalCents === 0 ? `Added to Library: ${pub.title}` : `Receipt ${purchase.reference}`,
    price.finalCents === 0
      ? 'Start reading or listening immediately from your library.'
      : `Your purchase of ${pub.title} is confirmed and unlocked across devices.`,
    'purchase',
    '/reader/library'
  );
  saveDb();
  await invalidateCatalogCache();

  res.status(201).json({ purchase: price.finalCents > 0 ? purchase : null, entitlement });
}));

// ---------- READER LIBRARY, PROGRESS, BOOKMARKS, NOTES, WISHLIST ----------
api.get('/library', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const entitlements = db.entitlements.filter((e) => e.userId === user.id);
  const wishlistIds = db.wishlists.filter((w) => w.userId === user.id).map((w) => w.publicationId);
  const followingIds = db.follows.filter((f) => f.userId === user.id).map((f) => f.authorId);
  const purchases = db.purchases.filter((p) => p.userId === user.id);
  const bookmarks = db.bookmarks.filter((b) => b.userId === user.id);
  const notes = db.notes.filter((n) => n.userId === user.id);
  const notifications = db.notifications.filter((n) => n.userId === user.id);
  res.json({ entitlements, wishlistIds, followingIds, purchases, bookmarks, notes, notifications });
});

api.post('/wishlist/:pubId', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const pubId = req.params.pubId;
  const idx = db.wishlists.findIndex((w) => w.userId === user.id && w.publicationId === pubId);
  let saved = false;
  if (idx >= 0) {
    db.wishlists.splice(idx, 1);
    saved = false;
  } else {
    db.wishlists.push({ userId: user.id, publicationId: pubId, createdAt: new Date().toISOString() });
    saved = true;
  }
  saveDb();
  res.json({ saved });
});

api.post('/reading/progress', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const { publicationId, chapterIndex, progress } = req.body || {};
  const ent = db.entitlements.find((e) => e.userId === user.id && e.publicationId === publicationId);
  if (!ent) {
    res.status(403).json({ error: 'You do not have library access to this publication.' });
    return;
  }
  ent.lastChapterIndex = Math.max(0, Number(chapterIndex || 0));
  ent.readingProgress = Math.min(100, Math.max(ent.readingProgress, Math.round(Number(progress || 0))));
  if (ent.readingProgress >= 95) ent.completedReading = true;
  ent.lastActivityAt = new Date().toISOString();
  recordUserActivityDate(user);
  saveDb();
  res.json({ entitlement: ent });
});

api.post('/listening/progress', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const { publicationId, seconds, chapterIndex, completed } = req.body || {};
  const ent = db.entitlements.find((e) => e.userId === user.id && e.publicationId === publicationId);
  if (!ent) {
    res.status(403).json({ error: 'No listening entitlement found.' });
    return;
  }
  const prev = ent.listeningProgressSec || 0;
  const next = Math.max(0, Math.round(Number(seconds || 0)));
  ent.listeningProgressSec = next;
  if (typeof chapterIndex === 'number') ent.lastChapterIndex = Math.max(0, chapterIndex);
  if (completed) ent.completedListening = true;
  ent.lastActivityAt = new Date().toISOString();
  if (next > prev) {
    const pub = db.publications.find((p) => p.id === publicationId);
    if (pub) pub.listeningHours = Number((pub.listeningHours + (next - prev) / 3600).toFixed(2));
  }
  recordUserActivityDate(user);
  saveDb();
  res.json({ entitlement: ent });
});

api.post('/bookmarks', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const bm = {
    id: newUuid(),
    userId: user.id,
    publicationId: String(req.body?.publicationId || ''),
    chapterIndex: Math.max(0, Number(req.body?.chapterIndex || 0)),
    positionLabel: String(req.body?.positionLabel || 'Saved position').slice(0, 80),
    type: req.body?.type === 'audio' ? ('audio' as const) : ('ebook' as const),
    audioSec: typeof req.body?.audioSec === 'number' ? Math.round(req.body.audioSec) : undefined,
    createdAt: new Date().toISOString(),
  };
  db.bookmarks.unshift(bm);
  saveDb();
  res.status(201).json({ bookmark: bm });
});

api.post('/notes', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const note = {
    id: newUuid(),
    userId: user.id,
    publicationId: String(req.body?.publicationId || ''),
    chapterIndex: Math.max(0, Number(req.body?.chapterIndex || 0)),
    excerpt: String(req.body?.excerpt || '').slice(0, 280),
    note: String(req.body?.note || '').trim().slice(0, 500),
    color: ['peach', 'amber', 'slate'].includes(req.body?.color) ? req.body.color : ('peach' as const),
    createdAt: new Date().toISOString(),
  };
  if (!note.note) {
    res.status(400).json({ error: 'Note text cannot be empty.' });
    return;
  }
  db.notes.unshift(note);
  saveDb();
  res.status(201).json({ note });
});

api.delete('/bookmarks/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const idx = db.bookmarks.findIndex((b) => b.id === req.params.id && b.userId === req.user!.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Bookmark not found.' });
    return;
  }
  db.bookmarks.splice(idx, 1);
  saveDb();
  res.json({ deleted: true });
});

api.delete('/notes/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const idx = db.notes.findIndex((n) => n.id === req.params.id && n.userId === req.user!.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  db.notes.splice(idx, 1);
  saveDb();
  res.json({ deleted: true });
});

api.patch('/writer/profile', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.authorId) {
    res.status(400).json({ error: 'Activate your Writer Studio profile first.' });
    return;
  }
  const author = db.authors.find((a) => a.id === user.authorId);
  if (!author) {
    res.status(404).json({ error: 'Author profile not found.' });
    return;
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
    author.name = req.body.name.trim().slice(0, 80);
    author.initials = makeInitials(author.name);
  }
  if (typeof req.body?.headline === 'string') author.headline = req.body.headline.trim().slice(0, 120);
  if (typeof req.body?.bio === 'string') author.bio = req.body.bio.trim().slice(0, 800);
  if (typeof req.body?.location === 'string') author.location = req.body.location.trim().slice(0, 80);
  if (typeof req.body?.website === 'string') author.website = req.body.website.trim().slice(0, 180);
  if (req.body?.portraitUrl === null || req.body?.portraitUrl === '') {
    author.portraitUrl = undefined;
    user.avatarUrl = undefined;
  } else if (typeof req.body?.portraitUrl === 'string') {
    const safeUrl = isSafePortraitUrl(req.body.portraitUrl);
    if (safeUrl) {
      author.portraitUrl = safeUrl;
      user.avatarUrl = safeUrl;
    }
  }
  saveDb();
  void invalidateCatalogCache();
  res.json({ author, user: toPublicUser(user) });
});

api.post('/writer/portrait', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.authorId) {
    res.status(400).json({ error: 'Activate your Writer Studio profile first.' });
    return;
  }
  const author = db.authors.find((a) => a.id === user.authorId);
  if (!author) {
    res.status(404).json({ error: 'Author profile not found.' });
    return;
  }
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WebP portrait image.' });
    return;
  }
  const ext = match[1] === 'jpeg' || match[1] === 'jpg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
    res.status(400).json({ error: 'Portrait image must be under 2 MB.' });
    return;
  }
  if (isEphemeralStorage() || isPostgresStoreMode()) {
    if (dataUrl.length > 500_000) {
      res.status(400).json({ error: 'Portrait image is too large. Please choose a smaller photo.' });
      return;
    }
    author.portraitUrl = dataUrl;
    user.avatarUrl = dataUrl;
    addAuditLog(user, 'author.portrait_updated', 'author', author.id, `${author.name} uploaded a new portrait photo.`);
    saveDb();
    void invalidateCatalogCache();
    res.json({ portraitUrl: author.portraitUrl, author, user: toPublicUser(user) });
    return;
  }
  try {
    fs.mkdirSync(PORTRAITS_DIR, { recursive: true });
    const safeAuthorId = author.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${safeAuthorId}-${Date.now()}.${ext}`;
    const resolvedBase = path.resolve(PORTRAITS_DIR);
    const destPath = path.resolve(PORTRAITS_DIR, fileName);
    if (!destPath.startsWith(resolvedBase + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    author.portraitUrl = `/uploads/portraits/${fileName}`;
    user.avatarUrl = author.portraitUrl;
    addAuditLog(user, 'author.portrait_updated', 'author', author.id, `${author.name} uploaded a new portrait photo.`);
    saveDb();
    void invalidateCatalogCache();
    res.json({ portraitUrl: author.portraitUrl, author, user: toPublicUser(user) });
  } catch (err) {
    console.error('[portrait] Upload failed:', err);
    if (dataUrl.length <= 500_000) {
      author.portraitUrl = dataUrl;
      user.avatarUrl = dataUrl;
      saveDb();
      void invalidateCatalogCache();
      res.json({ portraitUrl: author.portraitUrl, author, user: toPublicUser(user) });
      return;
    }
    res.status(500).json({ error: 'Failed to store portrait image.' });
  }
});

// Secure device audio upload for writers (mp3/m4a/wav/ogg/aac/webm, max 25 MB, raw binary stream)
api.post(
  '/writer/uploads/audio',
  requireAuth,
  rateLimit('writer-audio-upload', 20, 300),
  express.raw({
    type: [
      'audio/mpeg',
      'audio/mp3',
      'audio/mp4',
      'audio/x-m4a',
      'audio/m4a',
      'audio/wav',
      'audio/x-wav',
      'audio/ogg',
      'audio/webm',
      'audio/aac',
      'application/octet-stream',
    ],
    limit: '25mb',
  }),
  (req: AuthedRequest, res) => {
    const user = req.user!;
    if (!user.authorId && !user.roles.includes('writer') && !isAdminRole(user.roles)) {
      res.status(403).json({ error: 'Activate Writer Studio to upload chapter audio.' });
      return;
    }
    const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const rawName = String(req.headers['x-file-name'] || 'audio.mp3').toLowerCase();
    const extByMime: Record<string, string> = {
      'audio/mpeg': 'mp3',
      'audio/mp3': 'mp3',
      'audio/mp4': 'm4a',
      'audio/x-m4a': 'm4a',
      'audio/m4a': 'm4a',
      'audio/wav': 'wav',
      'audio/x-wav': 'wav',
      'audio/ogg': 'ogg',
      'audio/webm': 'webm',
      'audio/aac': 'aac',
    };
    const safeExtMatch = rawName.match(/\.(mp3|m4a|wav|ogg|webm|aac)$/);
    const ext = extByMime[contentType] || (safeExtMatch ? safeExtMatch[1] : null);
    if (!ext) {
      res.status(400).json({ error: 'Unsupported audio format. Upload MP3, M4A, WAV, OGG, AAC, or WebM.' });
      return;
    }
    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buffer.length === 0 || buffer.length > 25 * 1024 * 1024) {
      res.status(400).json({ error: 'Audio file must be between 1 byte and 25 MB.' });
      return;
    }
    if (process.env.VERCEL && !process.env.AQILI_STORAGE_DIR?.trim()) {
      res.status(503).json({
        error: 'Durable object storage is not configured for audio uploads in this deployment.',
      });
      return;
    }
    try {
      fs.mkdirSync(AUDIO_DIR, { recursive: true });
      const fileName = `${newUuid()}.${ext}`;
      const resolvedBase = path.resolve(AUDIO_DIR);
      const destPath = path.resolve(AUDIO_DIR, fileName);
      if (!destPath.startsWith(resolvedBase + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      fs.writeFileSync(destPath, buffer);
      res.status(201).json({
        audioUrl: `/uploads/audio/${fileName}`,
        mimeType: contentType || `audio/${ext}`,
        sizeBytes: buffer.length,
        format: ext.toUpperCase(),
      });
    } catch (err) {
      console.error('[audio-upload] Failed:', err);
      res.status(500).json({ error: 'Failed to store uploaded audio file.' });
    }
  }
);

// Secure manuscript file upload (.txt, .md, .html, .pdf, .epub, max 15 MB)
api.post(
  '/writer/uploads/manuscript',
  requireAuth,
  rateLimit('writer-manuscript-upload', 20, 300),
  express.raw({
    type: [
      'text/plain',
      'text/markdown',
      'text/html',
      'application/pdf',
      'application/epub+zip',
      'application/octet-stream',
    ],
    limit: '15mb',
  }),
  (req: AuthedRequest, res) => {
    const user = req.user!;
    if (!user.authorId && !user.roles.includes('writer') && !isAdminRole(user.roles)) {
      res.status(403).json({ error: 'Activate Writer Studio to upload manuscripts.' });
      return;
    }
    const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const rawName = String(req.headers['x-file-name'] || 'manuscript.txt').toLowerCase();
    const extByMime: Record<string, string> = {
      'text/plain': 'txt',
      'text/markdown': 'md',
      'text/html': 'html',
      'application/pdf': 'pdf',
      'application/epub+zip': 'epub',
    };
    const safeExtMatch = rawName.match(/\.(txt|md|html|pdf|epub)$/);
    const ext = extByMime[contentType] || (safeExtMatch ? safeExtMatch[1] : null);
    if (!ext) {
      res.status(400).json({ error: 'Unsupported manuscript format. Upload TXT, MD, HTML, PDF, or EPUB.' });
      return;
    }
    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) {
      res.status(400).json({ error: 'Manuscript file must be between 1 byte and 15 MB.' });
      return;
    }
    if (ext === 'pdf' && buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      res.status(400).json({ error: 'Invalid PDF file header.' });
      return;
    }
    let extractedText = '';
    if (ext === 'txt' || ext === 'md') {
      extractedText = buffer.toString('utf8').replace(/\r\n/g, '\n').trim().slice(0, 400_000);
    } else if (ext === 'html') {
      extractedText = buffer
        .toString('utf8')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, 400_000);
    }
    if (process.env.VERCEL && !process.env.AQILI_STORAGE_DIR?.trim() && !extractedText) {
      res.status(503).json({
        error: 'Durable object storage is not configured for binary manuscript uploads in this deployment.',
      });
      return;
    }
    try {
      let fileUrl: string | undefined;
      if (!(process.env.VERCEL && !process.env.AQILI_STORAGE_DIR?.trim())) {
        fs.mkdirSync(MANUSCRIPTS_DIR, { recursive: true });
        const fileName = `${newUuid()}.${ext}`;
        const resolvedBase = path.resolve(MANUSCRIPTS_DIR);
        const destPath = path.resolve(MANUSCRIPTS_DIR, fileName);
        if (!destPath.startsWith(resolvedBase + path.sep)) {
          res.status(400).json({ error: 'Invalid upload destination.' });
          return;
        }
        fs.writeFileSync(destPath, buffer);
        fileUrl = `/uploads/manuscripts/${fileName}`;
      }
      res.status(201).json({
        fileUrl,
        format: ext.toUpperCase(),
        sizeBytes: buffer.length,
        extractedText: extractedText || undefined,
      });
    } catch (err) {
      console.error('[manuscript-upload] Failed:', err);
      res.status(500).json({ error: 'Failed to store manuscript file.' });
    }
  }
);

// Fast cover upload for books & audiobooks (JPG/PNG/WebP, max 3 MB).
// Persists to disk when durable storage is available, or returns validated compact data URL on ephemeral hosts.
api.post('/writer/uploads/cover', requireAuth, rateLimit('writer-cover-upload', 30, 300), (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.authorId) {
    res.status(403).json({ error: 'Activate your Writer Studio profile first.' });
    return;
  }
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WebP cover image.' });
    return;
  }
  const ext = match[1] === 'jpeg' || match[1] === 'jpg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
    res.status(400).json({ error: 'Cover image must be under 3 MB.' });
    return;
  }
  // If running on serverless, ephemeral temp storage, or DB-backed mode, persist compact compressed data URL directly so covers load instantaneously with zero 404s
  if (isEphemeralStorage() || isPostgresStoreMode()) {
    if (dataUrl.length <= 480_000) {
      res.status(201).json({ coverUrl: dataUrl, sizeBytes: buffer.length });
      return;
    }
    res.status(400).json({ error: 'Cover image is too large after compression. Please try a smaller image.' });
    return;
  }
  try {
    fs.mkdirSync(COVERS_DIR, { recursive: true });
    const safeAuthorId = user.authorId.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${safeAuthorId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const resolvedBase = path.resolve(COVERS_DIR);
    const destPath = path.resolve(COVERS_DIR, fileName);
    if (!destPath.startsWith(resolvedBase + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    recordUserActivityDate(user);
    saveDb();
    res.status(201).json({ coverUrl: `/uploads/covers/${fileName}`, sizeBytes: buffer.length });
  } catch (err) {
    console.error('[cover-upload] Failed:', err);
    if (dataUrl.length <= 480_000) {
      res.status(201).json({ coverUrl: dataUrl, sizeBytes: buffer.length });
      return;
    }
    res.status(500).json({ error: 'Failed to store cover image.' });
  }
});

// ---------- AWARDS & PAID WRITER VOTING (USD $2 / KES 20 PER VOTE) ----------
api.get('/awards', attachOptionalAuth, (req: AuthedRequest, res, next) => {
  try {
    const settings = getDb().settings;
    res.json({
      awards: buildAwardsWithResults(req.user?.id),
      defaultVotePriceKesCents: settings.votePriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS,
      defaultVotePriceUsdCents: settings.votePriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS,
    });
  } catch (err) {
    next(err);
  }
});

api.post('/awards/:id/vote', requireAuth, rateLimit('award-vote', 30, 60), asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const award = db.awards.find((a) => a.id === req.params.id);
  if (!award) {
    res.status(404).json({ error: 'Award category not found.' });
    return;
  }
  if (award.status !== 'open') {
    res.status(400).json({ error: 'Voting for this award category is now closed.' });
    return;
  }
  const authorId = String(req.body?.authorId || '').trim();
  if (!award.nomineeAuthorIds.includes(authorId)) {
    res.status(400).json({ error: 'Selected writer is not a contestant in this category.' });
    return;
  }

  const rawCount = Number(req.body?.votesCount ?? 1);
  if (!Number.isFinite(rawCount) || !Number.isInteger(rawCount) || rawCount < 1 || rawCount > 100) {
    res.status(400).json({ error: 'Choose between 1 and 100 votes per transaction.' });
    return;
  }
  const allowedMethods = ['paystack_mpesa', 'paystack_card', 'paystack_bank'] as const;
  const rawMethod = String(req.body?.paymentMethod || 'paystack_mpesa');
  const paymentMethod: 'paystack_mpesa' | 'paystack_card' | 'paystack_bank' =
    (allowedMethods as readonly string[]).includes(rawMethod)
      ? (rawMethod as 'paystack_mpesa' | 'paystack_card' | 'paystack_bank')
      : 'paystack_mpesa';

  const currency: CurrencyCode = req.body?.currency === 'KES' ? 'KES' : 'USD';
  const unitPriceKesCents = award.votePriceKesCents || db.settings.votePriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS;
  const unitPriceUsdCents = award.votePriceUsdCents || db.settings.votePriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS;
  const amountKesCents = rawCount * unitPriceKesCents;
  const amountUsdCents = rawCount * unitPriceUsdCents;
  const chargeAmountCents = currency === 'USD' ? amountUsdCents : amountKesCents;
  if (
    !Number.isSafeInteger(unitPriceKesCents) ||
    !Number.isSafeInteger(unitPriceUsdCents) ||
    unitPriceKesCents <= 0 ||
    unitPriceUsdCents <= 0
  ) {
    res.status(503).json({ error: 'Award vote pricing is not configured.' });
    return;
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    res.status(503).json({ error: 'Payment provider is not configured.' });
    return;
  }

  const reference = `PSK-VOTE-${Date.now()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  const channel =
    paymentMethod === 'paystack_mpesa'
      ? 'mobile_money'
      : paymentMethod === 'paystack_bank'
        ? 'bank'
        : 'card';

  try {
    const checkout = await initializePaystackTransaction({
      email: req.user!.email,
      amount: chargeAmountCents,
      currency,
      reference,
      channels: [channel],
      metadata: {
        purpose: 'award_vote',
        userId: req.user!.id,
        awardId: award.id,
        authorId,
        votesCount: rawCount,
        unitPriceKesCents,
        amountKesCents,
        unitPriceUsdCents,
        amountUsdCents,
        paymentMethod,
        expectedAmount: chargeAmountCents,
        currency,
      },
    });
    res.json({
      requiresRedirect: true,
      ...checkout,
      paystackMode: 'live',
      currency,
      amountUsdCents,
      amountKesCents,
      votesCount: rawCount,
    });
  } catch (error) {
    console.error('[paystack] Award vote initialization failed:', error);
    res.status(502).json({ error: 'Unable to initialize award vote checkout.' });
  }
}));

api.post('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  for (const n of db.notifications) {
    if (n.userId === req.user!.id) n.read = true;
  }
  saveDb();
  res.json({ ok: true });
});

// ---------- REVIEWS & RATINGS ----------
api.post('/reviews', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const targetType = ['book', 'audiobook', 'author'].includes(req.body?.targetType)
    ? req.body.targetType
    : 'book';
  const targetId = String(req.body?.targetId || '');
  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating || 5))));
  const title = String(req.body?.title || '').trim().slice(0, 90);
  const body = String(req.body?.body || '').trim().slice(0, 1000);

  if (!body || body.length < 5) {
    res.status(400).json({ error: 'Please write a brief review.' });
    return;
  }

  let targetTitle = '';
  let verifiedPurchase = false;

  if (targetType === 'author') {
    const author = db.authors.find((a) => a.id === targetId);
    if (!author) {
      res.status(404).json({ error: 'Author not found.' });
      return;
    }
    if (user.authorId === author.id) {
      res.status(400).json({ error: 'You cannot rate your own author profile.' });
      return;
    }
    targetTitle = author.name;
    verifiedPurchase = db.purchases.some((p) => p.userId === user.id && p.authorId === author.id);
  } else {
    const pub = db.publications.find((p) => p.id === targetId);
    if (!pub) {
      res.status(404).json({ error: 'Publication not found.' });
      return;
    }
    if (user.authorId === pub.authorId) {
      res.status(400).json({ error: 'You cannot review your own publication.' });
      return;
    }
    targetTitle = pub.title;
    verifiedPurchase = db.purchases.some((p) => p.userId === user.id && p.publicationId === pub.id);
  }

  const dup = db.reviews.find(
    (r) => r.userId === user.id && r.targetId === targetId && r.targetType === targetType
  );
  if (dup) {
    res.status(409).json({ error: 'You have already submitted a review here.' });
    return;
  }

  const review = {
    id: newUuid(),
    targetType: targetType as 'book' | 'audiobook' | 'author',
    targetId,
    targetTitle,
    userId: user.id,
    userName: user.name,
    userInitials: user.initials,
    rating,
    title: title || `${rating}-star rating`,
    body,
    verifiedPurchase,
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);

  if (targetType === 'author') {
    recomputeAuthorStats(targetId);
  } else {
    recomputePublicationStats(targetId);
  }
  saveDb();
  void invalidateCatalogCache();
  res.status(201).json({ review });
});

api.post('/reviews/:id/reply', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const review = db.reviews.find((r) => r.id === req.params.id);
  if (!review) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  const pub = db.publications.find((p) => p.id === review.targetId);
  if (!isAdminRole(user.roles) && (!pub || pub.authorId !== user.authorId) && review.targetId !== user.authorId) {
    res.status(403).json({ error: 'Only the author may reply to this review.' });
    return;
  }
  review.authorReply = String(req.body?.reply || '').trim().slice(0, 600);
  review.authorReplyAt = new Date().toISOString();
  saveDb();
  void invalidateCatalogCache();
  res.json({ review });
});

// ---------- WRITER PORTAL ----------
api.get('/writer/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.authorId) {
    res.status(403).json({ error: 'Writer account not activated.' });
    return;
  }
  const author = db.authors.find((a) => a.id === user.authorId);
  const publications = db.publications.filter((p) => p.authorId === user.authorId);
  const pubIds = new Set(publications.map((p) => p.id));
  const offers = db.offers.filter((o) => o.writerId === user.authorId);
  const purchases = db.purchases.filter((p) => p.authorId === user.authorId);
  const payouts = db.payouts.filter((p) => p.writerId === user.authorId);
  const reviews = db.reviews.filter((r) => pubIds.has(r.targetId) || r.targetId === user.authorId);
  const subscription = db.subscriptions.find((s) => s.writerId === user.authorId);
  const balance = getWriterBalanceUsdCents(user.authorId);

  const metrics = {
    totalPublications: publications.length,
    publishedCount: publications.filter((p) => p.status === 'published').length,
    totalViews: publications.reduce((s, p) => s + p.viewsCount, 0),
    uniqueVisitors: publications.reduce((s, p) => s + p.uniqueVisitors, 0),
    totalAcquisitions: publications.reduce((s, p) => s + p.acquisitionsCount, 0),
    totalPurchases: publications.reduce((s, p) => s + p.purchasesCount, 0),
    totalListeningHours: Number(publications.reduce((s, p) => s + p.listeningHours, 0).toFixed(1)),
    activeOffers: offers.filter((o) => o.status === 'active').length,
    ...balance,
    avgRating: author?.ratingAvg ?? 0,
    ratingCount: author?.ratingCount ?? 0,
  };

  const followers: WriterFollowerInfo[] = db.follows
    .filter((f) => f.authorId === user.authorId)
    .map((f) => {
      const u = db.users.find((usr) => usr.id === f.userId);
      if (!u) return null;
      const booksOwned = db.entitlements.filter((e) => e.userId === u.id && pubIds.has(e.publicationId)).length;
      return {
        userId: u.id,
        name: u.name,
        initials: u.initials,
        emailMasked: maskEmail(u.email),
        followedAt: f.createdAt,
        booksOwned,
      };
    })
    .filter((x): x is WriterFollowerInfo => x !== null)
    .sort((a, b) => new Date(b.followedAt).getTime() - new Date(a.followedAt).getTime());

  const readerStatsMap = new Map<string, { purchasesCount: number; ownedCount: number; spentUsdCents: number; progressSum: number; progressN: number; lastActivityAt: string }>();
  for (const ent of db.entitlements) {
    if (!pubIds.has(ent.publicationId) || ent.acquiredVia === 'author_owner') continue;
    const prev = readerStatsMap.get(ent.userId) || {
      purchasesCount: 0,
      ownedCount: 0,
      spentUsdCents: 0,
      progressSum: 0,
      progressN: 0,
      lastActivityAt: ent.lastActivityAt || ent.acquiredAt,
    };
    prev.ownedCount += 1;
    prev.progressSum += Math.max(0, Math.min(100, ent.readingProgress || 0));
    prev.progressN += 1;
    if (ent.lastActivityAt > prev.lastActivityAt) prev.lastActivityAt = ent.lastActivityAt;
    readerStatsMap.set(ent.userId, prev);
  }
  for (const pur of purchases) {
    if (pur.status !== 'completed') continue;
    const prev = readerStatsMap.get(pur.userId) || {
      purchasesCount: 0,
      ownedCount: 0,
      spentUsdCents: 0,
      progressSum: 0,
      progressN: 0,
      lastActivityAt: pur.createdAt,
    };
    prev.purchasesCount += 1;
    const usdCents = pur.currency === 'USD'
      ? pur.netPaidCents
      : Math.round(pur.netPaidCents / Math.max(1, db.settings.kesPerUsd));
    prev.spentUsdCents += usdCents;
    if (pur.createdAt > prev.lastActivityAt) prev.lastActivityAt = pur.createdAt;
    readerStatsMap.set(pur.userId, prev);
  }

  const topReaders: TopReaderInfo[] = Array.from(readerStatsMap.entries())
    .map(([uid, st]) => {
      const u = db.users.find((usr) => usr.id === uid);
      if (!u) return null;
      return {
        userId: u.id,
        name: u.name,
        initials: u.initials,
        emailMasked: maskEmail(u.email),
        purchasesCount: st.purchasesCount,
        ownedCount: st.ownedCount,
        spentUsdCents: st.spentUsdCents,
        avgProgressPct: st.progressN > 0 ? Math.round(st.progressSum / st.progressN) : 0,
        lastActivityAt: st.lastActivityAt,
      };
    })
    .filter((x): x is TopReaderInfo => x !== null)
    .sort((a, b) => (b.spentUsdCents - a.spentUsdCents) || (b.avgProgressPct - a.avgProgressPct) || (b.ownedCount - a.ownedCount))
    .slice(0, 15);

  res.json({ author, metrics, publications, offers, purchases, payouts, reviews, subscription, followers, topReaders });
});

api.post('/writer/payouts', rateLimit('writer-payout', 5, 3600), requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.authorId) {
    res.status(403).json({ error: 'Writer role required.' });
    return;
  }
  const balance = getWriterBalanceUsdCents(user.authorId);
  const amountUsdCents = Math.round(Number(req.body?.amountUsd || 0) * 100);
  const destination = String(req.body?.destination || '').trim();
  const rawChannel = typeof req.body?.channel === 'string' ? req.body.channel.trim() : '';
  const paystackChannel = VALID_PAYOUT_CHANNELS.has(rawChannel)
    ? (rawChannel as 'mpesa' | 'airtel_money' | 'buy_goods' | 'bank' | 'mobile_money')
    : destination.toLowerCase().includes('airtel')
      ? 'airtel_money'
      : destination.toLowerCase().includes('buy goods') || destination.toLowerCase().includes('till')
        ? 'buy_goods'
        : destination.toLowerCase().includes('m-pesa') || destination.toLowerCase().includes('mpesa')
          ? 'mpesa'
          : 'bank';
  const currency: CurrencyCode = req.body?.currency === 'KES' || ['mpesa', 'airtel_money', 'buy_goods'].includes(paystackChannel) ? 'KES' : 'USD';

  if (amountUsdCents < 100) {
    res.status(400).json({ error: 'Minimum payout request is $1.00.' });
    return;
  }
  if (amountUsdCents > balance.availableUsdCents) {
    res.status(400).json({ error: 'Requested amount exceeds your available balance.' });
    return;
  }
  if (destination.length < 4) {
    res.status(400).json({ error: 'Please provide a valid Bank, M-Pesa, Airtel Money, or Buy Goods Till destination.' });
    return;
  }
  const payout = {
    id: newUuid(),
    writerId: user.authorId,
    writerName: user.name,
    amountUsdCents,
    amountKesCents: Math.round(amountUsdCents * db.settings.kesPerUsd),
    currency,
    destination: destination.slice(0, 140),
    paystackChannel,
    status: 'pending' as const,
    requestedAt: new Date().toISOString(),
  };
  db.payouts.unshift(payout);
  const admin = db.users.find((u) => isAdminRole(u.roles));
  if (admin) {
    pushNotification(admin.id, 'New payout request', `${user.name} requested a payout of $${(amountUsdCents / 100).toFixed(2)} via ${paystackChannel.replace(/_/g, ' ')}.`, 'payout', '/admin/payouts');
  }
  saveDb();
  res.status(201).json({ payout });
});

api.post('/writer/subscription', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.authorId) {
    res.status(403).json({ error: 'Writer role required.' });
    return;
  }
  const pkg = db.packages.find((p) => p.code === req.body?.packageCode || p.id === req.body?.packageId);
  if (!pkg) {
    res.status(404).json({ error: 'Package not found.' });
    return;
  }
  if (req.body?.startTrial !== true) {
    res.status(402).json({ error: 'Paid writer plans must be activated through Paystack checkout.' });
    return;
  }
  if (!Number.isSafeInteger(pkg.trialDays) || pkg.trialDays <= 0) {
    res.status(400).json({ error: 'This package does not include a free trial.' });
    return;
  }

  const existing = db.subscriptions.find((s) => s.writerId === user.authorId);
  if (existing) {
    const trialStillActive =
      existing.status === 'trial' &&
      new Date(existing.currentPeriodEnd).getTime() > Date.now();
    if (trialStillActive && existing.packageId === pkg.id) {
      res.json({ subscription: existing, duplicate: true });
      return;
    }
    res.status(409).json({ error: 'The writer trial has already been used.' });
    return;
  }

  const trialStartedAt = new Date().toISOString();
  const trialEndsAt = new Date(Date.now() + pkg.trialDays * 86_400_000).toISOString();
  const subscription = {
    id: newUuid(),
    writerId: user.authorId,
    packageId: pkg.id,
    packageCode: pkg.code,
    packageName: pkg.name,
    status: 'trial' as const,
    trialStartedAt,
    trialEndsAt,
    currentPeriodEnd: trialEndsAt,
    amountUsdCents: pkg.priceUsdCents,
    currency: user.preferredCurrency,
  };
  db.subscriptions.push(subscription);
  saveDb();
  res.json({ subscription });
});

// ---------- NEWSLETTER & SUPPORT ----------
api.post('/newsletter', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const db = getDb();
  if (!db.newsletter.some((n) => n.email === email)) {
    db.newsletter.push({ email, subscribedAt: new Date().toISOString() });
    saveDb();
  }
  res.status(201).json({ subscribed: true });
});

api.post('/support', (req, res) => {
  const db = getDb();
  const userName = String(req.body?.userName || 'Reader').trim();
  const userEmail = String(req.body?.userEmail || '').trim();
  const topic = String(req.body?.topic || 'General Support').trim();
  const subject = String(req.body?.subject || '').trim();
  const message = String(req.body?.message || '').trim();
  if (!userEmail || !subject || !message) {
    res.status(400).json({ error: 'Please complete email, subject, and message.' });
    return;
  }
  const ticket = {
    id: newUuid(),
    userName,
    userEmail,
    topic,
    subject,
    message,
    status: 'open' as const,
    createdAt: new Date().toISOString(),
  };
  db.tickets.unshift(ticket);
  if (topic.toLowerCase().includes('copyright')) {
    db.reports.unshift({
      id: newUuid(),
      type: 'copyright',
      targetId: ticket.id,
      targetTitle: subject,
      reporterName: userName,
      reason: message.slice(0, 220),
      status: 'open',
      createdAt: new Date().toISOString(),
    });
  }
  saveDb();
  res.status(201).json({ ticket });
});

// ---------- PUBLIC COPYRIGHT & AUTHENTICITY REPORTING ----------
api.post('/copyright-reports', rateLimit('copyright-report', 10, 60), (req, res) => {
  const db = getDb();
  const reporterName = String(req.body?.reporterName || '').trim().slice(0, 120);
  const reporterEmail = String(req.body?.reporterEmail || '').trim().slice(0, 160);
  const targetTitle = String(req.body?.targetTitle || '').trim().slice(0, 160);
  const targetId = String(req.body?.targetId || '').trim().slice(0, 80);
  const concernType = String(req.body?.concernType || 'copyright').trim();
  const reason = String(req.body?.reason || '').trim().slice(0, 1200);
  if (!reporterName || !reporterEmail || !targetTitle || !reason) {
    res.status(400).json({ error: 'Please provide your name, email, affected title, and details.' });
    return;
  }
  const matchedPub = targetId
    ? db.publications.find((p) => p.id === targetId || p.slug === targetId)
    : db.publications.find((p) => p.title.toLowerCase() === targetTitle.toLowerCase());

  const reportType = concernType === 'ai_generated' ? 'publication' : 'copyright';
  const report = {
    id: newUuid(),
    type: reportType as 'copyright' | 'publication',
    targetId: matchedPub?.id || targetId || 'external',
    targetTitle: matchedPub?.title || targetTitle,
    reporterName: `${reporterName} (${reporterEmail})`,
    reason: `[${concernType === 'ai_generated' ? 'Suspected AI Content' : 'Copyright Claim'}] ${reason}`,
    status: 'open' as const,
    createdAt: new Date().toISOString(),
  };
  db.reports.unshift(report);
  if (matchedPub) {
    if (concernType === 'ai_generated') {
      matchedPub.humanAuthenticityStatus = 'flagged_ai';
    } else {
      matchedPub.copyrightStatus = 'under_review';
    }
    matchedPub.updatedAt = new Date().toISOString();
  }
  const adminUser = db.users.find((u) => isAdminRole(u.roles));
  if (adminUser) {
    pushNotification(
      adminUser.id,
      concernType === 'ai_generated' ? 'Suspected AI content flagged' : 'New copyright takedown report',
      `${report.targetTitle} reported by ${reporterName}.`,
      'moderation',
      '/admin/reports'
    );
  }
  saveDb();
  void invalidateCatalogCache();
  res.status(201).json({ report });
});

// ---------- ADVERTISING WITH AQILI (PUBLIC PLANS & CAMPAIGN BOOKING) ----------
function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

api.get('/ads/plans', (_req, res) => {
  const db = getDb();
  res.json({
    adsEnabled: db.settings.adsEnabled !== false,
    minSubscribersForAds: db.settings.minSubscribersForAds ?? 1000,
    plans: db.adPlans.filter((p) => p.active),
  });
});

api.get('/reader/premium/status', requireAuth, (req: AuthedRequest, res) => {
  const premium = hasActiveReaderPremium(req.user);
  const db = getDb();
  const subscription = db.readerPremiumSubscriptions.find(
    (item) =>
      item.userId === req.user!.id &&
      (item.status === 'active' || item.status === 'trial')
  );
  res.json({
    premium,
    status: premium ? subscription?.status : 'none',
    currentPeriodEnd: premium ? subscription?.currentPeriodEnd : null,
  });
});

api.post('/reader/premium/checkout', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const currency: CurrencyCode = req.body?.currency === 'KES' ? 'KES' : 'USD';
  const now = Date.now();
  const existing = db.readerPremiumSubscriptions.find(
    (item) =>
      item.userId === req.user!.id &&
      (item.status === 'active' || item.status === 'trial') &&
      new Date(item.currentPeriodEnd).getTime() > now
  );
  if (existing) {
    res.json({ checkoutRequired: false, premium: true, subscription: existing });
    return;
  }
  res.status(202).json({
    checkoutRequired: true,
    provider: 'paystack',
    currency,
    message: 'A Paystack checkout session must be initialized before Premium is activated.',
  });
});

api.get('/ads/eligible/:placement', attachOptionalAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  if (db.settings.adsEnabled === false || hasActiveReaderPremium(req.user)) {
    res.json({ adsEnabled: false, campaigns: [] });
    return;
  }
  const placement = String(req.params.placement || '').toLowerCase();
  const now = Date.now();
  const campaigns = db.adCampaigns
    .filter(
      (campaign) =>
        campaign.status === 'active' &&
        campaign.placement.toLowerCase().includes(placement) &&
        (!campaign.startsAt || new Date(campaign.startsAt).getTime() <= now) &&
        (!campaign.endsAt || new Date(campaign.endsAt).getTime() >= now)
    )
    .slice(0, 3)
    .map((campaign) => ({
      id: campaign.id,
      headline: campaign.headline,
      summary: campaign.summary,
      targetUrl: campaign.targetUrl,
      placement: campaign.placement,
      creativeLabel: 'Advertisement',
    }));
  res.json({ adsEnabled: true, campaigns });
});

api.post('/ads/campaigns', rateLimit('ad-campaign', 10, 60), requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (db.settings.adsEnabled === false) {
    res.status(400).json({ error: 'Advertising bookings are currently paused by the administrator.' });
    return;
  }
  const planId = String(req.body?.planId || '').trim();
  const plan = db.adPlans.find((p) => p.id === planId && p.active);
  if (!plan) {
    res.status(404).json({ error: 'Selected advertising package is unavailable.' });
    return;
  }
  const advertiserName = String(req.body?.advertiserName || user.name || '').trim().slice(0, 120);
  const advertiserEmail = String(req.body?.advertiserEmail || user.email || '').trim().toLowerCase().slice(0, 160);
  const companyName = String(req.body?.companyName || '').trim().slice(0, 120);
  const headline = String(req.body?.headline || '').trim().slice(0, 120);
  const summary = String(req.body?.summary || '').trim().slice(0, 400);
  const targetUrl = String(req.body?.targetUrl || '').trim();
  const currency: CurrencyCode = req.body?.currency === 'KES' ? 'KES' : 'USD';
  const paymentMethod: AdCampaign['paymentMethod'] = ['paystack_card', 'paystack_mpesa', 'paystack_bank'].includes(req.body?.paymentMethod)
    ? req.body.paymentMethod
    : 'paystack_card';

  if (!advertiserName || !advertiserEmail || !companyName || !headline || !targetUrl) {
    res.status(400).json({ error: 'Complete all campaign details including destination URL.' });
    return;
  }
  if (!isSafeHttpUrl(targetUrl)) {
    res.status(400).json({ error: 'Destination URL must start with https:// or http://.' });
    return;
  }
  const now = new Date().toISOString();
  const campaign: AdCampaign = {
    id: newUuid(),
    ownerUserId: user.id,
    advertiserName,
    advertiserEmail,
    companyName,
    targetUrl,
    headline,
    summary: summary || `${companyName} sponsored placement on AQILI.`,
    placement: plan.placement,
    planId: plan.id,
    planName: plan.name,
    currency,
    amountUsdCents: plan.priceUsdCents,
    amountKesCents: plan.priceKesCents,
    paymentMethod,
    paymentReference: `PSK-AD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    status: 'pending_review',
    impressions: 0,
    clicks: 0,
    createdAt: now,
    updatedAt: now,
  };
  db.adCampaigns.unshift(campaign);
  const adminUser = db.users.find((u) => isAdminRole(u.roles));
  if (adminUser) {
    pushNotification(
      adminUser.id,
      'New advertising campaign booked',
      `${companyName} requested "${plan.name}" (${currency === 'USD' ? `$${(plan.priceUsdCents / 100).toFixed(2)}` : `KES ${Math.round(plan.priceKesCents / 100).toLocaleString()}`}).`,
      'system',
      '/admin/ads'
    );
  }
  saveDb();
  res.status(201).json({ campaign });
});

// ---------- PARTNERSHIP ONBOARDING & VERIFICATION ----------
const VALID_PARTNERSHIP_TYPES = new Set<PartnershipType>([
  'publisher',
  'distributor',
  'sponsor',
  'literary_org',
  'institution',
  'media',
]);

api.get('/partners/me', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const application = db.partnerApplications.find((p) => p.userId === req.user!.id) || null;
  res.json({ application });
});

api.post('/partners/apply', rateLimit('partner-apply', 10, 60), requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const organizationName = String(req.body?.organizationName || '').trim().slice(0, 140);
  const rawType = String(req.body?.partnershipType || 'publisher') as PartnershipType;
  const partnershipType: PartnershipType = VALID_PARTNERSHIP_TYPES.has(rawType) ? rawType : 'publisher';
  const websiteUrl = String(req.body?.websiteUrl || '').trim();
  const country = String(req.body?.country || '').trim().slice(0, 80);
  const regionsServed = String(req.body?.regionsServed || '').trim().slice(0, 180);
  const rawRegId = String(req.body?.registrationId || '').trim();
  const rawTaxId = String(req.body?.taxId || '').trim();
  const audienceSize = String(req.body?.audienceSize || '').trim().slice(0, 80);
  const proposalSummary = String(req.body?.proposalSummary || '').trim().slice(0, 1200);
  const authenticityDeclaration = Boolean(req.body?.authenticityDeclaration);
  const termsDeclaration = Boolean(req.body?.termsDeclaration);

  if (!organizationName || !country || !websiteUrl || !proposalSummary) {
    res.status(400).json({ error: 'Complete organization name, country, website URL, and proposal summary.' });
    return;
  }
  if (!isSafeHttpUrl(websiteUrl)) {
    res.status(400).json({ error: 'Website URL must start with https:// or http://.' });
    return;
  }
  if (!authenticityDeclaration || !termsDeclaration) {
    res.status(400).json({ error: 'Confirm both the human-authenticity policy and partnership terms declarations.' });
    return;
  }

  const now = new Date().toISOString();
  const existing = db.partnerApplications.find((p) => p.userId === user.id);
  const regLast4 = rawRegId ? rawRegId.replace(/\s+/g, '').slice(-4) : existing?.registrationIdLast4 || '';
  const taxLast4 = rawTaxId ? rawTaxId.replace(/\s+/g, '').slice(-4) : existing?.taxIdLast4 || '';

  const record: PartnerApplication = existing
    ? {
        ...existing,
        applicantName: user.name,
        applicantEmail: user.email,
        organizationName,
        partnershipType,
        websiteUrl,
        country,
        regionsServed,
        registrationIdLast4: regLast4,
        taxIdLast4: taxLast4,
        audienceSize,
        proposalSummary,
        authenticityDeclaration,
        termsDeclaration,
        status: 'pending_review',
        updatedAt: now,
      }
    : {
        id: newUuid(),
        userId: user.id,
        applicantName: user.name,
        applicantEmail: user.email,
        organizationName,
        partnershipType,
        websiteUrl,
        country,
        regionsServed,
        registrationIdLast4: regLast4,
        taxIdLast4: taxLast4,
        audienceSize,
        proposalSummary,
        authenticityDeclaration,
        termsDeclaration,
        status: 'pending_review',
        submittedAt: now,
        updatedAt: now,
      };

  if (existing) Object.assign(existing, record);
  else db.partnerApplications.unshift(record);

  const adminUser = db.users.find((u) => isAdminRole(u.roles));
  if (adminUser) {
    pushNotification(
      adminUser.id,
      'New partner application submitted',
      `${organizationName} (${partnershipType.replace(/_/g, ' ')}) is awaiting admin verification.`,
      'system',
      '/admin/partners'
    );
  }
  addAuditLog(user, 'partner.applied', 'partner', record.id, `${organizationName} submitted a partner application.`);
  saveDb();
  res.status(existing ? 200 : 201).json({ application: record });
});

api.get('/admin/partners', requireAdmin, (_req, res) => {
  res.json({ partnerApplications: getDb().partnerApplications });
});

api.patch('/admin/partners/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const appRecord = db.partnerApplications.find((p) => p.id === req.params.id);
  if (!appRecord) {
    res.status(404).json({ error: 'Partner application not found.' });
    return;
  }
  const allowed = ['pending_review', 'changes_requested', 'approved', 'rejected'] as const;
  const nextStatus = String(req.body?.status || '') as PartnerApplication['status'];
  if (!(allowed as readonly string[]).includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid partner status.' });
    return;
  }
  const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim().slice(0, 600) : appRecord.reviewNote;
  appRecord.status = nextStatus;
  appRecord.reviewNote = reviewNote;
  appRecord.reviewedBy = req.user!.name;
  appRecord.reviewedAt = new Date().toISOString();
  appRecord.updatedAt = appRecord.reviewedAt;

  pushNotification(
    appRecord.userId,
    `Partner application ${nextStatus.replace(/_/g, ' ')}`,
    reviewNote || `${appRecord.organizationName} status updated to ${nextStatus.replace(/_/g, ' ')}.`,
    'system',
    '/advertise'
  );
  addAuditLog(req.user!, `partner.${nextStatus}`, 'partner', appRecord.id, `${appRecord.organizationName} marked ${nextStatus}.`);
  saveDb();
  res.json({ application: appRecord });
});

// ---------- WRITER MONETIZATION VERIFICATION ----------
function maskTail(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '').slice(-4);
  return cleaned ? `••••${cleaned}` : '••••';
}

api.get('/writer/monetization', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const appRecord = db.monetizationApplications.find((m) => m.writerId === req.user!.id) || null;
  res.json({ application: appRecord });
});

api.post('/writer/monetization', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  if (!user.roles.includes('writer')) {
    res.status(403).json({ error: 'Activate your Writer Studio before applying for monetization.' });
    return;
  }
  const legalFullName = String(req.body?.legalFullName || '').trim().slice(0, 140);
  const country = String(req.body?.country || '').trim().slice(0, 80);
  const governmentIdType: MonetizationApplication['governmentIdType'] = ['national_id', 'passport', 'drivers_license'].includes(req.body?.governmentIdType)
    ? req.body.governmentIdType
    : 'national_id';
  const rawGovId = String(req.body?.governmentIdNumber || '').trim();
  const rawTaxId = String(req.body?.taxIdNumber || '').trim();
  const residencyAddress = String(req.body?.residencyAddress || '').trim().slice(0, 240);
  const payoutChannel: MonetizationApplication['payoutChannel'] = req.body?.payoutChannel === 'bank' ? 'bank' : 'mpesa';
  const rawPayoutAcct = String(req.body?.payoutAccount || '').trim();
  const portfolioUrlRaw = String(req.body?.portfolioUrl || '').trim();
  const humanAuthoredDeclaration = Boolean(req.body?.humanAuthoredDeclaration);
  const copyrightOwnershipDeclaration = Boolean(req.body?.copyrightOwnershipDeclaration);

  if (!legalFullName || !country || !residencyAddress || !rawGovId || !rawTaxId || !rawPayoutAcct) {
    res.status(400).json({ error: 'All legal identity, tax, residency, and payout verification fields are required.' });
    return;
  }
  if (!humanAuthoredDeclaration || !copyrightOwnershipDeclaration) {
    res.status(400).json({
      error: 'You must declare both 100% human authorship (no AI content) and full copyright ownership to qualify for monetization.',
    });
    return;
  }
  if (portfolioUrlRaw && !isSafeHttpUrl(portfolioUrlRaw)) {
    res.status(400).json({ error: 'Portfolio URL must start with https:// or http://.' });
    return;
  }

  const now = new Date().toISOString();
  const existing = db.monetizationApplications.find((m) => m.writerId === user.id);
  const nextApp: MonetizationApplication = existing
    ? {
        ...existing,
        legalFullName,
        country,
        governmentIdType,
        governmentIdLast4: rawGovId.replace(/\s+/g, '').slice(-4) || existing.governmentIdLast4,
        taxIdLast4: rawTaxId.replace(/\s+/g, '').slice(-4) || existing.taxIdLast4,
        residencyAddress,
        payoutChannel,
        payoutAccountMasked: maskTail(rawPayoutAcct),
        portfolioUrl: portfolioUrlRaw || undefined,
        humanAuthoredDeclaration,
        copyrightOwnershipDeclaration,
        status: 'pending_review',
        updatedAt: now,
      }
    : {
        id: newUuid(),
        writerId: user.id,
        writerName: user.name,
        writerEmail: user.email,
        authorId: user.authorId,
        status: 'pending_review',
        legalFullName,
        country,
        governmentIdType,
        governmentIdLast4: rawGovId.replace(/\s+/g, '').slice(-4),
        taxIdLast4: rawTaxId.replace(/\s+/g, '').slice(-4),
        residencyAddress,
        payoutChannel,
        payoutAccountMasked: maskTail(rawPayoutAcct),
        portfolioUrl: portfolioUrlRaw || undefined,
        humanAuthoredDeclaration,
        copyrightOwnershipDeclaration,
        identityVerified: false,
        taxVerified: false,
        payoutVerified: false,
        originalWorkVerified: false,
        complianceScore: 0,
        submittedAt: now,
        updatedAt: now,
      };

  if (!existing) {
    db.monetizationApplications.unshift(nextApp);
  } else {
    Object.assign(existing, nextApp);
  }

  const adminUser = db.users.find((u) => isAdminRole(u.roles));
  if (adminUser) {
    pushNotification(
      adminUser.id,
      'Writer monetization verification submitted',
      `${user.name} submitted identity, tax, payout & human-work verification.`,
      'system',
      '/admin/monetization'
    );
  }
  addAuditLog(user, 'monetization.submitted', 'monetization', nextApp.id, `${user.name} submitted monetization verification.`);
  saveDb();
  res.status(existing ? 200 : 201).json({ application: nextApp });
});

// ---------- ADMIN (STRICTLY RBAC PROTECTED) ----------
api.get('/admin/overview', requireAdmin, (_req, res) => {
  const db = getDb();
  const toUsd = (cents: number, currency: CurrencyCode) =>
    currency === 'USD' ? cents : Math.round(cents / db.settings.kesPerUsd);

  const completed = db.purchases.filter((p) => p.status === 'completed');
  const grossSalesUsdCents = completed.reduce((s, p) => s + toUsd(p.netPaidCents, p.currency), 0);
  const platformRevenueUsdCents = completed.reduce((s, p) => s + toUsd(p.commissionAmountCents, p.currency), 0);
  const writerEarningsUsdCents = completed.reduce((s, p) => s + toUsd(p.writerEarningsCents, p.currency), 0);

  res.json({
    metrics: {
      totalUsers: db.users.length,
      readers: db.users.filter((u) => u.roles.includes('reader')).length,
      writers: db.users.filter((u) => u.roles.includes('writer')).length,
      totalPublications: db.publications.length,
      publishedBooks: db.publications.filter((p) => p.status === 'published' && p.format !== 'audiobook').length,
      publishedAudiobooks: db.publications.filter((p) => p.status === 'published' && p.format !== 'ebook').length,
      pendingSubmissions: db.publications.filter((p) => p.status === 'pending_review').length,
      totalPurchases: completed.length,
      grossSalesUsdCents,
      platformRevenueUsdCents,
      writerEarningsUsdCents,
      activeSubscriptions: db.subscriptions.filter((s) => s.status === 'active').length,
      activeTrials: db.subscriptions.filter((s) => s.status === 'trial').length,
      pendingPayouts: db.payouts.filter((p) => p.status === 'pending').length,
      openReports: db.reports.filter((r) => r.status === 'open').length,
      totalAwardVotes: db.awardVotes.reduce((sum, v) => sum + (v.votesCount || 1), 0),
      totalAwardRaisedKesCents: db.awardVotes.reduce(
        (sum, v) => sum + (v.amountKesCents || (v.votesCount || 1) * (db.settings.votePriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS)),
        0
      ),
      totalAwardRaisedUsdCents: db.awardVotes.reduce(
        (sum, v) => sum + (v.amountUsdCents || (v.votesCount || 1) * (db.settings.votePriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS)),
        0
      ),
      openAwards: db.awards.filter((a) => a.status === 'open').length,
      pendingMonetization: db.monetizationApplications.filter((m) => m.status === 'pending_review').length,
      activeAdCampaigns: db.adCampaigns.filter((c) => c.status === 'active').length,
      pendingAdCampaigns: db.adCampaigns.filter((c) => c.status === 'pending_review').length,
      pendingPartners: db.partnerApplications.filter((p) => p.status === 'pending_review').length,
      flaggedAiCount: db.publications.filter((p) => p.humanAuthenticityStatus === 'flagged_ai' || p.humanAuthenticityStatus === 'rejected_ai').length,
      copyrightStruckCount: db.publications.filter((p) => p.copyrightStatus === 'struck').length,
    },
    users: db.users.map(toPublicUser),
    authors: db.authors,
    publications: db.publications,
    payouts: db.payouts,
    purchases: db.purchases,
    subscriptions: db.subscriptions,
    packages: db.packages,
    reviews: db.reviews,
    reports: db.reports,
    tickets: db.tickets,
    awards: buildAwardsWithResults(),
    adPlans: db.adPlans,
    adCampaigns: db.adCampaigns,
    monetizationApplications: db.monetizationApplications,
    partnerApplications: db.partnerApplications,
    newsletterSubscribers: db.newsletter,
    auditLogs: db.auditLogs,
    settings: db.settings,
  });
});

api.get('/admin/awards', requireAdmin, (_req, res) => {
  res.json({ awards: buildAwardsWithResults() });
});

api.post('/admin/awards', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const title = String(req.body?.title || '').trim().slice(0, 100);
  const category = String(req.body?.category || 'General').trim().slice(0, 60);
  const season = String(req.body?.season || '2026 Season').trim().slice(0, 40);
  const description = String(req.body?.description || '').trim().slice(0, 400);
  const rawNominees: unknown[] = Array.isArray(req.body?.nomineeAuthorIds) ? req.body.nomineeAuthorIds : [];
  const validAuthorIds = new Set(db.authors.map((a) => a.id));
  const nomineeAuthorIds = Array.from(
    new Set(rawNominees.filter((id): id is string => typeof id === 'string' && validAuthorIds.has(id)))
  );
  if (title.length < 3) {
    res.status(400).json({ error: 'Award title must be at least 3 characters.' });
    return;
  }
  if (nomineeAuthorIds.length < 2) {
    res.status(400).json({ error: 'Select at least two nominated writers.' });
    return;
  }
  const now = new Date().toISOString();
  const closesAt =
    typeof req.body?.closesAt === 'string' && req.body.closesAt.trim()
      ? new Date(req.body.closesAt).toISOString()
      : undefined;
  const prizeGiftNote = String(req.body?.prizeGiftNote || 'Supports contestant gifts & rising global writers.').trim().slice(0, 240);
  const rawPriceKes = Number(req.body?.votePriceKes ?? 20);
  const votePriceKesCents =
    Number.isFinite(rawPriceKes) && rawPriceKes >= 1 && rawPriceKes <= 5000
      ? Math.round(rawPriceKes * 100)
      : db.settings.votePriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS;
  const rawPriceUsd = Number(req.body?.votePriceUsd ?? 2);
  const votePriceUsdCents =
    Number.isFinite(rawPriceUsd) && rawPriceUsd >= 0.5 && rawPriceUsd <= 500
      ? Math.round(rawPriceUsd * 100)
      : db.settings.votePriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS;
  const award = {
    id: newUuid(),
    title,
    category,
    season,
    description,
    prizeGiftNote,
    votePriceKesCents,
    votePriceUsdCents,
    nomineeAuthorIds,
    status: 'open' as const,
    closesAt: closesAt && !Number.isNaN(Date.parse(closesAt)) ? closesAt : undefined,
    createdAt: now,
    updatedAt: now,
  };
  db.awards.unshift(award);
  addAuditLog(req.user!, 'award.created', 'award', award.id, `Created award "${award.title}" with ${nomineeAuthorIds.length} nominees.`);
  saveDb();
  res.status(201).json({ awards: buildAwardsWithResults() });
});

api.patch('/admin/awards/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const award = db.awards.find((a) => a.id === req.params.id);
  if (!award) {
    res.status(404).json({ error: 'Award not found.' });
    return;
  }
  if (typeof req.body?.title === 'string' && req.body.title.trim().length >= 3) {
    award.title = req.body.title.trim().slice(0, 100);
  }
  if (typeof req.body?.category === 'string' && req.body.category.trim()) {
    award.category = req.body.category.trim().slice(0, 60);
  }
  if (typeof req.body?.season === 'string' && req.body.season.trim()) {
    award.season = req.body.season.trim().slice(0, 40);
  }
  if (typeof req.body?.description === 'string') {
    award.description = req.body.description.trim().slice(0, 400);
  }
  if (typeof req.body?.prizeGiftNote === 'string') {
    award.prizeGiftNote = req.body.prizeGiftNote.trim().slice(0, 240);
  }
  if (req.body?.votePriceKes !== undefined) {
    const rawPriceKes = Number(req.body.votePriceKes);
    if (Number.isFinite(rawPriceKes) && rawPriceKes >= 1 && rawPriceKes <= 5000) {
      award.votePriceKesCents = Math.round(rawPriceKes * 100);
    }
  }
  if (req.body?.votePriceUsd !== undefined) {
    const rawPriceUsd = Number(req.body.votePriceUsd);
    if (Number.isFinite(rawPriceUsd) && rawPriceUsd >= 0.5 && rawPriceUsd <= 500) {
      award.votePriceUsdCents = Math.round(rawPriceUsd * 100);
    }
  }
  if (Array.isArray(req.body?.nomineeAuthorIds)) {
    const validAuthorIds = new Set(db.authors.map((a) => a.id));
    const nextNominees = Array.from(
      new Set(
        (req.body.nomineeAuthorIds as unknown[]).filter(
          (id): id is string => typeof id === 'string' && validAuthorIds.has(id)
        )
      )
    );
    if (nextNominees.length >= 2) {
      award.nomineeAuthorIds = nextNominees;
    }
  }
  if (req.body?.status === 'open' || req.body?.status === 'closed') {
    award.status = req.body.status;
  }
  if (req.body?.winnerAuthorId === null || req.body?.winnerAuthorId === '') {
    award.winnerAuthorId = undefined;
  } else if (typeof req.body?.winnerAuthorId === 'string') {
    if (award.nomineeAuthorIds.includes(req.body.winnerAuthorId)) {
      award.winnerAuthorId = req.body.winnerAuthorId;
      award.status = 'closed';
      const winner = db.authors.find((a) => a.id === award.winnerAuthorId);
      const winnerUser = winner ? db.users.find((u) => u.authorId === winner.id) : undefined;
      if (winnerUser) {
        pushNotification(
          winnerUser.id,
          `Winner: ${award.title}`,
          `Congratulations! You were announced as winner of ${award.title} (${award.season}).`,
          'system',
          '/awards'
        );
      }
    }
  }
  award.updatedAt = new Date().toISOString();
  addAuditLog(req.user!, 'award.updated', 'award', award.id, `Updated award "${award.title}" (status=${award.status}).`);
  saveDb();
  res.json({ awards: buildAwardsWithResults() });
});

api.delete('/admin/awards/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const idx = db.awards.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Award not found.' });
    return;
  }
  const [removed] = db.awards.splice(idx, 1);
  db.awardVotes = db.awardVotes.filter((v) => v.awardId !== removed.id);
  addAuditLog(req.user!, 'award.deleted', 'award', removed.id, `Deleted award "${removed.title}".`);
  saveDb();
  res.json({ awards: buildAwardsWithResults() });
});

api.post('/admin/admins', requireSuperAdmin, asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim();
  const password = String(req.body?.password || '');
  const promoteExisting = Boolean(req.body?.promoteExisting);
  const validRoles: UserRole[] = ['super_admin', 'admin', 'finance_admin', 'content_moderator', 'writer', 'reader'];
  const rawRoles: unknown[] = Array.isArray(req.body?.roles) ? req.body.roles : ['admin'];
  const roles = Array.from(
    new Set(rawRoles.filter((r): r is UserRole => typeof r === 'string' && validRoles.includes(r as UserRole)))
  );
  if (!email.includes('@')) {
    res.status(400).json({ error: 'A valid email address is required.' });
    return;
  }
  if (!roles.some((r) => ['super_admin', 'admin', 'finance_admin', 'content_moderator'].includes(r))) {
    roles.push('admin');
  }
  if (!roles.includes('reader')) roles.push('reader');

  const existing = db.users.find((u) => u.email.toLowerCase() === email);
  if (existing) {
    if (!promoteExisting) {
      res.status(409).json({
        error: 'An account with that email already exists. Enable "Promote existing account" to grant admin access while keeping their writer/reader roles.',
      });
      return;
    }
    const mergedRoles = Array.from(new Set([...existing.roles, ...roles])) as UserRole[];
    existing.roles = mergedRoles;
    if (name.length >= 2) {
      existing.name = name.slice(0, 80);
      existing.initials = makeInitials(existing.name);
    }
    if (password) {
      if (password.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }
      existing.passwordHash = hashPassword(password);
    }
    if (existing.status === 'suspended') {
      existing.status = 'active';
    }
    addAuditLog(
      req.user!,
      'admin.promoted',
      'user',
      existing.id,
      `Promoted existing account ${existing.name} (${existing.email}) to roles [${mergedRoles.join(', ')}] via AQILI database.`
    );
    saveDb();
    res.status(200).json({ user: toPublicUser(existing), promoted: true, provisionedVia: 'database' });
    return;
  }

  if (name.length < 2) {
    res.status(400).json({ error: 'Full name is required to create a new administrator.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Temporary password must be at least 8 characters.' });
    return;
  }

  const newUser: StoredUser = {
    id: newUuid(),
    email,
    name: name.slice(0, 80),
    initials: makeInitials(name),
    passwordHash: hashPassword(password),
    roles,
    status: 'active',
    preferredCurrency: 'USD',
    preferredLanguage: 'English',
    createdAt: new Date().toISOString(),
  };
  db.users.unshift(newUser);
  addAuditLog(
    req.user!,
    'admin.created',
    'user',
    newUser.id,
    `Created admin ${newUser.name} (${newUser.email}) with roles [${roles.join(', ')}] via AQILI database.`
  );
  saveDb();
  res.status(201).json({ user: toPublicUser(newUser), promoted: false, provisionedVia: 'database' });
}));

api.patch('/admin/users/:id', requireAdmin, asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (req.body?.status === 'active' || req.body?.status === 'suspended' || req.body?.status === 'revoked') {
    if (target.id === req.user!.id && req.body.status !== 'active') {
      res.status(400).json({ error: 'Cannot suspend or revoke your own admin account.' });
      return;
    }
    const otherActiveSuperAdmins = db.users.filter(
      (u) => u.id !== target.id && u.roles.includes('super_admin') && u.status === 'active'
    );
    if (target.roles.includes('super_admin') && req.body.status !== 'active' && otherActiveSuperAdmins.length === 0) {
      res.status(400).json({ error: 'Cannot revoke or suspend the last active Super Admin.' });
      return;
    }
    target.status = req.body.status;
    if (target.status === 'revoked') {
      target.revokedReason = String(req.body?.revokedReason || 'Account revoked due to policy or copyright violation.').trim().slice(0, 300);
      target.revokedAt = new Date().toISOString();
      target.revokedBy = req.user!.name;
      // Optional one-step takedown of all works by this revoked writer
      if (req.body?.unpublishAllWorks && target.authorId) {
        let count = 0;
        for (const pub of db.publications) {
          if (pub.authorId === target.authorId && pub.status === 'published') {
            pub.status = 'unpublished';
            pub.copyrightStatus = 'struck';
            pub.copyrightNote = target.revokedReason;
            pub.updatedAt = new Date().toISOString();
            count += 1;
          }
        }
        if (count > 0) {
          recomputeAuthorStats(target.authorId);
          void invalidateCatalogCache();
        }
      }
      addAuditLog(
        req.user!,
        'user.revoked',
        'user',
        target.id,
        `Revoked ${target.name}: ${target.revokedReason}`
      );
    } else if (target.status === 'active') {
      target.revokedReason = undefined;
      target.revokedAt = undefined;
      target.revokedBy = undefined;
      addAuditLog(req.user!, 'user.active', 'user', target.id, `${target.name} restored to active.`);
    } else {
      addAuditLog(req.user!, `user.${target.status}`, 'user', target.id, `${target.name} marked ${target.status}.`);
    }
  }
  if (Array.isArray(req.body?.roles)) {
    if (!req.user!.roles.includes('super_admin')) {
      res.status(403).json({ error: 'Only a Super Admin can assign or modify roles.' });
      return;
    }
    const validRoles: UserRole[] = ['super_admin', 'admin', 'finance_admin', 'content_moderator', 'writer', 'reader'];
    const rawNextRoles: unknown[] = req.body.roles;
    const nextRoles = Array.from(
      new Set(
        rawNextRoles.filter((r): r is UserRole => typeof r === 'string' && validRoles.includes(r as UserRole))
      )
    );
    if (nextRoles.length === 0) {
      res.status(400).json({ error: 'At least one role is required.' });
      return;
    }
    const otherSuperAdmins = db.users.filter((u) => u.id !== target.id && u.roles.includes('super_admin'));
    if (target.roles.includes('super_admin') && !nextRoles.includes('super_admin') && otherSuperAdmins.length === 0) {
      res.status(400).json({ error: 'Cannot remove the last remaining Super Admin.' });
      return;
    }
    target.roles = nextRoles;
    addAuditLog(req.user!, 'user.roles_updated', 'user', target.id, `${target.name} roles set to [${nextRoles.join(', ')}].`);
  }
  saveDb();
  res.json({ user: toPublicUser(target) });
}));

api.patch('/admin/authors/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const author = db.authors.find((a) => a.id === req.params.id);
  if (!author) {
    res.status(404).json({ error: 'Author not found.' });
    return;
  }
  if (typeof req.body?.verified === 'boolean') {
    author.verified = req.body.verified;
    addAuditLog(req.user!, 'author.verified', 'author', author.id, `${author.name} verified=${author.verified}.`);
  }
  saveDb();
  void invalidateCatalogCache();
  res.json({ author });
});

api.patch('/admin/subscriptions/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const sub = db.subscriptions.find((s) => s.id === req.params.id);
  if (!sub) {
    res.status(404).json({ error: 'Subscription not found.' });
    return;
  }
  const valid = ['trial', 'active', 'past_due', 'expired', 'cancelled', 'suspended'];
  if (typeof req.body?.status === 'string' && valid.includes(req.body.status)) {
    sub.status = req.body.status as typeof sub.status;
  }
  if (typeof req.body?.extendDays === 'number' && req.body.extendDays > 0) {
    const base = new Date(sub.currentPeriodEnd).getTime();
    const next = Math.max(Date.now(), base) + Math.round(req.body.extendDays) * 86_400_000;
    sub.currentPeriodEnd = new Date(next).toISOString();
    if (sub.status === 'trial') sub.trialEndsAt = sub.currentPeriodEnd;
  }
  addAuditLog(req.user!, 'subscription.updated', 'subscription', sub.id, `Subscription ${sub.id} set to ${sub.status}.`);
  saveDb();
  res.json({ subscription: sub });
});

api.delete('/admin/reviews/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const idx = db.reviews.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  const [removed] = db.reviews.splice(idx, 1);
  if (removed.targetType !== 'author') recomputePublicationStats(removed.targetId);
  addAuditLog(req.user!, 'review.removed', 'review', removed.id, `Removed review on "${removed.targetTitle}".`);
  saveDb();
  void invalidateCatalogCache();
  res.json({ deleted: true });
});

api.get('/admin/system', requireAdmin, (_req, res) => {
  const db = getDb();
  res.json({
    storeMode: isPostgresStoreMode() ? 'postgres' : 'json',
    integrations: {
      storagePathConfigured: Boolean(process.env.AQILI_STORAGE_DIR?.trim()),
      appUrlConfigured: Boolean(process.env.APP_URL?.trim()),
      postgresConfigured: isPostgresConfigured(),
      databaseConfigured: isDatabaseConfigured(),
      redisConfigured: isRedisConfigured(),
      paystackConfigured:
        isConfiguredEnvValue(process.env.PAYSTACK_SECRET_KEY) &&
        isConfiguredEnvValue(process.env.PAYSTACK_PUBLIC_KEY),
      paystackWebhookSignatureConfigured: isConfiguredEnvValue(process.env.PAYSTACK_SECRET_KEY),
      smtpConfigured:
        isConfiguredEnvValue(process.env.SMTP_HOST) &&
        isConfiguredEnvValue(process.env.SMTP_USER) &&
        isConfiguredEnvValue(process.env.SMTP_PASS),
      sessionSecretCustom: isConfiguredEnvValue(process.env.SESSION_SECRET),
    },
    counts: {
      users: db.users.length,
      admins: db.users.filter((u) => isAdminRole(u.roles)).length,
      authors: db.authors.length,
      publications: db.publications.length,
      purchases: db.purchases.length,
      subscriptions: db.subscriptions.length,
      newsletterSubscribers: db.newsletter.length,
      auditLogs: db.auditLogs.length,
    },
    migrations: [
      { file: 'database/migrations/0001_initial_schema.sql', description: 'Normalized PostgreSQL tables, indexes, constraints & triggers' },
      { file: 'database/migrations/0002_supabase_rls_and_admin_bootstrap.sql', description: 'Supabase RLS policies, auth.users sync trigger & promote_super_admin()' },
      { file: 'database/migrations/0003_seed_data.sql', description: 'Writer packages and global platform settings' },
      { file: 'database/migrations/0004_awards_portraits_and_paystack_payouts.sql', description: 'Writer awards, voting, portraits, publishing and payouts' },
      { file: 'database/migrations/0005_paid_voting_and_categories.sql', description: 'Paid voting, Paystack receipts, prize funds and categories' },
      { file: 'database/migrations/0006_usd_vote_pricing.sql', description: 'USD vote pricing columns' },
      { file: 'database/migrations/0007_trust_monetization_and_ads.sql', description: 'Trust, monetization verification and ads' },
      { file: 'database/migrations/0008_reader_premium_ads_revenue.sql', description: 'Reader premium and advertising revenue' },
      { file: 'database/migrations/0009_enable_rls_for_monetization_and_ads.sql', description: 'RLS for monetization and advertising tables' },
      { file: 'database/migrations/0010_harden_profile_and_publication_rls.sql', description: 'Protect roles, publication moderation and metrics from owner updates' },
      { file: 'database/migrations/0011_harden_monetization_rls.sql', description: 'Restrict monetization dossier and ad mutations to owner/admin' },
      { file: 'database/migrations/0012_fix_backend_role_guards_and_profile_status.sql', description: 'Permit trusted backend DB writes in guard triggers, allow revoked profile status, add subscription payment_reference' },
      { file: 'database/migrations/0013_update_ad_packages_21_monthly.sql', description: 'Add profile preferences & billing contact JSONB columns and seed $21/month + creative ad packages' },
      { file: 'database/migrations/0014_partner_applications.sql', description: 'Add multi-step partner verification workflow table and owner_user_id on ad_campaigns' },
      { file: 'database/migrations/0015_profile_avatar_url.sql', description: 'Persist uploaded profile pictures for all user roles on public.profiles' },
    ],
    migrationCommand: 'npm run db:migrate',
  });
});

api.patch('/admin/publications/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const pub = db.publications.find((p) => p.id === req.params.id);
  if (!pub) {
    res.status(404).json({ error: 'Publication not found.' });
    return;
  }

  // Apply payment confirmation & pricing updates first so publish gate checks latest state
  if (typeof req.body?.isFree === 'boolean') {
    pub.isFree = req.body.isFree;
    if (pub.isFree) {
      pub.priceUsdCents = 0;
      pub.priceKesCents = 0;
    }
  }
  if (!pub.isFree && typeof req.body?.priceUsd === 'number') {
    pub.priceUsdCents = Math.max(50, Math.round(req.body.priceUsd * 100));
    pub.priceKesCents = Math.round(pub.priceUsdCents * db.settings.kesPerUsd);
    addAuditLog(req.user!, 'publication.repriced', 'publication', pub.id, `Set ${pub.title} price to $${(pub.priceUsdCents / 100).toFixed(2)}.`);
  }
  if (typeof req.body?.paymentConfirmed === 'boolean') {
    pub.paymentConfirmed = req.body.paymentConfirmed;
    if (req.body.paymentConfirmed) {
      pub.paymentConfirmedAt = new Date().toISOString();
      if (typeof req.body?.paymentReference === 'string' && req.body.paymentReference.trim()) {
        pub.paymentReference = req.body.paymentReference.trim().slice(0, 80);
      } else if (!pub.paymentReference) {
        pub.paymentReference = `PSK-CONF-${Date.now().toString().slice(-6)}`;
      }
      addAuditLog(
        req.user!,
        'publication.payment_confirmed',
        'publication',
        pub.id,
        `Confirmed payment (${pub.paymentReference}) for ${pub.title}.`
      );
    } else {
      pub.paymentConfirmedAt = undefined;
    }
  } else if (typeof req.body?.paymentReference === 'string' && req.body.paymentReference.trim()) {
    pub.paymentReference = req.body.paymentReference.trim().slice(0, 80);
  }

  if (typeof req.body?.status === 'string') {
    const nextStatus = req.body.status as PublishingStatus;
    if (nextStatus === 'published' && !pub.isFree && pub.priceUsdCents > 0 && !pub.paymentConfirmed) {
      res.status(400).json({
        error:
          'Confirm payment first before publishing a paid ebook or audiobook.',
      });
      return;
    }
    pub.status = nextStatus;
    pub.reviewedBy = req.user!.name;
    pub.reviewedAt = new Date().toISOString();
    pub.moderationNote =
      typeof req.body?.moderationNote === 'string'
        ? req.body.moderationNote.trim().slice(0, 400)
        : pub.moderationNote;
    addAuditLog(
      req.user!,
      `publication.${pub.status}`,
      'publication',
      pub.id,
      `Updated ${pub.title} to ${pub.status}${pub.paymentConfirmed ? ` (payment verified: ${pub.paymentReference || 'yes'})` : ''}.`
    );
    const authorUser = db.users.find((u) => u.authorId === pub.authorId);
    if (authorUser) {
      pushNotification(
        authorUser.id,
        `Publication ${pub.status.replace('_', ' ')}`,
        `${pub.title} status updated by moderation${pub.moderationNote ? `: ${pub.moderationNote}` : '.'}`,
        'moderation',
        '/writer/books'
      );
    }
    for (const rep of db.reports) {
      if (rep.targetId === pub.id && rep.status === 'open') {
        rep.status = 'resolved';
        rep.resolutionNote = `Publication set to ${pub.status}.`;
      }
    }
  }
  if (typeof req.body?.humanAuthenticityStatus === 'string') {
    const allowed = ['pending_review', 'verified_human', 'flagged_ai', 'rejected_ai'];
    if (allowed.includes(req.body.humanAuthenticityStatus)) {
      pub.humanAuthenticityStatus = req.body.humanAuthenticityStatus as Publication['humanAuthenticityStatus'];
      if (pub.humanAuthenticityStatus === 'rejected_ai') {
        pub.status = 'unpublished';
        pub.moderationNote =
          typeof req.body?.copyrightNote === 'string' && req.body.copyrightNote.trim()
            ? req.body.copyrightNote.trim().slice(0, 400)
            : 'Removed under AQILI Human-Only Authenticity Policy (suspected AI-generated content).';
        pub.copyrightNote = pub.moderationNote;
      }
      addAuditLog(
        req.user!,
        `publication.authenticity_${pub.humanAuthenticityStatus}`,
        'publication',
        pub.id,
        `${pub.title} authenticity set to ${pub.humanAuthenticityStatus}.`
      );
    }
  }
  if (typeof req.body?.copyrightStatus === 'string') {
    const allowed = ['clear', 'under_review', 'struck'];
    if (allowed.includes(req.body.copyrightStatus)) {
      pub.copyrightStatus = req.body.copyrightStatus as Publication['copyrightStatus'];
      if (typeof req.body?.copyrightNote === 'string') {
        pub.copyrightNote = req.body.copyrightNote.trim().slice(0, 400) || undefined;
      }
      if (pub.copyrightStatus === 'struck') {
        pub.status = 'unpublished';
        pub.moderationNote = pub.copyrightNote || 'Unpublished due to copyright concern.';
      }
      addAuditLog(
        req.user!,
        `publication.copyright_${pub.copyrightStatus}`,
        'publication',
        pub.id,
        `${pub.title} copyright set to ${pub.copyrightStatus}${pub.copyrightNote ? `: ${pub.copyrightNote}` : ''}.`
      );
    }
  }
  if (typeof req.body?.featuredRank === 'number' || req.body?.featuredRank === null) {
    if (req.body.featuredRank === null || req.body.featuredRank === 0) {
      pub.featuredRank = undefined;
    } else if (Number.isInteger(req.body.featuredRank) && req.body.featuredRank >= 1 && req.body.featuredRank <= 4) {
      pub.featuredRank = req.body.featuredRank;
    } else {
      res.status(400).json({ error: 'Featured slot must be between 1 and 4.' });
      return;
    }
    addAuditLog(req.user!, 'publication.featured', 'publication', pub.id, `Updated showcase slot for ${pub.title}.`);
  }
  pub.updatedAt = new Date().toISOString();
  recomputeAuthorStats(pub.authorId);
  saveDb();
  void invalidateCatalogCache();
  res.json({ publication: pub });
});

// ---------- ADMIN: WRITER MONETIZATION VERIFICATIONS ----------
api.get('/admin/monetization', requireAdmin, (_req, res) => {
  res.json({ applications: getDb().monetizationApplications });
});

api.patch('/admin/monetization/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const appRecord = db.monetizationApplications.find((m) => m.id === req.params.id);
  if (!appRecord) {
    res.status(404).json({ error: 'Monetization application not found.' });
    return;
  }
  if (typeof req.body?.identityVerified === 'boolean') appRecord.identityVerified = req.body.identityVerified;
  if (typeof req.body?.taxVerified === 'boolean') appRecord.taxVerified = req.body.taxVerified;
  if (typeof req.body?.payoutVerified === 'boolean') appRecord.payoutVerified = req.body.payoutVerified;
  if (typeof req.body?.originalWorkVerified === 'boolean') appRecord.originalWorkVerified = req.body.originalWorkVerified;

  const passedCount = [
    appRecord.identityVerified,
    appRecord.taxVerified,
    appRecord.payoutVerified,
    appRecord.originalWorkVerified,
  ].filter(Boolean).length;
  appRecord.complianceScore = passedCount * 25;

  if (typeof req.body?.reviewNote === 'string') {
    appRecord.reviewNote = req.body.reviewNote.trim().slice(0, 400);
  }
  if (typeof req.body?.status === 'string') {
    const allowed: MonetizationApplication['status'][] = ['pending_review', 'needs_info', 'verified', 'rejected'];
    if (allowed.includes(req.body.status as MonetizationApplication['status'])) {
      if (req.body.status === 'verified' && passedCount < 4) {
        res.status(400).json({
          error: 'Complete all 4 verification checks (Identity, Tax, Payout, Human-Work) before approving monetization.',
        });
        return;
      }
      appRecord.status = req.body.status as MonetizationApplication['status'];
    }
  }
  appRecord.reviewedBy = req.user!.name;
  appRecord.reviewedAt = new Date().toISOString();
  appRecord.updatedAt = appRecord.reviewedAt;

  if (appRecord.status === 'verified' && appRecord.authorId) {
    const author = db.authors.find((a) => a.id === appRecord.authorId);
    if (author) author.verified = true;
  }

  pushNotification(
    appRecord.writerId,
    `Monetization ${appRecord.status.replace('_', ' ')}`,
    `Compliance score ${appRecord.complianceScore}%${appRecord.reviewNote ? ` · ${appRecord.reviewNote}` : ''}`,
    'system',
    '/writer/monetization'
  );
  addAuditLog(
    req.user!,
    `monetization.${appRecord.status}`,
    'monetization',
    appRecord.id,
    `${appRecord.writerName} monetization -> ${appRecord.status} (${appRecord.complianceScore}%).`
  );
  saveDb();
  void invalidateCatalogCache();
  res.json({ application: appRecord, applications: db.monetizationApplications });
});

// ---------- ADMIN: ADVERTISING PRICING & CAMPAIGNS ----------
api.get('/admin/ads', requireAdmin, (_req, res) => {
  const db = getDb();
  res.json({ plans: db.adPlans, campaigns: db.adCampaigns });
});

api.patch('/admin/ads/plans/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const plan = db.adPlans.find((p) => p.id === req.params.id);
  if (!plan) {
    res.status(404).json({ error: 'Ad plan not found.' });
    return;
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim()) {
    plan.name = req.body.name.trim().slice(0, 80);
  }
  if (typeof req.body?.description === 'string') {
    plan.description = req.body.description.trim().slice(0, 260);
  }
  if (typeof req.body?.durationDays === 'number' && Number.isFinite(req.body.durationDays)) {
    plan.durationDays = Math.max(1, Math.min(365, Math.round(req.body.durationDays)));
  }
  if (typeof req.body?.priceUsdCents === 'number' && Number.isFinite(req.body.priceUsdCents)) {
    plan.priceUsdCents = Math.max(0, Math.round(req.body.priceUsdCents));
  } else if (typeof req.body?.priceUsd === 'number' && Number.isFinite(req.body.priceUsd)) {
    plan.priceUsdCents = Math.max(0, Math.round(req.body.priceUsd * 100));
  }
  if (typeof req.body?.priceKesCents === 'number' && Number.isFinite(req.body.priceKesCents)) {
    plan.priceKesCents = Math.max(0, Math.round(req.body.priceKesCents));
  } else if (typeof req.body?.priceKes === 'number' && Number.isFinite(req.body.priceKes)) {
    plan.priceKesCents = Math.max(0, Math.round(req.body.priceKes * 100));
  }
  if (typeof req.body?.active === 'boolean') {
    plan.active = req.body.active;
  }
  plan.updatedAt = new Date().toISOString();
  addAuditLog(
    req.user!,
    'ads.plan_updated',
    'ad_plan',
    plan.id,
    `Updated "${plan.name}" ($${(plan.priceUsdCents / 100).toFixed(2)} / KES ${Math.round(plan.priceKesCents / 100)}).`
  );
  saveDb();
  res.json({ plan, plans: db.adPlans });
});

api.patch('/admin/ads/campaigns/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const campaign = db.adCampaigns.find((c) => c.id === req.params.id);
  if (!campaign) {
    res.status(404).json({ error: 'Ad campaign not found.' });
    return;
  }
  const allowed: AdCampaign['status'][] = ['pending_review', 'active', 'paused', 'rejected', 'completed'];
  if (typeof req.body?.status === 'string' && allowed.includes(req.body.status as AdCampaign['status'])) {
    campaign.status = req.body.status as AdCampaign['status'];
    if (campaign.status === 'active' && !campaign.startsAt) {
      const plan = db.adPlans.find((p) => p.id === campaign.planId);
      const durationDays = plan?.durationDays || 14;
      campaign.startsAt = new Date().toISOString();
      campaign.endsAt = new Date(Date.now() + durationDays * 86_400_000).toISOString();
    }
  }
  if (typeof req.body?.reviewNote === 'string') {
    campaign.reviewNote = req.body.reviewNote.trim().slice(0, 300);
  }
  campaign.updatedAt = new Date().toISOString();
  addAuditLog(
    req.user!,
    `ads.campaign_${campaign.status}`,
    'ad_campaign',
    campaign.id,
    `${campaign.companyName} campaign "${campaign.headline}" -> ${campaign.status}.`
  );
  saveDb();
  res.json({ campaign, campaigns: db.adCampaigns });
});

api.patch('/admin/payouts/:id', requireAdmin, asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const payout = db.payouts.find((p) => p.id === req.params.id);
  if (!payout) {
    res.status(404).json({ error: 'Payout not found.' });
    return;
  }
  let paystackMode: 'live' | 'recorded' = 'recorded';
  if (['approved', 'paid', 'rejected'].includes(req.body?.status)) {
    const nextStatus = req.body.status as 'approved' | 'paid' | 'rejected';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : payout.note;
    const rawChannel = typeof req.body?.paystackChannel === 'string' ? req.body.paystackChannel : '';
    const channel: 'mpesa' | 'airtel_money' | 'buy_goods' | 'bank' | 'mobile_money' =
      VALID_PAYOUT_CHANNELS.has(rawChannel)
        ? (rawChannel as 'mpesa' | 'airtel_money' | 'buy_goods' | 'bank' | 'mobile_money')
        : payout.paystackChannel ||
          (payout.destination.toLowerCase().includes('airtel')
            ? 'airtel_money'
            : payout.destination.toLowerCase().includes('buy goods') || payout.destination.toLowerCase().includes('till')
              ? 'buy_goods'
              : payout.destination.toLowerCase().includes('m-pesa')
                ? 'mpesa'
                : 'bank');
    const recipientCode =
      typeof req.body?.paystackRecipientCode === 'string' && req.body.paystackRecipientCode.trim()
        ? req.body.paystackRecipientCode.trim().slice(0, 80)
        : payout.paystackRecipientCode;
    const suppliedRef =
      typeof req.body?.paystackReference === 'string' && req.body.paystackReference.trim()
        ? req.body.paystackReference.trim().slice(0, 80)
        : undefined;

    if (nextStatus === 'paid') {
      const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
      let transferRef = suppliedRef || payout.paystackReference || `PSK-TRF-${Date.now().toString().slice(-8)}`;
      let transferCode = payout.paystackTransferCode || `TRF_aqili_${crypto.randomBytes(3).toString('hex')}`;

      if (secretKey && recipientCode) {
        try {
          const amountSubunit = payout.currency === 'KES' ? payout.amountKesCents : payout.amountUsdCents;
          const transferRes = await fetch('https://api.paystack.co/transfer', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${secretKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              source: 'balance',
              amount: amountSubunit,
              currency: payout.currency,
              recipient: recipientCode,
              reference: transferRef,
              reason: `AQILI writer payout for ${payout.writerName}`,
            }),
          });
          const transferData = (await transferRes.json().catch(() => ({}))) as {
            status?: boolean;
            message?: string;
            data?: { reference?: string; transfer_code?: string };
          };
          if (!transferRes.ok || !transferData?.status) {
            res.status(502).json({
              error: transferData?.message || 'Paystack transfer initiation failed.',
            });
            return;
          }
          transferRef = transferData.data?.reference || transferRef;
          transferCode = transferData.data?.transfer_code || transferCode;
          paystackMode = 'live';
        } catch (err) {
          console.error('[paystack] Transfer error:', err);
          res.status(502).json({ error: 'Unable to reach Paystack Transfer API right now.' });
          return;
        }
      }

      payout.paystackReference = transferRef;
      payout.paystackTransferCode = transferCode;
      payout.paystackRecipientCode = recipientCode;
      payout.paystackChannel = channel;
      payout.paystackPaidAt = new Date().toISOString();
    } else if (suppliedRef) {
      payout.paystackReference = suppliedRef;
    }

    payout.status = nextStatus;
    payout.note = note;
    payout.processedBy = req.user!.name;
    payout.processedAt = new Date().toISOString();

    addAuditLog(
      req.user!,
      `payout.${payout.status}`,
      'payout',
      payout.id,
      `${payout.writerName} payout marked ${payout.status}${payout.paystackReference ? ` via Paystack (${payout.paystackReference}, ${paystackMode})` : ''}.`
    );
    const writerUser = db.users.find((u) => u.authorId === payout.writerId);
    if (writerUser) {
      pushNotification(
        writerUser.id,
        `Payout ${payout.status}`,
        `Your payout request for $${(payout.amountUsdCents / 100).toFixed(2)} is now ${payout.status}${payout.paystackReference ? ` (Ref: ${payout.paystackReference})` : ''}.`,
        'payout',
        '/writer/earnings'
      );
    }
  }
  saveDb();
  res.json({ payout, paystackMode });
}));

api.patch('/admin/packages/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const pkg = db.packages.find((p) => p.id === req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Package not found.' });
    return;
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim()) pkg.name = req.body.name.trim().slice(0, 60);
  if (typeof req.body?.audience === 'string' && req.body.audience.trim()) pkg.audience = req.body.audience.trim().slice(0, 140);
  if (req.body?.billingInterval === 'month' || req.body?.billingInterval === 'year') {
    pkg.billingInterval = req.body.billingInterval;
  }
  if (typeof req.body?.priceUsd === 'number') {
    pkg.priceUsdCents = Math.max(0, Math.round(req.body.priceUsd * 100));
    if (typeof req.body?.priceKes !== 'number') {
      pkg.priceKesCents = Math.round(pkg.priceUsdCents * db.settings.kesPerUsd);
    }
  }
  if (typeof req.body?.priceKes === 'number') {
    pkg.priceKesCents = Math.max(0, Math.round(req.body.priceKes * 100));
  }
  if (typeof req.body?.trialDays === 'number') pkg.trialDays = Math.max(0, Math.round(req.body.trialDays));
  if (typeof req.body?.maxPublications === 'number') pkg.maxPublications = Math.max(1, Math.round(req.body.maxPublications));
  if (typeof req.body?.maxAudiobooks === 'number') pkg.maxAudiobooks = Math.max(0, Math.round(req.body.maxAudiobooks));
  if (typeof req.body?.storageGb === 'number') pkg.storageGb = Math.max(1, Math.round(req.body.storageGb));
  if (typeof req.body?.canRunOffers === 'boolean') pkg.canRunOffers = req.body.canRunOffers;
  if (typeof req.body?.advancedAnalytics === 'boolean') pkg.advancedAnalytics = req.body.advancedAnalytics;
  if (typeof req.body?.featuredEligible === 'boolean') pkg.featuredEligible = req.body.featuredEligible;
  addAuditLog(
    req.user!,
    'package.updated',
    'package',
    pkg.id,
    `Updated ${pkg.name}: $${(pkg.priceUsdCents / 100).toFixed(2)}/${pkg.billingInterval}, ${pkg.maxPublications} pubs, ${pkg.trialDays}d trial.`
  );
  saveDb();
  void invalidateCatalogCache();
  res.json({ package: pkg });
});

api.patch('/admin/reports/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const rep = db.reports.find((r) => r.id === req.params.id);
  if (!rep) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  if (['resolved', 'dismissed', 'open'].includes(req.body?.status)) {
    rep.status = req.body.status;
    rep.resolutionNote = String(req.body?.resolutionNote || '').trim();
    addAuditLog(req.user!, `report.${rep.status}`, 'report', rep.id, `${rep.targetTitle} report marked ${rep.status}.`);
  }
  saveDb();
  res.json({ report: rep });
});

api.patch('/admin/tickets/:id', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  const ticket = db.tickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  if (typeof req.body?.reply === 'string' && req.body.reply.trim()) {
    ticket.reply = req.body.reply.trim().slice(0, 1000);
    ticket.status = 'answered';
  }
  if (req.body?.status === 'closed' || req.body?.status === 'open' || req.body?.status === 'answered') {
    ticket.status = req.body.status;
  }
  addAuditLog(req.user!, 'ticket.updated', 'ticket', ticket.id, `Ticket "${ticket.subject}" marked ${ticket.status}.`);
  saveDb();
  res.json({ ticket });
});

api.patch('/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const db = getDb();
  if (typeof req.body?.platformName === 'string' && req.body.platformName.trim()) {
    db.settings.platformName = req.body.platformName.trim().slice(0, 40);
  }
  if (typeof req.body?.commissionRatePct === 'number') {
    db.settings.commissionRatePct = Math.min(60, Math.max(0, Number(req.body.commissionRatePct)));
  }
  if (typeof req.body?.kesPerUsd === 'number') {
    db.settings.kesPerUsd = Math.max(50, Number(req.body.kesPerUsd));
  }
  if (typeof req.body?.defaultTrialDays === 'number') {
    db.settings.defaultTrialDays = Math.max(0, Math.round(req.body.defaultTrialDays));
  }
  if (typeof req.body?.allowPublicUploads === 'boolean') {
    db.settings.allowPublicUploads = req.body.allowPublicUploads;
  }
  if (typeof req.body?.offersEnabled === 'boolean') {
    db.settings.offersEnabled = req.body.offersEnabled;
  }
  if (typeof req.body?.adsEnabled === 'boolean') {
    db.settings.adsEnabled = req.body.adsEnabled;
  }
  if (typeof req.body?.minSubscribersForAds === 'number') {
    db.settings.minSubscribersForAds = Math.max(0, Math.round(req.body.minSubscribersForAds));
  }
  if (typeof req.body?.readerPremiumUsdCents === 'number') {
    db.settings.readerPremiumUsdCents = Math.max(0, Math.round(req.body.readerPremiumUsdCents));
  }
  if (typeof req.body?.readerPremiumKesCents === 'number') {
    db.settings.readerPremiumKesCents = Math.max(0, Math.round(req.body.readerPremiumKesCents));
  }
  if (typeof req.body?.readerPremiumTrialDays === 'number') {
    db.settings.readerPremiumTrialDays = Math.max(0, Math.round(req.body.readerPremiumTrialDays));
  }
  if (typeof req.body?.homepageHeroTitle === 'string' && req.body.homepageHeroTitle.trim()) {
    db.settings.homepageHeroTitle = req.body.homepageHeroTitle.trim().slice(0, 80);
  }
  if (typeof req.body?.homepageHeroSubtitle === 'string' && req.body.homepageHeroSubtitle.trim()) {
    db.settings.homepageHeroSubtitle = req.body.homepageHeroSubtitle.trim().slice(0, 100);
  }
  addAuditLog(
    req.user!,
    'settings.updated',
    'settings',
    'global',
    `Commission ${db.settings.commissionRatePct}% · Exchange ${db.settings.kesPerUsd} KES/USD · Trial ${db.settings.defaultTrialDays}d.`
  );
  saveDb();
  void invalidateCatalogCache();
  res.json({ settings: db.settings });
});

// ---------- PAYSTACK INITIALIZE & WEBHOOK ----------
api.post('/payments/paystack/initialize', rateLimit('paystack-init', 20, 60), requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const purpose = String(req.body?.purpose || 'publication_purchase');
  const pubId = String(req.body?.publicationId || '');
  const currency: CurrencyCode = req.body?.currency === 'KES' ? 'KES' : 'USD';
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    res.status(503).json({ error: 'Payment provider is not configured.' });
    return;
  }

  if (purpose === 'reader_premium') {
    const reference = `PSTK-PREMIUM-${Date.now()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const amount =
      currency === 'KES'
        ? db.settings.readerPremiumKesCents ?? 103071
        : db.settings.readerPremiumUsdCents ?? 799;
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      res.status(503).json({ error: 'Reader Premium pricing is not configured.' });
      return;
    }
    try {
      const checkout = await initializePaystackTransaction({
        email: user.email,
        amount,
        currency,
        reference,
        metadata: {
          userId: user.id,
          purpose,
          expectedAmount: amount,
          currency,
        },
      });
      res.json({ mode: 'live', ...checkout });
    } catch (error) {
      console.error('[paystack] Reader Premium initialization failed:', error);
      res.status(502).json({ error: 'Unable to initialize Reader Premium checkout.' });
    }
    return;
  }

  if (purpose === 'writer_subscription') {
    if (!user.authorId) {
      res.status(403).json({ error: 'Writer role required.' });
      return;
    }
    const packageCode = req.body?.packageCode;
    const pkg = db.packages.find((item) => item.code === packageCode);
    if (!pkg) {
      res.status(404).json({ error: 'Package not found.' });
      return;
    }
    const currentSubscription = db.subscriptions.find((item) => item.writerId === user.authorId);
    if (
      currentSubscription?.packageId === pkg.id &&
      currentSubscription.status === 'active' &&
      new Date(currentSubscription.currentPeriodEnd).getTime() > Date.now()
    ) {
      res.status(409).json({ error: 'This writer plan is already active.' });
      return;
    }
    const amount = currency === 'KES' ? pkg.priceKesCents : pkg.priceUsdCents;
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      res.status(400).json({ error: 'This package cannot be purchased at the selected currency.' });
      return;
    }
    const reference = `PSTK-WRITER-${Date.now()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    try {
      const checkout = await initializePaystackTransaction({
        email: user.email,
        amount,
        currency,
        reference,
        metadata: {
          userId: user.id,
          authorId: user.authorId,
          packageCode: pkg.code,
          purpose,
          expectedAmount: amount,
          currency,
        },
      });
      res.json({ mode: 'live', ...checkout });
    } catch (error) {
      console.error('[paystack] Writer subscription initialization failed:', error);
      res.status(502).json({ error: 'Unable to initialize writer subscription checkout.' });
    }
    return;
  }

  if (purpose !== 'publication_purchase') {
    res.status(400).json({ error: 'Unsupported payment purpose.' });
    return;
  }

  const pub = db.publications.find((p) => p.id === pubId && p.status === 'published');
  if (!pub) {
    res.status(404).json({ error: 'Publication not found.' });
    return;
  }
  if (db.entitlements.some((entitlement) => entitlement.userId === user.id && entitlement.publicationId === pub.id)) {
    res.status(409).json({ error: 'This publication is already in your library.' });
    return;
  }
  const price = computeEffectivePrice(pub, db.offers, currency, db.settings.kesPerUsd);
  if (price.finalCents <= 0) {
    res.status(400).json({ error: 'Free publications must be added through the free acquisition endpoint.' });
    return;
  }

  const allowedMethods = ['paystack_mpesa', 'paystack_card', 'paystack_bank'] as const;
  const paymentMethod =
    typeof req.body?.paymentMethod === 'string' &&
    allowedMethods.some((method) => method === req.body.paymentMethod)
      ? req.body.paymentMethod as (typeof allowedMethods)[number]
      : currency === 'KES'
        ? 'paystack_mpesa'
        : 'paystack_card';
  const channels =
    paymentMethod === 'paystack_mpesa'
      ? ['mobile_money']
      : paymentMethod === 'paystack_bank'
        ? ['bank']
        : ['card'];
  const reference = `PSTK-BOOK-${Date.now()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

  try {
    const checkout = await initializePaystackTransaction({
      email: user.email,
      amount: price.finalCents,
      currency,
      reference,
      channels,
      metadata: {
        userId: user.id,
        publicationId: pub.id,
        offerId: price.offerId || null,
        idempotencyKey: typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : null,
        paymentMethod,
        purpose,
        expectedAmount: price.finalCents,
        currency,
      },
    });
    res.json({ mode: 'live', ...checkout });
  } catch (error) {
    console.error('[paystack] Publication purchase initialization failed:', error);
    res.status(502).json({ error: 'Unable to initialize publication checkout.' });
  }
}));

api.get('/payments/paystack/return', rateLimit('paystack-return', 30, 60), asyncHandler(async (req, res) => {
  const reference = typeof req.query.reference === 'string' ? req.query.reference.trim() : '';
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    res.status(503).json({ error: 'Payment provider is not configured.' });
    return;
  }
  if (!reference || reference.length > 120) {
    res.status(400).json({ error: 'A valid payment reference is required.' });
    return;
  }

  try {
    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
        signal: AbortSignal.timeout(15000),
      }
    );
    const payload: unknown = await response.json();
    const data = isRecord(payload) && isRecord(payload.data) ? payload.data : undefined;
    const charge = parsePaystackCharge(data);
    if (!response.ok || !isRecord(payload) || payload.status !== true || !charge || charge.reference !== reference) {
      res.status(402).json({ error: 'The payment has not been verified as successful.' });
      return;
    }

    const processed = processVerifiedPaystackCharge(charge);
    if (!processed) {
      res.status(400).json({ error: 'The verified payment does not match a valid AQILI checkout.' });
      return;
    }
    const appUrl = process.env.APP_URL?.trim();
    let redirectTarget = processed.returnPath;
    if (appUrl) {
      try {
        const base = new URL(appUrl);
        if (['http:', 'https:'].includes(base.protocol) && (process.env.NODE_ENV !== 'production' || base.protocol === 'https:')) {
          redirectTarget = new URL(processed.returnPath, base).toString();
        }
      } catch {
        redirectTarget = processed.returnPath;
      }
    }
    res.redirect(303, redirectTarget);
  } catch (error) {
    console.error('[paystack] Transaction verification failed:', error);
    res.status(502).json({ error: 'Unable to verify the Paystack transaction.' });
  }
}));

api.post('/payments/webhooks/paystack', (req, res) => {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  const signature = String(req.headers['x-paystack-signature'] || '').trim();
  const rawBody = Buffer.isBuffer(req.body) ? req.body : undefined;
  if (!secretKey) {
    res.status(503).json({ error: 'Payment provider is not configured.' });
    return;
  }
  if (!rawBody || !/^[a-f0-9]{128}$/i.test(signature)) {
    res.status(400).json({ error: 'Invalid Paystack webhook payload.' });
    return;
  }

  const computedSignature = crypto.createHmac('sha512', secretKey).update(rawBody).digest();
  const suppliedSignature = Buffer.from(signature, 'hex');
  if (!crypto.timingSafeEqual(suppliedSignature, computedSignature)) {
    res.status(401).json({ error: 'Invalid Paystack signature.' });
    return;
  }

  let eventBody: unknown;
  try {
    eventBody = JSON.parse(rawBody.toString('utf8'));
  } catch {
    res.status(400).json({ error: 'Invalid Paystack webhook JSON.' });
    return;
  }
  if (!isRecord(eventBody)) {
    res.status(400).json({ error: 'Invalid Paystack webhook payload.' });
    return;
  }
  if (eventBody.event !== 'charge.success') {
    res.json({ received: true, ignored: true });
    return;
  }

  const charge = isRecord(eventBody.data) ? parsePaystackCharge(eventBody.data) : undefined;
  if (!charge) {
    res.status(400).json({ error: 'Paystack did not report a successful charge.' });
    return;
  }
  const processed = processVerifiedPaystackCharge(charge);
  if (!processed) {
    res.status(400).json({ error: 'The payment does not match a valid AQILI checkout.' });
    return;
  }
  res.json({ received: true, duplicate: processed.duplicate });
});

app.use('/api/v1', api);

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  console.error(`[api] Unhandled error on ${req.method} ${req.originalUrl}:`, err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'An unexpected server error occurred. Please check server logs.' });
});

export { app };
export default app;

function start() {
  const isProd = process.env.NODE_ENV === 'production';
  if (TOKEN_SECRET_ERROR) {
    throw new Error(TOKEN_SECRET_ERROR);
  }
  if (isProd && !isPostgresStoreMode() && !process.env.AQILI_STORAGE_DIR?.trim()) {
    throw new Error('DATABASE_URL must be configured in production (or AQILI_STORAGE_DIR with AQILI_STORE_DRIVER=json for isolated tests).');
  }
  const port = Number(process.env.PORT || 3001);
  app.listen(port, '0.0.0.0', () => {
    console.log(`AQILI API listening on http://localhost:${port} (store=${isPostgresStoreMode() ? 'postgres' : 'json'})`);
  });
}

const isDirectEntrypoint = (() => {
  if (!process.argv[1]) return false;
  try {
    return fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
  } catch {
    return false;
  }
})();

if (isDirectEntrypoint && !process.env.VERCEL) {
  try {
    start();
  } catch (error) {
    console.error('[api] Failed to start:', error);
    process.exitCode = 1;
  }
}
