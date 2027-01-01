import crypto from 'node:crypto';
import postgres, { type Sql } from 'postgres';
import {
  DEFAULT_VOTE_PRICE_KES_CENTS,
  DEFAULT_VOTE_PRICE_USD_CENTS,
  type AdCampaign,
  type AdPricingPlan,
  type AuditLog,
  type AuthorProfile,
  type AwardVote,
  type BillingContact,
  type Bookmark,
  type Chapter,
  type CurrencyCode,
  type Entitlement,
  type ModerationReport,
  type MonetizationApplication,
  type NotificationItem,
  type NotificationPrefs,
  type Offer,
  type PackagePlan,
  type PartnerApplication,
  type PayoutRequest,
  type PlatformSettings,
  type Publication,
  type PublicationFormat,
  type PublishingStatus,
  type PurchaseRecord,
  type ReadingNote,
  type Review,
  type SubscriptionRecord,
  type SupportTicket,
  type UserRole,
  type WriterAward,
} from '../../../packages/shared/types.ts';
import type { AqiliDatabase, StoredUser } from './store.ts';
import { buildPostgresClientOptions, isValidPostgresUrl, normalizePostgresUrl } from '../database/pg-options.ts';

let sqlClient: Sql | null = null;
let lastSnapshot: Map<string, Map<string, string>> | null = null;
let lastLoadedAt = 0;
let hasProfileExtendedCols: boolean | null = null;
let hasProfileAvatarCol: boolean | null = null;

async function checkProfileExtendedCols(sql: Sql): Promise<boolean> {
  if (hasProfileExtendedCols === true) return true;
  try {
    const rows = await sql`
      select column_name
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'profiles'
        and column_name in ('notification_prefs', 'billing_contact')
    `;
    const names = new Set(rows.map((r) => String(r.column_name)));
    hasProfileExtendedCols = names.has('notification_prefs') && names.has('billing_contact');
    return hasProfileExtendedCols;
  } catch {
    return false;
  }
}

async function checkProfileAvatarCol(sql: Sql): Promise<boolean> {
  if (hasProfileAvatarCol === true) return true;
  try {
    const rows = await sql`
      select column_name
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'profiles'
        and column_name = 'avatar_url'
    `;
    hasProfileAvatarCol = rows.length > 0;
    return hasProfileAvatarCol;
  } catch {
    return false;
  }
}

let hasPartnerTable: boolean | null = null;

async function checkPartnerTable(sql: Sql): Promise<boolean> {
  if (hasPartnerTable === true) return true;
  try {
    const rows = await sql`
      select table_name
      from information_schema.tables
      where table_schema = 'public'
        and table_name = 'partner_applications'
    `;
    hasPartnerTable = rows.length > 0;
    return hasPartnerTable;
  } catch {
    return false;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ensureUuid(value: string): string {
  if (UUID_RE.test(value)) return value.toLowerCase();
  const hex = crypto.createHash('sha256').update(`aqili:${value}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function getSql(): Sql {
  if (sqlClient) return sqlClient;
  const rawUrl = process.env.DATABASE_URL;
  if (!isValidPostgresUrl(rawUrl)) {
    throw new Error('DATABASE_URL must be configured with a valid PostgreSQL connection string.');
  }
  const url = normalizePostgresUrl(rawUrl!);
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  sqlClient = postgres(
    url,
    buildPostgresClientOptions(url, {
      max: isServerless ? 4 : 10,
      idleTimeout: 20,
      connectTimeout: 10,
    })
  );
  return sqlClient;
}

export async function closePgSql(): Promise<void> {
  if (!sqlClient) return;
  const current = sqlClient;
  sqlClient = null;
  await current.end({ timeout: 5 });
}

export function getLastPgLoadedAt(): number {
  return lastLoadedAt;
}

function iso(v: unknown): string {
  if (!v) return new Date().toISOString();
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

function optIso(v: unknown): string | undefined {
  if (!v) return undefined;
  return v instanceof Date ? v.toISOString() : String(v);
}

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function strArr<T extends string = string>(v: unknown): T[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x) as T);
}

const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'AQILI',
  commissionRatePct: 15,
  kesPerUsd: 129,
  votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
  votePriceUsdCents: DEFAULT_VOTE_PRICE_USD_CENTS,
  defaultTrialDays: 14,
  allowPublicUploads: true,
  offersEnabled: true,
  adsEnabled: true,
  minSubscribersForAds: 1000,
  readerPremiumUsdCents: 799,
  readerPremiumKesCents: 103071,
  readerPremiumTrialDays: 7,
  homepageHeroTitle: 'Illuminate Your Mind.',
  homepageHeroSubtitle: 'Read It. Hear It. Live It.',
};

type Snapshot = Map<string, Map<string, string>>;

function buildSnapshot(db: AqiliDatabase): Snapshot {
  const snap: Snapshot = new Map();
  const put = <T>(table: string, items: T[], keyFn: (item: T) => string) => {
    const m = new Map<string, string>();
    for (const item of items) {
      m.set(keyFn(item), JSON.stringify(item));
    }
    snap.set(table, m);
  };

  put('users', db.users, (r) => r.id);
  put('authors', db.authors, (r) => r.id);
  put('packages', db.packages, (r) => r.id);
  put('publications', db.publications, (r) => r.id);
  put('offers', db.offers, (r) => r.id);
  put('subscriptions', db.subscriptions, (r) => r.id);
  put('readerPremiumSubscriptions', db.readerPremiumSubscriptions, (r) => r.id);
  put('entitlements', db.entitlements, (r) => r.id);
  put('purchases', db.purchases, (r) => r.id);
  put('payouts', db.payouts, (r) => r.id);
  put('wishlists', db.wishlists, (r) => `${r.userId}:${r.publicationId}`);
  put('follows', db.follows, (r) => `${r.userId}:${r.authorId}`);
  put('bookmarks', db.bookmarks, (r) => r.id);
  put('notes', db.notes, (r) => r.id);
  put('reviews', db.reviews, (r) => r.id);
  put('awards', db.awards, (r) => r.id);
  put('awardVotes', db.awardVotes, (r) => r.id);
  put('adPlans', db.adPlans, (r) => r.id);
  put('adCampaigns', db.adCampaigns, (r) => r.id);
  put('monetizationApplications', db.monetizationApplications, (r) => r.id);
  put('partnerApplications', db.partnerApplications, (r) => r.id);
  put('reports', db.reports, (r) => r.id);
  put('tickets', db.tickets, (r) => r.id);
  put('notifications', db.notifications, (r) => r.id);
  put('auditLogs', db.auditLogs, (r) => r.id);
  put('newsletter', db.newsletter, (r) => r.email.toLowerCase());
  put('settings', [db.settings], () => 'global');

  return snap;
}

function diffTable<T>(
  snap: Snapshot,
  table: string,
  items: T[],
  keyFn: (item: T) => string
): { upserts: T[]; deletes: string[] } {
  const prev = snap.get(table) || new Map<string, string>();
  const upserts: T[] = [];
  const nextKeys = new Set<string>();
  for (const item of items) {
    const k = keyFn(item);
    nextKeys.add(k);
    const encoded = JSON.stringify(item);
    if (prev.get(k) !== encoded) {
      upserts.push(item);
    }
  }
  const deletes: string[] = [];
  for (const k of prev.keys()) {
    if (!nextKeys.has(k)) deletes.push(k);
  }
  return { upserts, deletes };
}

export async function loadDbFromPostgres(): Promise<AqiliDatabase> {
  const sql = getSql();
  await Promise.all([checkProfileExtendedCols(sql), checkProfileAvatarCol(sql)]);
  // Run table reads in small batches so serverless/Supabase poolers never saturate.
  const [profileRows, authorRows, packageRows, pubRows] = await Promise.all([
    sql`select * from public.profiles order by created_at desc`,
    sql`select * from public.author_profiles order by created_at desc`,
    sql`select * from public.packages order by price_usd_cents asc`,
    sql`select * from public.publications order by created_at desc`,
  ]);
  const [chapterRows, offerRows, subRows, readerPremRows] = await Promise.all([
    sql`select * from public.chapters order by sort_order asc`,
    sql`select * from public.offers order by starts_at desc`,
    sql`select * from public.subscriptions order by current_period_end desc`,
    sql`select * from public.reader_premium_subscriptions order by created_at desc`,
  ]);
  const [entRows, purchaseRows, payoutRows, wishlistRows] = await Promise.all([
    sql`select * from public.entitlements order by last_activity_at desc`,
    sql`select * from public.purchases order by created_at desc`,
    sql`select * from public.payout_requests order by requested_at desc`,
    sql`select * from public.wishlists order by created_at desc`,
  ]);
  const [followRows, bookmarkRows, noteRows, reviewRows] = await Promise.all([
    sql`select * from public.author_follows order by created_at desc`,
    sql`select * from public.bookmarks order by created_at desc`,
    sql`select * from public.reading_notes order by created_at desc`,
    sql`select * from public.reviews order by created_at desc`,
  ]);
  const [awardRows, awardVoteRows, adPlanRows, adCampaignRows] = await Promise.all([
    sql`select * from public.writer_awards order by created_at desc`,
    sql`select * from public.award_votes order by created_at desc`,
    sql`select * from public.ad_pricing_plans order by price_usd_cents asc`,
    sql`select * from public.ad_campaigns order by created_at desc`,
  ]);
  const [monetRows, reportRows, ticketRows, notifRows] = await Promise.all([
    sql`select * from public.monetization_applications order by submitted_at desc`,
    sql`select * from public.moderation_reports order by created_at desc`,
    sql`select * from public.support_tickets order by created_at desc`,
    sql`select * from public.notifications order by created_at desc`,
  ]);
  const [auditRows, newsletterRows, settingsRows] = await Promise.all([
    sql`select * from public.audit_logs order by created_at desc`,
    sql`select * from public.newsletter_subscribers order by subscribed_at desc`,
    sql`select * from public.platform_settings where id = 'global' limit 1`,
  ]);
  const partnerTableReady = await checkPartnerTable(sql);
  const partnerRows = partnerTableReady
    ? await sql`select * from public.partner_applications order by submitted_at desc`
    : [];

  const authorByUserId = new Map<string, string>();
  const authors: AuthorProfile[] = authorRows.map((r) => {
    const id = String(r.id);
    const userId = String(r.user_id);
    authorByUserId.set(userId, id);
    return {
      id,
      userId,
      slug: String(r.slug),
      name: String(r.name),
      headline: String(r.headline),
      bio: String(r.bio),
      location: String(r.location),
      initials: String(r.initials),
      avatarBg: String(r.avatar_bg),
      portraitUrl: r.portrait_url ? String(r.portrait_url) : undefined,
      ratingAvg: num(r.rating_avg),
      ratingCount: num(r.rating_count),
      followersCount: num(r.followers_count),
      publicationsCount: num(r.publications_count),
      verified: Boolean(r.verified),
      website: r.website ? String(r.website) : undefined,
    };
  });
  const authorById = new Map(authors.map((a) => [a.id, a]));

  const users: StoredUser[] = profileRows.map((r) => {
    const id = String(r.id);
    return {
      id,
      email: String(r.email).toLowerCase(),
      name: String(r.name),
      initials: String(r.initials),
      passwordHash: String(r.password_hash),
      roles: strArr<UserRole>(r.roles),
      status: (r.status === 'suspended' || r.status === 'revoked' ? r.status : 'active'),
      revokedReason: r.revoked_reason ? String(r.revoked_reason) : undefined,
      revokedAt: optIso(r.revoked_at),
      revokedBy: r.revoked_by ? String(r.revoked_by) : undefined,
      preferredCurrency: r.preferred_currency === 'KES' ? 'KES' : 'USD',
      preferredLanguage: String(r.preferred_language || 'English'),
      bio: r.bio ? String(r.bio) : undefined,
      avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
      notificationPrefs: r.notification_prefs && typeof r.notification_prefs === 'object'
        ? (r.notification_prefs as NotificationPrefs)
        : undefined,
      billingContact: r.billing_contact && typeof r.billing_contact === 'object'
        ? (r.billing_contact as BillingContact)
        : undefined,
      authorId: authorByUserId.get(id),
      createdAt: iso(r.created_at),
    };
  });
  const userById = new Map(users.map((u) => [u.id, u]));

  const chaptersByPub = new Map<string, Chapter[]>();
  for (const r of chapterRows) {
    const pubId = String(r.publication_id);
    const list = chaptersByPub.get(pubId) || [];
    list.push({
      id: String(r.id),
      title: String(r.title),
      order: num(r.sort_order, 1),
      durationSec: num(r.duration_sec),
      wordCount: num(r.word_count),
      content: String(r.content),
      isPreview: Boolean(r.is_preview),
    });
    chaptersByPub.set(pubId, list);
  }

  const publications: Publication[] = pubRows.map((r) => {
    const id = String(r.id);
    const authorId = String(r.author_id);
    const author = authorById.get(authorId);
    const themeRaw = (r.cover_theme && typeof r.cover_theme === 'object' ? r.cover_theme : {}) as Record<string, unknown>;
    return {
      id,
      slug: String(r.slug),
      title: String(r.title),
      subtitle: String(r.subtitle),
      description: String(r.description),
      authorId,
      authorName: author?.name || 'AQILI Author',
      authorSlug: author?.slug || '',
      narratorName: r.narrator_name ? String(r.narrator_name) : undefined,
      category: String(r.category),
      categorySlug: String(r.category_slug),
      language: String(r.language || 'English'),
      format: (r.format as PublicationFormat) || 'ebook',
      ebookFormats: strArr<'PDF' | 'EPUB'>(r.ebook_formats),
      audioFormats: strArr<'MP3' | 'M4A'>(r.audio_formats),
      isbn: r.isbn ? String(r.isbn) : undefined,
      edition: String(r.edition || 'First Digital Edition'),
      publishedAt: optIso(r.published_at) || iso(r.created_at),
      pages: r.pages !== null && r.pages !== undefined ? num(r.pages) : undefined,
      totalDurationSec: num(r.total_duration_sec),
      coverUrl: r.cover_storage_key ? String(r.cover_storage_key) : undefined,
      coverTheme: {
        bg: String(themeRaw.bg || '#1C1C20'),
        fg: String(themeRaw.fg || '#FFFFFF'),
        accent: String(themeRaw.accent || '#C65D3B'),
        style: (themeRaw.style === 'minimal' || themeRaw.style === 'arch' || themeRaw.style === 'serif' ? themeRaw.style : 'editorial'),
      },
      priceUsdCents: num(r.price_usd_cents),
      priceKesCents: num(r.price_kes_cents),
      isFree: Boolean(r.is_free),
      status: (r.status as PublishingStatus) || 'draft',
      featuredRank: r.featured_rank !== null && r.featured_rank !== undefined ? num(r.featured_rank) : undefined,
      isTrending: Boolean(r.is_trending),
      moderationNote: r.moderation_note ? String(r.moderation_note) : undefined,
      paymentConfirmed: Boolean(r.payment_confirmed),
      paymentReference: r.payment_reference ? String(r.payment_reference) : undefined,
      paymentConfirmedAt: optIso(r.payment_confirmed_at),
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
      reviewedAt: optIso(r.reviewed_at),
      ratingAvg: num(r.rating_avg),
      ratingCount: num(r.rating_count),
      viewsCount: num(r.views_count),
      uniqueVisitors: num(r.unique_visitors),
      acquisitionsCount: num(r.acquisitions_count),
      purchasesCount: num(r.purchases_count),
      listeningHours: num(r.listening_hours),
      chapters: (chaptersByPub.get(id) || []).sort((a, b) => a.order - b.order),
      humanAuthoredAttestation: Boolean(r.human_authored_attestation),
      humanAuthoredAttestedAt: optIso(r.human_authored_attested_at),
      humanAuthenticityStatus: (r.human_authenticity_status || 'pending_review') as Publication['humanAuthenticityStatus'],
      copyrightStatus: (r.copyright_status || 'clear') as Publication['copyrightStatus'],
      copyrightNote: r.copyright_note ? String(r.copyright_note) : undefined,
      createdAt: iso(r.created_at),
      updatedAt: iso(r.updated_at),
    };
  });
  const pubById = new Map(publications.map((p) => [p.id, p]));

  const packages: PackagePlan[] = packageRows.map((r) => ({
    id: String(r.id),
    code: r.code === 'premium' ? 'premium' : 'basic',
    name: String(r.name),
    audience: String(r.audience),
    priceUsdCents: num(r.price_usd_cents),
    priceKesCents: num(r.price_kes_cents),
    billingInterval: r.billing_interval === 'year' ? 'year' : 'month',
    trialDays: num(r.trial_days, 14),
    maxPublications: num(r.max_publications, 5),
    maxAudiobooks: num(r.max_audiobooks, 2),
    storageGb: num(r.storage_gb, 5),
    canRunOffers: Boolean(r.can_run_offers),
    advancedAnalytics: Boolean(r.advanced_analytics),
    featuredEligible: Boolean(r.featured_eligible),
    features: strArr(r.features),
  }));
  const pkgById = new Map(packages.map((p) => [p.id, p]));

  const offers: Offer[] = offerRows.map((r) => {
    const pubId = String(r.publication_id);
    return {
      id: String(r.id),
      writerId: String(r.writer_id),
      publicationId: pubId,
      publicationTitle: pubById.get(pubId)?.title || 'Publication',
      title: String(r.title),
      discountType: r.discount_type === 'fixed_usd_cents' ? 'fixed_usd_cents' : 'percent',
      discountValue: num(r.discount_value),
      startsAt: iso(r.starts_at),
      endsAt: iso(r.ends_at),
      status: (r.status === 'paused' || r.status === 'ended' ? r.status : 'active'),
      redemptionsCount: num(r.redemptions_count),
      revenueUsdCents: num(r.revenue_usd_cents),
    };
  });

  const subscriptions: SubscriptionRecord[] = subRows.map((r) => {
    const pkgId = String(r.package_id);
    const pkg = pkgById.get(pkgId);
    return {
      id: String(r.id),
      writerId: String(r.writer_id),
      packageId: pkgId,
      packageCode: pkg?.code || 'basic',
      packageName: pkg?.name || 'Writer Basic',
      status: (r.status as SubscriptionRecord['status']) || 'trial',
      trialStartedAt: optIso(r.trial_started_at),
      trialEndsAt: optIso(r.trial_ends_at),
      currentPeriodEnd: iso(r.current_period_end),
      amountUsdCents: num(r.amount_usd_cents),
      currency: r.currency === 'KES' ? 'KES' : 'USD',
    };
  });

  const readerPremiumSubscriptions = readerPremRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    status: (r.status as AqiliDatabase['readerPremiumSubscriptions'][number]['status']) || 'trial',
    amountUsdCents: num(r.amount_usd_cents),
    amountKesCents: num(r.amount_kes_cents),
    currency: (r.currency === 'KES' ? 'KES' : 'USD') as CurrencyCode,
    trialEndsAt: optIso(r.trial_ends_at),
    currentPeriodEnd: iso(r.current_period_end),
    provider: 'paystack' as const,
    providerReference: r.provider_reference ? String(r.provider_reference) : undefined,
    cancelledAt: optIso(r.cancelled_at),
    createdAt: iso(r.created_at),
  }));

  const entitlements: Entitlement[] = entRows.map((r) => {
    const pubId = String(r.publication_id);
    return {
      id: String(r.id),
      userId: String(r.user_id),
      publicationId: pubId,
      acquiredVia: (r.acquired_via as Entitlement['acquiredVia']) || 'free',
      formats: pubById.get(pubId)?.format || 'ebook',
      readingProgress: num(r.reading_progress),
      lastChapterIndex: num(r.last_chapter_index),
      listeningProgressSec: num(r.listening_progress_sec),
      completedReading: Boolean(r.completed_reading),
      completedListening: Boolean(r.completed_listening),
      acquiredAt: iso(r.acquired_at),
      lastActivityAt: iso(r.last_activity_at),
    };
  });

  const purchases: PurchaseRecord[] = purchaseRows.map((r) => {
    const userId = String(r.user_id);
    const pubId = String(r.publication_id);
    return {
      id: String(r.id),
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
      reference: String(r.reference),
      userId,
      userName: userById.get(userId)?.name || 'Reader',
      publicationId: pubId,
      publicationTitle: pubById.get(pubId)?.title || 'Publication',
      authorId: String(r.author_id),
      currency: r.currency === 'KES' ? 'KES' : 'USD',
      paymentMethod: r.payment_method as PurchaseRecord['paymentMethod'],
      grossAmountCents: num(r.gross_amount_cents),
      discountAmountCents: num(r.discount_amount_cents),
      netPaidCents: num(r.net_paid_cents),
      commissionRatePct: num(r.commission_rate_pct),
      commissionAmountCents: num(r.commission_amount_cents),
      writerEarningsCents: num(r.writer_earnings_cents),
      offerId: r.offer_id ? String(r.offer_id) : undefined,
      status: r.status === 'refunded' ? 'refunded' : 'completed',
      createdAt: iso(r.created_at),
    };
  });

  const payouts: PayoutRequest[] = payoutRows.map((r) => {
    const writerId = String(r.writer_id);
    return {
      id: String(r.id),
      writerId,
      writerName: authorById.get(writerId)?.name || 'Writer',
      amountUsdCents: num(r.amount_usd_cents),
      amountKesCents: num(r.amount_kes_cents),
      currency: r.currency === 'KES' ? 'KES' : 'USD',
      destination: String(r.destination),
      status: (r.status as PayoutRequest['status']) || 'pending',
      note: r.note ? String(r.note) : undefined,
      paystackReference: r.paystack_reference ? String(r.paystack_reference) : undefined,
      paystackTransferCode: r.paystack_transfer_code ? String(r.paystack_transfer_code) : undefined,
      paystackRecipientCode: r.paystack_recipient_code ? String(r.paystack_recipient_code) : undefined,
      paystackChannel: r.paystack_channel as PayoutRequest['paystackChannel'],
      paystackPaidAt: optIso(r.paystack_paid_at),
      processedBy: r.processed_by ? String(r.processed_by) : undefined,
      requestedAt: iso(r.requested_at),
      processedAt: optIso(r.processed_at),
    };
  });

  const wishlists = wishlistRows.map((r) => ({
    userId: String(r.user_id),
    publicationId: String(r.publication_id),
    createdAt: iso(r.created_at),
  }));

  const follows = followRows.map((r) => ({
    userId: String(r.user_id),
    authorId: String(r.author_id),
    createdAt: iso(r.created_at),
  }));

  const bookmarks: Bookmark[] = bookmarkRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    publicationId: String(r.publication_id),
    chapterIndex: num(r.chapter_index),
    positionLabel: String(r.position_label),
    type: r.type === 'audio' ? 'audio' : 'ebook',
    audioSec: r.audio_sec !== null && r.audio_sec !== undefined ? num(r.audio_sec) : undefined,
    createdAt: iso(r.created_at),
  }));

  const notes: ReadingNote[] = noteRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    publicationId: String(r.publication_id),
    chapterIndex: num(r.chapter_index),
    excerpt: String(r.excerpt),
    note: String(r.note),
    color: (r.color === 'amber' || r.color === 'slate' ? r.color : 'peach'),
    createdAt: iso(r.created_at),
  }));

  const reviews: Review[] = reviewRows.map((r) => {
    const userId = String(r.user_id);
    const targetId = String(r.target_id);
    const targetType = (r.target_type === 'author' || r.target_type === 'audiobook' ? r.target_type : 'book') as Review['targetType'];
    const u = userById.get(userId);
    return {
      id: String(r.id),
      targetType,
      targetId,
      targetTitle: targetType === 'author'
        ? (authorById.get(targetId)?.name || 'Author')
        : (pubById.get(targetId)?.title || 'Publication'),
      userId,
      userName: u?.name || 'Reader',
      userInitials: u?.initials || 'RD',
      rating: num(r.rating, 5),
      title: String(r.title),
      body: String(r.body),
      verifiedPurchase: Boolean(r.verified_purchase),
      authorReply: r.author_reply ? String(r.author_reply) : undefined,
      authorReplyAt: optIso(r.author_reply_at),
      createdAt: iso(r.created_at),
    };
  });

  const awards: WriterAward[] = awardRows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    category: String(r.category),
    season: String(r.season),
    description: String(r.description),
    prizeGiftNote: r.prize_gift_note ? String(r.prize_gift_note) : undefined,
    votePriceKesCents: num(r.vote_price_kes_cents, DEFAULT_VOTE_PRICE_KES_CENTS),
    votePriceUsdCents: num(r.vote_price_usd_cents, DEFAULT_VOTE_PRICE_USD_CENTS),
    nomineeAuthorIds: strArr(r.nominee_author_ids),
    status: r.status === 'closed' ? 'closed' : 'open',
    winnerAuthorId: r.winner_author_id ? String(r.winner_author_id) : undefined,
    closesAt: optIso(r.closes_at),
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  }));

  const awardVotes: AwardVote[] = awardVoteRows.map((r) => ({
    id: String(r.id),
    awardId: String(r.award_id),
    userId: String(r.user_id),
    voterName: r.voter_name ? String(r.voter_name) : undefined,
    authorId: String(r.author_id),
    votesCount: num(r.votes_count, 1),
    currency: r.currency === 'KES' ? 'KES' : 'USD',
    unitPriceKesCents: num(r.unit_price_kes_cents, DEFAULT_VOTE_PRICE_KES_CENTS),
    amountKesCents: num(r.amount_kes_cents),
    unitPriceUsdCents: num(r.unit_price_usd_cents, DEFAULT_VOTE_PRICE_USD_CENTS),
    amountUsdCents: num(r.amount_usd_cents),
    paymentMethod: r.payment_method as AwardVote['paymentMethod'],
    paymentReference: r.payment_reference ? String(r.payment_reference) : undefined,
    paymentStatus: r.payment_status as AwardVote['paymentStatus'],
    createdAt: iso(r.created_at),
  }));

  const adPlans: AdPricingPlan[] = adPlanRows.map((r) => ({
    id: String(r.id),
    code: r.code as AdPricingPlan['code'],
    name: String(r.name),
    placement: String(r.placement),
    description: String(r.description),
    durationDays: num(r.duration_days, 14),
    priceUsdCents: num(r.price_usd_cents),
    priceKesCents: num(r.price_kes_cents),
    active: Boolean(r.active),
    updatedAt: iso(r.updated_at),
  }));
  const adPlanById = new Map(adPlans.map((p) => [p.id, p]));

  const adCampaigns: AdCampaign[] = adCampaignRows.map((r) => {
    const planId = String(r.plan_id);
    return {
      id: String(r.id),
      advertiserName: String(r.advertiser_name),
      advertiserEmail: String(r.advertiser_email),
      companyName: String(r.company_name),
      targetUrl: String(r.target_url),
      headline: String(r.headline),
      summary: String(r.summary),
      placement: String(r.placement),
      planId,
      planName: adPlanById.get(planId)?.name || String(r.placement),
      currency: r.currency === 'KES' ? 'KES' : 'USD',
      amountUsdCents: num(r.amount_usd_cents),
      amountKesCents: num(r.amount_kes_cents),
      paymentMethod: r.payment_method as AdCampaign['paymentMethod'],
      paymentReference: String(r.payment_reference),
      status: r.status as AdCampaign['status'],
      impressions: num(r.impressions),
      clicks: num(r.clicks),
      startsAt: optIso(r.starts_at),
      endsAt: optIso(r.ends_at),
      reviewNote: r.review_note ? String(r.review_note) : undefined,
      createdAt: iso(r.created_at),
      updatedAt: iso(r.updated_at),
    };
  });

  const monetizationApplications: MonetizationApplication[] = monetRows.map((r) => {
    const writerId = String(r.writer_id);
    const writer = userById.get(writerId);
    return {
      id: String(r.id),
      writerId,
      writerName: writer?.name || String(r.legal_full_name),
      writerEmail: writer?.email || '',
      authorId: r.author_id ? String(r.author_id) : undefined,
      status: r.status as MonetizationApplication['status'],
      legalFullName: String(r.legal_full_name),
      country: String(r.country),
      governmentIdType: r.government_id_type as MonetizationApplication['governmentIdType'],
      governmentIdLast4: String(r.government_id_last4),
      taxIdLast4: String(r.tax_id_last4),
      residencyAddress: String(r.residency_address),
      payoutChannel: r.payout_channel === 'bank' ? 'bank' : 'mpesa',
      payoutAccountMasked: String(r.payout_account_masked),
      portfolioUrl: r.portfolio_url ? String(r.portfolio_url) : undefined,
      humanAuthoredDeclaration: Boolean(r.human_authored_declaration),
      copyrightOwnershipDeclaration: Boolean(r.copyright_ownership_declaration),
      identityVerified: Boolean(r.identity_verified),
      taxVerified: Boolean(r.tax_verified),
      payoutVerified: Boolean(r.payout_verified),
      originalWorkVerified: Boolean(r.original_work_verified),
      complianceScore: num(r.compliance_score),
      reviewNote: r.review_note ? String(r.review_note) : undefined,
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
      reviewedAt: optIso(r.reviewed_at),
      submittedAt: iso(r.submitted_at),
      updatedAt: iso(r.updated_at),
    };
  });

  const partnerApplications: PartnerApplication[] = partnerRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    applicantName: String(r.applicant_name),
    applicantEmail: String(r.applicant_email),
    organizationName: String(r.organization_name),
    partnershipType: r.partnership_type as PartnerApplication['partnershipType'],
    websiteUrl: String(r.website_url),
    country: String(r.country),
    regionsServed: String(r.regions_served || ''),
    registrationIdLast4: String(r.registration_id_last4 || ''),
    taxIdLast4: String(r.tax_id_last4 || ''),
    audienceSize: String(r.audience_size || ''),
    proposalSummary: String(r.proposal_summary || ''),
    authenticityDeclaration: Boolean(r.authenticity_declaration),
    termsDeclaration: Boolean(r.terms_declaration),
    status: r.status as PartnerApplication['status'],
    reviewNote: r.review_note ? String(r.review_note) : undefined,
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
    reviewedAt: optIso(r.reviewed_at),
    submittedAt: iso(r.submitted_at),
    updatedAt: iso(r.updated_at),
  }));

  const reports: ModerationReport[] = reportRows.map((r) => ({
    id: String(r.id),
    type: r.type as ModerationReport['type'],
    targetId: String(r.target_id),
    targetTitle: String(r.target_title),
    reporterName: String(r.reporter_name),
    reason: String(r.reason),
    status: r.status as ModerationReport['status'],
    resolutionNote: r.resolution_note ? String(r.resolution_note) : undefined,
    createdAt: iso(r.created_at),
  }));

  const tickets: SupportTicket[] = ticketRows.map((r) => ({
    id: String(r.id),
    userName: String(r.user_name),
    userEmail: String(r.user_email),
    topic: String(r.topic),
    subject: String(r.subject),
    message: String(r.message),
    status: r.status as SupportTicket['status'],
    reply: r.reply ? String(r.reply) : undefined,
    createdAt: iso(r.created_at),
  }));

  const notifications: NotificationItem[] = notifRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    body: String(r.body),
    category: r.category as NotificationItem['category'],
    targetPath: r.target_path ? String(r.target_path) : undefined,
    read: Boolean(r.read),
    createdAt: iso(r.created_at),
  }));

  const auditLogs: AuditLog[] = auditRows.map((r) => ({
    id: String(r.id),
    actorId: r.actor_id ? String(r.actor_id) : '',
    actorName: String(r.actor_name),
    actorRole: String(r.actor_role),
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: String(r.entity_id),
    detail: String(r.detail),
    createdAt: iso(r.created_at),
  }));

  const newsletter = newsletterRows.map((r) => ({
    email: String(r.email).toLowerCase(),
    subscribedAt: iso(r.subscribed_at),
  }));

  const s = settingsRows[0];
  const settings: PlatformSettings = s
    ? {
        platformName: String(s.platform_name || 'AQILI'),
        commissionRatePct: num(s.commission_rate_pct, 15),
        kesPerUsd: num(s.kes_per_usd, 129),
        votePriceKesCents: num(s.vote_price_kes_cents, DEFAULT_VOTE_PRICE_KES_CENTS),
        votePriceUsdCents: num(s.vote_price_usd_cents, DEFAULT_VOTE_PRICE_USD_CENTS),
        defaultTrialDays: num(s.default_trial_days, 14),
        allowPublicUploads: Boolean(s.allow_public_uploads),
        offersEnabled: Boolean(s.offers_enabled),
        adsEnabled: Boolean(s.ads_enabled),
        minSubscribersForAds: num(s.min_subscribers_for_ads, 1000),
        readerPremiumUsdCents: num(s.reader_premium_usd_cents, 799),
        readerPremiumKesCents: num(s.reader_premium_kes_cents, 103071),
        readerPremiumTrialDays: num(s.reader_premium_trial_days, 7),
        homepageHeroTitle: String(s.homepage_hero_title || 'Illuminate Your Mind.'),
        homepageHeroSubtitle: String(s.homepage_hero_subtitle || 'Read It. Hear It. Live It.'),
      }
    : { ...DEFAULT_SETTINGS };

  const db: AqiliDatabase = {
    users,
    authors,
    publications,
    offers,
    reviews,
    packages,
    subscriptions,
    readerPremiumSubscriptions,
    entitlements,
    wishlists,
    follows,
    bookmarks,
    notes,
    purchases,
    payouts,
    reports,
    tickets,
    notifications,
    auditLogs,
    newsletter,
    awards,
    awardVotes,
    adPlans,
    adCampaigns,
    monetizationApplications,
    partnerApplications,
    settings,
  };

  lastSnapshot = buildSnapshot(db);
  lastLoadedAt = Date.now();
  return db;
}

export async function syncDbToPostgres(db: AqiliDatabase): Promise<void> {
  const sql = getSql();
  const snap = lastSnapshot || new Map<string, Map<string, string>>();

  const userDiff = diffTable(snap, 'users', db.users, (r) => r.id);
  const authorDiff = diffTable(snap, 'authors', db.authors, (r) => r.id);
  const pkgDiff = diffTable(snap, 'packages', db.packages, (r) => r.id);
  const pubDiff = diffTable(snap, 'publications', db.publications, (r) => r.id);
  const offerDiff = diffTable(snap, 'offers', db.offers, (r) => r.id);
  const subDiff = diffTable(snap, 'subscriptions', db.subscriptions, (r) => r.id);
  const readerPremDiff = diffTable(snap, 'readerPremiumSubscriptions', db.readerPremiumSubscriptions, (r) => r.id);
  const entDiff = diffTable(snap, 'entitlements', db.entitlements, (r) => r.id);
  const purchaseDiff = diffTable(snap, 'purchases', db.purchases, (r) => r.id);
  const payoutDiff = diffTable(snap, 'payouts', db.payouts, (r) => r.id);
  const wishlistDiff = diffTable(snap, 'wishlists', db.wishlists, (r) => `${r.userId}:${r.publicationId}`);
  const followDiff = diffTable(snap, 'follows', db.follows, (r) => `${r.userId}:${r.authorId}`);
  const bookmarkDiff = diffTable(snap, 'bookmarks', db.bookmarks, (r) => r.id);
  const noteDiff = diffTable(snap, 'notes', db.notes, (r) => r.id);
  const reviewDiff = diffTable(snap, 'reviews', db.reviews, (r) => r.id);
  const awardDiff = diffTable(snap, 'awards', db.awards, (r) => r.id);
  const awardVoteDiff = diffTable(snap, 'awardVotes', db.awardVotes, (r) => r.id);
  const adPlanDiff = diffTable(snap, 'adPlans', db.adPlans, (r) => r.id);
  const adCampaignDiff = diffTable(snap, 'adCampaigns', db.adCampaigns, (r) => r.id);
  const monetDiff = diffTable(snap, 'monetizationApplications', db.monetizationApplications, (r) => r.id);
  const partnerDiff = diffTable(snap, 'partnerApplications', db.partnerApplications, (r) => r.id);
  const reportDiff = diffTable(snap, 'reports', db.reports, (r) => r.id);
  const ticketDiff = diffTable(snap, 'tickets', db.tickets, (r) => r.id);
  const notifDiff = diffTable(snap, 'notifications', db.notifications, (r) => r.id);
  const auditDiff = diffTable(snap, 'auditLogs', db.auditLogs, (r) => r.id);
  const newsDiff = diffTable(snap, 'newsletter', db.newsletter, (r) => r.email.toLowerCase());
  const settingsDiff = diffTable(snap, 'settings', [db.settings], () => 'global');

  const totalOps =
    userDiff.upserts.length + userDiff.deletes.length +
    authorDiff.upserts.length + authorDiff.deletes.length +
    pkgDiff.upserts.length + pkgDiff.deletes.length +
    pubDiff.upserts.length + pubDiff.deletes.length +
    offerDiff.upserts.length + offerDiff.deletes.length +
    subDiff.upserts.length + subDiff.deletes.length +
    readerPremDiff.upserts.length + readerPremDiff.deletes.length +
    entDiff.upserts.length + entDiff.deletes.length +
    purchaseDiff.upserts.length + purchaseDiff.deletes.length +
    payoutDiff.upserts.length + payoutDiff.deletes.length +
    wishlistDiff.upserts.length + wishlistDiff.deletes.length +
    followDiff.upserts.length + followDiff.deletes.length +
    bookmarkDiff.upserts.length + bookmarkDiff.deletes.length +
    noteDiff.upserts.length + noteDiff.deletes.length +
    reviewDiff.upserts.length + reviewDiff.deletes.length +
    awardDiff.upserts.length + awardDiff.deletes.length +
    awardVoteDiff.upserts.length + awardVoteDiff.deletes.length +
    adPlanDiff.upserts.length + adPlanDiff.deletes.length +
    adCampaignDiff.upserts.length + adCampaignDiff.deletes.length +
    monetDiff.upserts.length + monetDiff.deletes.length +
    reportDiff.upserts.length + reportDiff.deletes.length +
    ticketDiff.upserts.length + ticketDiff.deletes.length +
    notifDiff.upserts.length + notifDiff.deletes.length +
    auditDiff.upserts.length + auditDiff.deletes.length +
    newsDiff.upserts.length + newsDiff.deletes.length +
    settingsDiff.upserts.length;

  if (totalOps === 0) return;

  const [writeExtendedProfileCols, writeProfileAvatarCol] = await Promise.all([
    checkProfileExtendedCols(sql),
    checkProfileAvatarCol(sql),
  ]);
  await sql.begin(async (tx) => {
    for (const u of userDiff.upserts) {
      const id = ensureUuid(u.id);
      if (writeExtendedProfileCols) {
        const notifPrefs = u.notificationPrefs ?? {
          emailUpdates: true,
          salesAlerts: true,
          releaseAlerts: true,
          marketing: false,
        };
        const billing = u.billingContact ?? {};
        await tx`
          insert into public.profiles (
            id, email, name, initials, password_hash, roles, status,
            preferred_currency, preferred_language, bio, revoked_reason,
            revoked_at, revoked_by, notification_prefs, billing_contact, created_at
          ) values (
            ${id}, ${u.email.toLowerCase()}, ${u.name}, ${u.initials}, ${u.passwordHash},
            ${tx.json(u.roles)}, ${u.status}, ${u.preferredCurrency}, ${u.preferredLanguage},
            ${u.bio ?? null}, ${u.revokedReason ?? null}, ${u.revokedAt ?? null},
            ${u.revokedBy ?? null}, ${tx.json(notifPrefs)}, ${tx.json(billing)}, ${u.createdAt}
          )
          on conflict (id) do update set
            email = excluded.email,
            name = excluded.name,
            initials = excluded.initials,
            password_hash = excluded.password_hash,
            roles = excluded.roles,
            status = excluded.status,
            preferred_currency = excluded.preferred_currency,
            preferred_language = excluded.preferred_language,
            bio = excluded.bio,
            revoked_reason = excluded.revoked_reason,
            revoked_at = excluded.revoked_at,
            revoked_by = excluded.revoked_by,
            notification_prefs = excluded.notification_prefs,
            billing_contact = excluded.billing_contact,
            updated_at = now()
        `;
      } else {
        await tx`
          insert into public.profiles (
            id, email, name, initials, password_hash, roles, status,
            preferred_currency, preferred_language, bio, revoked_reason,
            revoked_at, revoked_by, created_at
          ) values (
            ${id}, ${u.email.toLowerCase()}, ${u.name}, ${u.initials}, ${u.passwordHash},
            ${tx.json(u.roles)}, ${u.status}, ${u.preferredCurrency}, ${u.preferredLanguage},
            ${u.bio ?? null}, ${u.revokedReason ?? null}, ${u.revokedAt ?? null},
            ${u.revokedBy ?? null}, ${u.createdAt}
          )
          on conflict (id) do update set
            email = excluded.email,
            name = excluded.name,
            initials = excluded.initials,
            password_hash = excluded.password_hash,
            roles = excluded.roles,
            status = excluded.status,
            preferred_currency = excluded.preferred_currency,
            preferred_language = excluded.preferred_language,
            bio = excluded.bio,
            revoked_reason = excluded.revoked_reason,
            revoked_at = excluded.revoked_at,
            revoked_by = excluded.revoked_by,
            updated_at = now()
        `;
      }
      if (writeProfileAvatarCol) {
        await tx`
          update public.profiles
          set avatar_url = ${u.avatarUrl ?? null}
          where id = ${id}
        `;
      }
    }

    for (const a of authorDiff.upserts) {
      await tx`
        insert into public.author_profiles (
          id, user_id, slug, name, headline, bio, location, initials, avatar_bg,
          portrait_url, rating_avg, rating_count, followers_count, publications_count,
          verified, website
        ) values (
          ${ensureUuid(a.id)}, ${ensureUuid(a.userId)}, ${a.slug}, ${a.name}, ${a.headline},
          ${a.bio}, ${a.location}, ${a.initials}, ${a.avatarBg}, ${a.portraitUrl ?? null},
          ${a.ratingAvg}, ${a.ratingCount}, ${a.followersCount}, ${a.publicationsCount},
          ${a.verified}, ${a.website ?? null}
        )
        on conflict (id) do update set
          slug = excluded.slug,
          name = excluded.name,
          headline = excluded.headline,
          bio = excluded.bio,
          location = excluded.location,
          initials = excluded.initials,
          avatar_bg = excluded.avatar_bg,
          portrait_url = excluded.portrait_url,
          rating_avg = excluded.rating_avg,
          rating_count = excluded.rating_count,
          followers_count = excluded.followers_count,
          publications_count = excluded.publications_count,
          verified = excluded.verified,
          website = excluded.website
      `;
    }

    for (const p of pkgDiff.upserts) {
      await tx`
        insert into public.packages (
          id, code, name, audience, price_usd_cents, price_kes_cents, billing_interval,
          trial_days, max_publications, max_audiobooks, storage_gb, can_run_offers,
          advanced_analytics, featured_eligible, features
        ) values (
          ${ensureUuid(p.id)}, ${p.code}, ${p.name}, ${p.audience}, ${p.priceUsdCents},
          ${p.priceKesCents}, ${p.billingInterval}, ${p.trialDays}, ${p.maxPublications},
          ${p.maxAudiobooks}, ${p.storageGb}, ${p.canRunOffers}, ${p.advancedAnalytics},
          ${p.featuredEligible}, ${tx.json(p.features)}
        )
        on conflict (id) do update set
          name = excluded.name,
          audience = excluded.audience,
          price_usd_cents = excluded.price_usd_cents,
          price_kes_cents = excluded.price_kes_cents,
          billing_interval = excluded.billing_interval,
          trial_days = excluded.trial_days,
          max_publications = excluded.max_publications,
          max_audiobooks = excluded.max_audiobooks,
          storage_gb = excluded.storage_gb,
          can_run_offers = excluded.can_run_offers,
          advanced_analytics = excluded.advanced_analytics,
          featured_eligible = excluded.featured_eligible,
          features = excluded.features
      `;
    }

    for (const pub of pubDiff.upserts) {
      const pubId = ensureUuid(pub.id);
      await tx`
        insert into public.publications (
          id, slug, title, subtitle, description, author_id, narrator_name,
          category, category_slug, language, format, ebook_formats, audio_formats,
          isbn, edition, pages, total_duration_sec, cover_storage_key, cover_theme,
          price_usd_cents, price_kes_cents, is_free, status, featured_rank, is_trending,
          moderation_note, payment_confirmed, payment_reference, payment_confirmed_at,
          reviewed_by, reviewed_at, rating_avg, rating_count, views_count, unique_visitors,
          acquisitions_count, purchases_count, listening_hours, human_authored_attestation,
          human_authored_attested_at, human_authenticity_status, copyright_status,
          copyright_note, published_at, created_at
        ) values (
          ${pubId}, ${pub.slug}, ${pub.title}, ${pub.subtitle}, ${pub.description},
          ${ensureUuid(pub.authorId)}, ${pub.narratorName ?? null}, ${pub.category},
          ${pub.categorySlug}, ${pub.language}, ${pub.format}, ${tx.json(pub.ebookFormats)},
          ${tx.json(pub.audioFormats)}, ${pub.isbn ?? null}, ${pub.edition},
          ${pub.pages ?? null}, ${pub.totalDurationSec ?? 0}, ${pub.coverUrl ?? null},
          ${tx.json(pub.coverTheme)}, ${pub.priceUsdCents}, ${pub.priceKesCents},
          ${pub.isFree}, ${pub.status},
          ${pub.featuredRank && pub.featuredRank >= 1 && pub.featuredRank <= 4 ? Math.round(pub.featuredRank) : null},
          ${Boolean(pub.isTrending)},
          ${pub.moderationNote ?? null}, ${Boolean(pub.paymentConfirmed)},
          ${pub.paymentReference ?? null}, ${pub.paymentConfirmedAt ?? null},
          ${pub.reviewedBy ?? null}, ${pub.reviewedAt ?? null}, ${pub.ratingAvg},
          ${pub.ratingCount}, ${pub.viewsCount}, ${pub.uniqueVisitors},
          ${pub.acquisitionsCount}, ${pub.purchasesCount}, ${pub.listeningHours},
          ${Boolean(pub.humanAuthoredAttestation)}, ${pub.humanAuthoredAttestedAt ?? null},
          ${pub.humanAuthenticityStatus ?? 'pending_review'},
          ${pub.copyrightStatus ?? 'clear'}, ${pub.copyrightNote ?? null},
          ${pub.publishedAt || null}, ${pub.createdAt}
        )
        on conflict (id) do update set
          slug = excluded.slug,
          title = excluded.title,
          subtitle = excluded.subtitle,
          description = excluded.description,
          narrator_name = excluded.narrator_name,
          category = excluded.category,
          category_slug = excluded.category_slug,
          language = excluded.language,
          format = excluded.format,
          ebook_formats = excluded.ebook_formats,
          audio_formats = excluded.audio_formats,
          isbn = excluded.isbn,
          edition = excluded.edition,
          pages = excluded.pages,
          total_duration_sec = excluded.total_duration_sec,
          cover_storage_key = excluded.cover_storage_key,
          cover_theme = excluded.cover_theme,
          price_usd_cents = excluded.price_usd_cents,
          price_kes_cents = excluded.price_kes_cents,
          is_free = excluded.is_free,
          status = excluded.status,
          featured_rank = excluded.featured_rank,
          is_trending = excluded.is_trending,
          moderation_note = excluded.moderation_note,
          payment_confirmed = excluded.payment_confirmed,
          payment_reference = excluded.payment_reference,
          payment_confirmed_at = excluded.payment_confirmed_at,
          reviewed_by = excluded.reviewed_by,
          reviewed_at = excluded.reviewed_at,
          rating_avg = excluded.rating_avg,
          rating_count = excluded.rating_count,
          views_count = excluded.views_count,
          unique_visitors = excluded.unique_visitors,
          acquisitions_count = excluded.acquisitions_count,
          purchases_count = excluded.purchases_count,
          listening_hours = excluded.listening_hours,
          human_authored_attestation = excluded.human_authored_attestation,
          human_authored_attested_at = excluded.human_authored_attested_at,
          human_authenticity_status = excluded.human_authenticity_status,
          copyright_status = excluded.copyright_status,
          copyright_note = excluded.copyright_note,
          published_at = excluded.published_at,
          updated_at = now()
      `;

      // Replace chapters for modified publications only
      await tx`delete from public.chapters where publication_id = ${pubId}`;
      for (let i = 0; i < pub.chapters.length; i += 1) {
        const ch = pub.chapters[i];
        await tx`
          insert into public.chapters (
            id, publication_id, title, sort_order, duration_sec, word_count, content, is_preview
          ) values (
            ${ensureUuid(ch.id)}, ${pubId}, ${ch.title}, ${ch.order || i + 1},
            ${ch.durationSec || 0}, ${ch.wordCount || 0}, ${ch.content}, ${Boolean(ch.isPreview)}
          )
        `;
      }
    }

    for (const o of offerDiff.upserts) {
      await tx`
        insert into public.offers (
          id, writer_id, publication_id, title, discount_type, discount_value,
          starts_at, ends_at, status, redemptions_count, revenue_usd_cents
        ) values (
          ${ensureUuid(o.id)}, ${ensureUuid(o.writerId)}, ${ensureUuid(o.publicationId)},
          ${o.title}, ${o.discountType}, ${o.discountValue}, ${o.startsAt}, ${o.endsAt},
          ${o.status}, ${o.redemptionsCount}, ${o.revenueUsdCents}
        )
        on conflict (id) do update set
          title = excluded.title,
          discount_type = excluded.discount_type,
          discount_value = excluded.discount_value,
          starts_at = excluded.starts_at,
          ends_at = excluded.ends_at,
          status = excluded.status,
          redemptions_count = excluded.redemptions_count,
          revenue_usd_cents = excluded.revenue_usd_cents
      `;
    }

    for (const s of subDiff.upserts) {
      await tx`
        insert into public.subscriptions (
          id, writer_id, package_id, status, trial_started_at, trial_ends_at,
          current_period_end, amount_usd_cents, currency
        ) values (
          ${ensureUuid(s.id)}, ${ensureUuid(s.writerId)}, ${ensureUuid(s.packageId)},
          ${s.status}, ${s.trialStartedAt ?? null}, ${s.trialEndsAt ?? null},
          ${s.currentPeriodEnd}, ${s.amountUsdCents}, ${s.currency}
        )
        on conflict (id) do update set
          package_id = excluded.package_id,
          status = excluded.status,
          trial_started_at = excluded.trial_started_at,
          trial_ends_at = excluded.trial_ends_at,
          current_period_end = excluded.current_period_end,
          amount_usd_cents = excluded.amount_usd_cents,
          currency = excluded.currency
      `;
    }

    for (const rp of readerPremDiff.upserts) {
      await tx`
        insert into public.reader_premium_subscriptions (
          id, user_id, status, amount_usd_cents, amount_kes_cents, currency,
          trial_ends_at, current_period_end, provider, provider_reference, cancelled_at, created_at
        ) values (
          ${ensureUuid(rp.id)}, ${ensureUuid(rp.userId)}, ${rp.status},
          ${rp.amountUsdCents}, ${rp.amountKesCents}, ${rp.currency},
          ${rp.trialEndsAt ?? null}, ${rp.currentPeriodEnd}, ${rp.provider},
          ${rp.providerReference ?? null}, ${rp.cancelledAt ?? null}, ${rp.createdAt}
        )
        on conflict (id) do update set
          status = excluded.status,
          amount_usd_cents = excluded.amount_usd_cents,
          amount_kes_cents = excluded.amount_kes_cents,
          currency = excluded.currency,
          trial_ends_at = excluded.trial_ends_at,
          current_period_end = excluded.current_period_end,
          provider_reference = excluded.provider_reference,
          cancelled_at = excluded.cancelled_at
      `;
    }

    for (const e of entDiff.upserts) {
      await tx`
        insert into public.entitlements (
          id, user_id, publication_id, acquired_via, reading_progress, last_chapter_index,
          listening_progress_sec, completed_reading, completed_listening, acquired_at, last_activity_at
        ) values (
          ${ensureUuid(e.id)}, ${ensureUuid(e.userId)}, ${ensureUuid(e.publicationId)},
          ${e.acquiredVia}, ${e.readingProgress}, ${e.lastChapterIndex},
          ${e.listeningProgressSec}, ${e.completedReading}, ${e.completedListening},
          ${e.acquiredAt}, ${e.lastActivityAt}
        )
        on conflict (id) do update set
          reading_progress = excluded.reading_progress,
          last_chapter_index = excluded.last_chapter_index,
          listening_progress_sec = excluded.listening_progress_sec,
          completed_reading = excluded.completed_reading,
          completed_listening = excluded.completed_listening,
          last_activity_at = excluded.last_activity_at
      `;
    }

    for (const pur of purchaseDiff.upserts) {
      await tx`
        insert into public.purchases (
          id, idempotency_key, reference, user_id, publication_id, author_id, currency,
          payment_method, gross_amount_cents, discount_amount_cents, net_paid_cents,
          commission_rate_pct, commission_amount_cents, writer_earnings_cents, offer_id,
          status, created_at
        ) values (
          ${ensureUuid(pur.id)}, ${pur.idempotencyKey ?? null}, ${pur.reference},
          ${ensureUuid(pur.userId)}, ${ensureUuid(pur.publicationId)}, ${ensureUuid(pur.authorId)},
          ${pur.currency}, ${pur.paymentMethod}, ${pur.grossAmountCents},
          ${pur.discountAmountCents}, ${pur.netPaidCents}, ${pur.commissionRatePct},
          ${pur.commissionAmountCents}, ${pur.writerEarningsCents},
          ${pur.offerId ? ensureUuid(pur.offerId) : null}, ${pur.status}, ${pur.createdAt}
        )
        on conflict (id) do update set
          status = excluded.status
      `;
    }

    for (const py of payoutDiff.upserts) {
      await tx`
        insert into public.payout_requests (
          id, writer_id, amount_usd_cents, amount_kes_cents, currency, destination, status,
          note, paystack_reference, paystack_transfer_code, paystack_recipient_code,
          paystack_channel, paystack_paid_at, processed_by, requested_at, processed_at
        ) values (
          ${ensureUuid(py.id)}, ${ensureUuid(py.writerId)}, ${py.amountUsdCents},
          ${py.amountKesCents}, ${py.currency}, ${py.destination}, ${py.status},
          ${py.note ?? null}, ${py.paystackReference ?? null},
          ${py.paystackTransferCode ?? null}, ${py.paystackRecipientCode ?? null},
          ${py.paystackChannel ?? null}, ${py.paystackPaidAt ?? null},
          ${py.processedBy ?? null}, ${py.requestedAt}, ${py.processedAt ?? null}
        )
        on conflict (id) do update set
          status = excluded.status,
          note = excluded.note,
          paystack_reference = excluded.paystack_reference,
          paystack_transfer_code = excluded.paystack_transfer_code,
          paystack_recipient_code = excluded.paystack_recipient_code,
          paystack_channel = excluded.paystack_channel,
          paystack_paid_at = excluded.paystack_paid_at,
          processed_by = excluded.processed_by,
          processed_at = excluded.processed_at
      `;
    }

    for (const w of wishlistDiff.upserts) {
      await tx`
        insert into public.wishlists (user_id, publication_id, created_at)
        values (${ensureUuid(w.userId)}, ${ensureUuid(w.publicationId)}, ${w.createdAt})
        on conflict (user_id, publication_id) do nothing
      `;
    }
    for (const k of wishlistDiff.deletes) {
      const [userId, pubId] = k.split(':');
      await tx`delete from public.wishlists where user_id = ${ensureUuid(userId)} and publication_id = ${ensureUuid(pubId)}`;
    }

    for (const f of followDiff.upserts) {
      await tx`
        insert into public.author_follows (user_id, author_id, created_at)
        values (${ensureUuid(f.userId)}, ${ensureUuid(f.authorId)}, ${f.createdAt})
        on conflict (user_id, author_id) do nothing
      `;
    }
    for (const k of followDiff.deletes) {
      const [userId, authorId] = k.split(':');
      await tx`delete from public.author_follows where user_id = ${ensureUuid(userId)} and author_id = ${ensureUuid(authorId)}`;
    }

    for (const bm of bookmarkDiff.upserts) {
      await tx`
        insert into public.bookmarks (
          id, user_id, publication_id, chapter_index, position_label, type, audio_sec, created_at
        ) values (
          ${ensureUuid(bm.id)}, ${ensureUuid(bm.userId)}, ${ensureUuid(bm.publicationId)},
          ${bm.chapterIndex}, ${bm.positionLabel}, ${bm.type}, ${bm.audioSec ?? null}, ${bm.createdAt}
        )
        on conflict (id) do nothing
      `;
    }
    for (const id of bookmarkDiff.deletes) {
      await tx`delete from public.bookmarks where id = ${ensureUuid(id)}`;
    }

    for (const n of noteDiff.upserts) {
      await tx`
        insert into public.reading_notes (
          id, user_id, publication_id, chapter_index, excerpt, note, color, created_at
        ) values (
          ${ensureUuid(n.id)}, ${ensureUuid(n.userId)}, ${ensureUuid(n.publicationId)},
          ${n.chapterIndex}, ${n.excerpt}, ${n.note}, ${n.color}, ${n.createdAt}
        )
        on conflict (id) do nothing
      `;
    }
    for (const id of noteDiff.deletes) {
      await tx`delete from public.reading_notes where id = ${ensureUuid(id)}`;
    }

    for (const r of reviewDiff.upserts) {
      await tx`
        insert into public.reviews (
          id, target_type, target_id, user_id, rating, title, body,
          verified_purchase, author_reply, author_reply_at, created_at
        ) values (
          ${ensureUuid(r.id)}, ${r.targetType}, ${ensureUuid(r.targetId)},
          ${ensureUuid(r.userId)}, ${r.rating}, ${r.title}, ${r.body},
          ${r.verifiedPurchase}, ${r.authorReply ?? null}, ${r.authorReplyAt ?? null}, ${r.createdAt}
        )
        on conflict (id) do update set
          rating = excluded.rating,
          title = excluded.title,
          body = excluded.body,
          author_reply = excluded.author_reply,
          author_reply_at = excluded.author_reply_at
      `;
    }
    for (const id of reviewDiff.deletes) {
      await tx`delete from public.reviews where id = ${ensureUuid(id)}`;
    }

    for (const aw of awardDiff.upserts) {
      await tx`
        insert into public.writer_awards (
          id, title, category, season, description, prize_gift_note,
          vote_price_kes_cents, vote_price_usd_cents, nominee_author_ids,
          status, winner_author_id, closes_at, created_at, updated_at
        ) values (
          ${ensureUuid(aw.id)}, ${aw.title}, ${aw.category}, ${aw.season},
          ${aw.description}, ${aw.prizeGiftNote ?? null},
          ${aw.votePriceKesCents ?? DEFAULT_VOTE_PRICE_KES_CENTS},
          ${aw.votePriceUsdCents ?? DEFAULT_VOTE_PRICE_USD_CENTS},
          ${aw.nomineeAuthorIds.map(ensureUuid)}, ${aw.status},
          ${aw.winnerAuthorId ? ensureUuid(aw.winnerAuthorId) : null},
          ${aw.closesAt ?? null}, ${aw.createdAt}, ${aw.updatedAt}
        )
        on conflict (id) do update set
          title = excluded.title,
          category = excluded.category,
          season = excluded.season,
          description = excluded.description,
          prize_gift_note = excluded.prize_gift_note,
          vote_price_kes_cents = excluded.vote_price_kes_cents,
          vote_price_usd_cents = excluded.vote_price_usd_cents,
          nominee_author_ids = excluded.nominee_author_ids,
          status = excluded.status,
          winner_author_id = excluded.winner_author_id,
          closes_at = excluded.closes_at,
          updated_at = now()
      `;
    }

    for (const v of awardVoteDiff.upserts) {
      await tx`
        insert into public.award_votes (
          id, award_id, user_id, voter_name, author_id, votes_count, currency,
          unit_price_kes_cents, amount_kes_cents, unit_price_usd_cents, amount_usd_cents,
          payment_method, payment_reference, payment_status, created_at
        ) values (
          ${ensureUuid(v.id)}, ${ensureUuid(v.awardId)}, ${ensureUuid(v.userId)},
          ${v.voterName ?? null}, ${ensureUuid(v.authorId)}, ${v.votesCount},
          ${v.currency || 'USD'},
          ${Math.max(1, v.unitPriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS)},
          ${Math.max(1, v.amountKesCents || (v.votesCount || 1) * (v.unitPriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS))},
          ${Math.max(1, v.unitPriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS)},
          ${Math.max(1, v.amountUsdCents || (v.votesCount || 1) * (v.unitPriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS))},
          ${v.paymentMethod || 'paystack_card'},
          ${v.paymentReference ?? null}, ${v.paymentStatus || 'paid'}, ${v.createdAt}
        )
        on conflict (id) do nothing
      `;
    }
    for (const id of awardVoteDiff.deletes) {
      await tx`delete from public.award_votes where id = ${ensureUuid(id)}`;
    }
    for (const id of awardDiff.deletes) {
      await tx`delete from public.writer_awards where id = ${ensureUuid(id)}`;
    }

    for (const ap of adPlanDiff.upserts) {
      await tx`
        insert into public.ad_pricing_plans (
          id, code, name, placement, description, duration_days,
          price_usd_cents, price_kes_cents, active, updated_at
        ) values (
          ${ensureUuid(ap.id)}, ${ap.code}, ${ap.name}, ${ap.placement},
          ${ap.description}, ${ap.durationDays}, ${ap.priceUsdCents},
          ${ap.priceKesCents}, ${ap.active}, ${ap.updatedAt}
        )
        on conflict (id) do update set
          name = excluded.name,
          placement = excluded.placement,
          description = excluded.description,
          duration_days = excluded.duration_days,
          price_usd_cents = excluded.price_usd_cents,
          price_kes_cents = excluded.price_kes_cents,
          active = excluded.active,
          updated_at = now()
      `;
    }

    for (const ac of adCampaignDiff.upserts) {
      await tx`
        insert into public.ad_campaigns (
          id, advertiser_name, advertiser_email, company_name, target_url, headline,
          summary, placement, plan_id, currency, amount_usd_cents, amount_kes_cents,
          payment_method, payment_reference, status, impressions, clicks, starts_at,
          ends_at, review_note, created_at, updated_at
        ) values (
          ${ensureUuid(ac.id)}, ${ac.advertiserName}, ${ac.advertiserEmail},
          ${ac.companyName}, ${ac.targetUrl}, ${ac.headline}, ${ac.summary},
          ${ac.placement}, ${ensureUuid(ac.planId)}, ${ac.currency},
          ${ac.amountUsdCents}, ${ac.amountKesCents}, ${ac.paymentMethod},
          ${ac.paymentReference}, ${ac.status}, ${ac.impressions}, ${ac.clicks},
          ${ac.startsAt ?? null}, ${ac.endsAt ?? null}, ${ac.reviewNote ?? null},
          ${ac.createdAt}, ${ac.updatedAt}
        )
        on conflict (id) do update set
          status = excluded.status,
          impressions = excluded.impressions,
          clicks = excluded.clicks,
          starts_at = excluded.starts_at,
          ends_at = excluded.ends_at,
          review_note = excluded.review_note,
          updated_at = now()
      `;
    }

    for (const m of monetDiff.upserts) {
      await tx`
        insert into public.monetization_applications (
          id, writer_id, author_id, status, legal_full_name, country, government_id_type,
          government_id_last4, tax_id_last4, residency_address, payout_channel,
          payout_account_masked, portfolio_url, human_authored_declaration,
          copyright_ownership_declaration, identity_verified, tax_verified,
          payout_verified, original_work_verified, compliance_score, review_note,
          reviewed_by, reviewed_at, submitted_at, updated_at
        ) values (
          ${ensureUuid(m.id)}, ${ensureUuid(m.writerId)},
          ${m.authorId ? ensureUuid(m.authorId) : null}, ${m.status},
          ${m.legalFullName}, ${m.country}, ${m.governmentIdType},
          ${m.governmentIdLast4}, ${m.taxIdLast4}, ${m.residencyAddress},
          ${m.payoutChannel}, ${m.payoutAccountMasked}, ${m.portfolioUrl ?? null},
          ${m.humanAuthoredDeclaration}, ${m.copyrightOwnershipDeclaration},
          ${m.identityVerified}, ${m.taxVerified}, ${m.payoutVerified},
          ${m.originalWorkVerified}, ${m.complianceScore}, ${m.reviewNote ?? null},
          ${m.reviewedBy ?? null}, ${m.reviewedAt ?? null}, ${m.submittedAt}, ${m.updatedAt}
        )
        on conflict (id) do update set
          status = excluded.status,
          legal_full_name = excluded.legal_full_name,
          country = excluded.country,
          government_id_type = excluded.government_id_type,
          government_id_last4 = excluded.government_id_last4,
          tax_id_last4 = excluded.tax_id_last4,
          residency_address = excluded.residency_address,
          payout_channel = excluded.payout_channel,
          payout_account_masked = excluded.payout_account_masked,
          portfolio_url = excluded.portfolio_url,
          human_authored_declaration = excluded.human_authored_declaration,
          copyright_ownership_declaration = excluded.copyright_ownership_declaration,
          identity_verified = excluded.identity_verified,
          tax_verified = excluded.tax_verified,
          payout_verified = excluded.payout_verified,
          original_work_verified = excluded.original_work_verified,
          compliance_score = excluded.compliance_score,
          review_note = excluded.review_note,
          reviewed_by = excluded.reviewed_by,
          reviewed_at = excluded.reviewed_at,
          updated_at = now()
      `;
    }

    if (partnerDiff.upserts.length > 0 && await checkPartnerTable(sql)) {
      for (const p of partnerDiff.upserts) {
        await tx`
          insert into public.partner_applications (
            id, user_id, applicant_name, applicant_email, organization_name, partnership_type,
            website_url, country, regions_served, registration_id_last4, tax_id_last4,
            audience_size, proposal_summary, authenticity_declaration, terms_declaration,
            status, review_note, reviewed_by, reviewed_at, submitted_at, updated_at
          ) values (
            ${ensureUuid(p.id)}, ${ensureUuid(p.userId)}, ${p.applicantName}, ${p.applicantEmail},
            ${p.organizationName}, ${p.partnershipType}, ${p.websiteUrl}, ${p.country},
            ${p.regionsServed}, ${p.registrationIdLast4}, ${p.taxIdLast4}, ${p.audienceSize},
            ${p.proposalSummary}, ${p.authenticityDeclaration}, ${p.termsDeclaration},
            ${p.status}, ${p.reviewNote ?? null}, ${p.reviewedBy ?? null}, ${p.reviewedAt ?? null},
            ${p.submittedAt}, ${p.updatedAt}
          )
          on conflict (id) do update set
            organization_name = excluded.organization_name,
            partnership_type = excluded.partnership_type,
            website_url = excluded.website_url,
            country = excluded.country,
            regions_served = excluded.regions_served,
            registration_id_last4 = excluded.registration_id_last4,
            tax_id_last4 = excluded.tax_id_last4,
            audience_size = excluded.audience_size,
            proposal_summary = excluded.proposal_summary,
            authenticity_declaration = excluded.authenticity_declaration,
            terms_declaration = excluded.terms_declaration,
            status = excluded.status,
            review_note = excluded.review_note,
            reviewed_by = excluded.reviewed_by,
            reviewed_at = excluded.reviewed_at,
            updated_at = now()
        `;
      }
    }

    for (const r of reportDiff.upserts) {
      await tx`
        insert into public.moderation_reports (
          id, type, target_id, target_title, reporter_name, reason, status, resolution_note, created_at
        ) values (
          ${ensureUuid(r.id)}, ${r.type}, ${r.targetId}, ${r.targetTitle},
          ${r.reporterName}, ${r.reason}, ${r.status}, ${r.resolutionNote ?? null}, ${r.createdAt}
        )
        on conflict (id) do update set
          status = excluded.status,
          resolution_note = excluded.resolution_note
      `;
    }

    for (const t of ticketDiff.upserts) {
      await tx`
        insert into public.support_tickets (
          id, user_name, user_email, topic, subject, message, status, reply, created_at
        ) values (
          ${ensureUuid(t.id)}, ${t.userName}, ${t.userEmail}, ${t.topic},
          ${t.subject}, ${t.message}, ${t.status}, ${t.reply ?? null}, ${t.createdAt}
        )
        on conflict (id) do update set
          status = excluded.status,
          reply = excluded.reply
      `;
    }

    for (const n of notifDiff.upserts) {
      await tx`
        insert into public.notifications (
          id, user_id, title, body, category, target_path, read, created_at
        ) values (
          ${ensureUuid(n.id)}, ${ensureUuid(n.userId)}, ${n.title}, ${n.body},
          ${n.category}, ${n.targetPath ?? null}, ${n.read}, ${n.createdAt}
        )
        on conflict (id) do update set
          read = excluded.read
      `;
    }

    for (const l of auditDiff.upserts) {
      await tx`
        insert into public.audit_logs (
          id, actor_id, actor_name, actor_role, action, entity_type, entity_id, detail, created_at
        ) values (
          ${ensureUuid(l.id)}, ${l.actorId ? ensureUuid(l.actorId) : null},
          ${l.actorName}, ${l.actorRole}, ${l.action}, ${l.entityType},
          ${l.entityId}, ${l.detail}, ${l.createdAt}
        )
        on conflict (id) do nothing
      `;
    }

    for (const s of newsDiff.upserts) {
      await tx`
        insert into public.newsletter_subscribers (email, subscribed_at)
        values (${s.email.toLowerCase()}, ${s.subscribedAt})
        on conflict (email) do nothing
      `;
    }

    if (settingsDiff.upserts.length > 0) {
      const s = settingsDiff.upserts[0];
      await tx`
        insert into public.platform_settings (
          id, platform_name, commission_rate_pct, kes_per_usd, vote_price_kes_cents,
          vote_price_usd_cents, default_trial_days, allow_public_uploads, offers_enabled,
          ads_enabled, min_subscribers_for_ads, reader_premium_usd_cents,
          reader_premium_kes_cents, reader_premium_trial_days, homepage_hero_title,
          homepage_hero_subtitle
        ) values (
          'global', ${s.platformName}, ${s.commissionRatePct}, ${s.kesPerUsd},
          ${s.votePriceKesCents ?? DEFAULT_VOTE_PRICE_KES_CENTS},
          ${s.votePriceUsdCents ?? DEFAULT_VOTE_PRICE_USD_CENTS},
          ${s.defaultTrialDays}, ${s.allowPublicUploads}, ${s.offersEnabled},
          ${s.adsEnabled ?? true}, ${s.minSubscribersForAds ?? 1000},
          ${s.readerPremiumUsdCents ?? 799}, ${s.readerPremiumKesCents ?? 103071},
          ${s.readerPremiumTrialDays ?? 7}, ${s.homepageHeroTitle}, ${s.homepageHeroSubtitle}
        )
        on conflict (id) do update set
          platform_name = excluded.platform_name,
          commission_rate_pct = excluded.commission_rate_pct,
          kes_per_usd = excluded.kes_per_usd,
          vote_price_kes_cents = excluded.vote_price_kes_cents,
          vote_price_usd_cents = excluded.vote_price_usd_cents,
          default_trial_days = excluded.default_trial_days,
          allow_public_uploads = excluded.allow_public_uploads,
          offers_enabled = excluded.offers_enabled,
          ads_enabled = excluded.ads_enabled,
          min_subscribers_for_ads = excluded.min_subscribers_for_ads,
          reader_premium_usd_cents = excluded.reader_premium_usd_cents,
          reader_premium_kes_cents = excluded.reader_premium_kes_cents,
          reader_premium_trial_days = excluded.reader_premium_trial_days,
          homepage_hero_title = excluded.homepage_hero_title,
          homepage_hero_subtitle = excluded.homepage_hero_subtitle
      `;
    }
  });

  lastSnapshot = buildSnapshot(db);
}
