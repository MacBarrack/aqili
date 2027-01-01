export type UserRole =
  | 'reader'
  | 'writer'
  | 'admin'
  | 'super_admin'
  | 'finance_admin'
  | 'content_moderator';

export type CurrencyCode = 'KES' | 'USD';

export type PublicationFormat = 'ebook' | 'audiobook' | 'bundle';

export type PublishingStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'suspended'
  | 'unpublished';

export interface ChapterStyleMeta {
  fontFamily?: 'serif' | 'sans' | 'georgia' | 'playfair' | 'mono';
  fontSize?: number; // 14..28
  textColor?: string;
  align?: 'left' | 'center' | 'justify';
}

export interface BookTypography {
  fontFamily: 'serif' | 'sans' | 'georgia' | 'playfair' | 'mono';
  fontSize: number;
  textColor: string;
  bgColor?: string;
}

export interface Chapter {
  id: string;
  title: string;
  order: number;
  durationSec: number; // for audiobook playback
  wordCount: number;
  content: string; // markdown/plain paragraphs for ebook reader
  contentHtml?: string; // sanitized formatted book prose
  styleMeta?: ChapterStyleMeta;
  isPreview?: boolean;
  locked?: boolean;
  audioUrl?: string; // uploaded audio file URL (/uploads/audio/... or https://...)
  audioFileName?: string;
  waveformPeaks?: number[]; // normalized 0..1 peaks for Spotify-style player
  toneHz?: number; // subtle ambient harmonic pitch for Web Audio player fallback
}

export interface Publication {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  authorId: string;
  authorName: string;
  authorSlug: string;
  narratorName?: string;
  category: string;
  categorySlug: string;
  language: string;
  format: PublicationFormat;
  ebookFormats: ('PDF' | 'EPUB')[];
  audioFormats: ('MP3' | 'M4A')[];
  isbn?: string;
  edition: string;
  publishedAt: string;
  pages?: number;
  totalDurationSec?: number;
  coverUrl?: string;
  pdfUrl?: string;
  pdfFileName?: string;
  bookTypography?: BookTypography;
  coverTheme: {
    bg: string;
    fg: string;
    accent: string;
    style: 'editorial' | 'minimal' | 'arch' | 'serif';
  };
  priceUsdCents: number; // 0 = free
  priceKesCents: number; // 0 = free
  isFree: boolean;
  status: PublishingStatus;
  featuredRank?: number; // 1..4 for hero showcase
  isTrending?: boolean;
  moderationNote?: string;
  paymentConfirmed?: boolean;
  paymentReference?: string;
  paymentConfirmedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  ratingAvg: number;
  ratingCount: number;
  viewsCount: number;
  uniqueVisitors: number;
  acquisitionsCount: number;
  purchasesCount: number;
  listeningHours: number;
  chapters: Chapter[];
  activeOfferId?: string;
  authorIsPremium?: boolean;
  humanAuthoredAttestation?: boolean;
  humanAuthoredAttestedAt?: string;
  humanAuthenticityStatus?: 'pending_review' | 'verified_human' | 'flagged_ai' | 'rejected_ai';
  copyrightStatus?: 'clear' | 'under_review' | 'struck';
  copyrightNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorProfile {
  id: string;
  userId: string;
  slug: string;
  name: string;
  headline: string;
  bio: string;
  location: string;
  initials: string;
  avatarBg: string;
  portraitUrl?: string;
  ratingAvg: number;
  ratingCount: number;
  followersCount: number;
  publicationsCount: number;
  verified: boolean;
  website?: string;
}

export const DEFAULT_VOTE_PRICE_KES_CENTS = 2000; // KES 20 per vote
export const DEFAULT_VOTE_PRICE_USD_CENTS = 200; // USD $2.00 per vote

export const BOOK_CATEGORIES = [
  'Literary Fiction',
  'Memoir & Travel',
  'Business & Economics',
  'Design & Culture',
  'Essays & Philosophy',
  'History & Heritage',
  'Science & Technology',
  'Poetry & Spoken Word',
  'Self-Development',
  'Speculative & Sci-Fi',
  'Health & Wellness',
  'Young Adult',
  'Biographies',
  'Faith & Spirituality',
] as const;

export const AWARD_CATEGORIES = [
  'Overall Excellence',
  'Audiobook & Narration',
  'Emerging Writer',
  'Fiction & Storytelling',
  'Non-Fiction & Essays',
  'Poetry & Spoken Word',
  'Business & Innovation',
  'Global Impact',
] as const;

export interface WriterAward {
  id: string;
  title: string;
  category: string;
  season: string;
  description: string;
  prizeGiftNote?: string;
  votePriceKesCents?: number; // default 2000 (KES 20)
  votePriceUsdCents?: number; // default 200 (USD $2.00)
  nomineeAuthorIds: string[];
  status: 'open' | 'closed';
  winnerAuthorId?: string;
  closesAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AwardVote {
  id: string;
  awardId: string;
  userId: string;
  voterName?: string;
  authorId: string;
  votesCount: number;
  currency?: CurrencyCode;
  unitPriceKesCents: number;
  amountKesCents: number;
  unitPriceUsdCents?: number;
  amountUsdCents?: number;
  paymentMethod?: 'paystack_mpesa' | 'paystack_card' | 'paystack_bank' | 'seed';
  paymentReference?: string;
  paymentStatus?: 'paid' | 'pending' | 'seed';
  createdAt: string;
}

export interface AwardNomineeStanding {
  author: AuthorProfile;
  votes: number;
  amountRaisedKesCents: number;
  amountRaisedUsdCents: number;
  sharePct: number;
  isWinner: boolean;
}

export interface AwardWithResults extends WriterAward {
  votePriceKesCents: number;
  votePriceUsdCents: number;
  totalVotes: number;
  totalRaisedKesCents: number;
  totalRaisedUsdCents: number;
  nominees: AwardNomineeStanding[];
  userVotedAuthorId?: string;
  userVotesCount: number;
  userContributedKesCents: number;
  userContributedUsdCents: number;
}

export interface Offer {
  id: string;
  writerId: string;
  publicationId: string;
  publicationTitle: string;
  title: string;
  discountType: 'percent' | 'fixed_usd_cents';
  discountValue: number; // e.g., 25 for 25%, or 300 for $3.00 off
  startsAt: string;
  endsAt: string;
  status: 'active' | 'paused' | 'ended';
  redemptionsCount: number;
  revenueUsdCents: number;
}

export interface Review {
  id: string;
  targetType: 'book' | 'audiobook' | 'author';
  targetId: string;
  targetTitle: string;
  userId: string;
  userName: string;
  userInitials: string;
  rating: number; // 1..5
  title: string;
  body: string;
  verifiedPurchase: boolean;
  authorReply?: string;
  authorReplyAt?: string;
  reported?: boolean;
  createdAt: string;
}

export interface PackagePlan {
  id: string;
  code: 'basic' | 'premium';
  name: string;
  audience: string;
  priceUsdCents: number;
  priceKesCents: number;
  billingInterval: 'month' | 'year';
  trialDays: number;
  maxPublications: number;
  maxAudiobooks: number;
  storageGb: number;
  canRunOffers: boolean;
  advancedAnalytics: boolean;
  featuredEligible: boolean;
  features: string[];
}

export interface SubscriptionRecord {
  id: string;
  writerId: string;
  packageId: string;
  packageCode: 'basic' | 'premium';
  packageName: string;
  status: 'trial' | 'active' | 'past_due' | 'expired' | 'cancelled' | 'suspended';
  trialStartedAt?: string;
  trialEndsAt?: string;
  currentPeriodEnd: string;
  amountUsdCents: number;
  currency: CurrencyCode;
  paymentReference?: string;
}

export interface Entitlement {
  id: string;
  userId: string;
  publicationId: string;
  acquiredVia: 'free' | 'purchase' | 'author_owner';
  purchaseId?: string;
  formats: PublicationFormat;
  readingProgress: number; // 0..100
  lastChapterIndex: number;
  listeningProgressSec: number;
  completedReading: boolean;
  completedListening: boolean;
  acquiredAt: string;
  lastActivityAt: string;
}

export interface Bookmark {
  id: string;
  userId: string;
  publicationId: string;
  chapterIndex: number;
  positionLabel: string;
  type: 'ebook' | 'audio';
  audioSec?: number;
  createdAt: string;
}

export interface ReadingNote {
  id: string;
  userId: string;
  publicationId: string;
  chapterIndex: number;
  excerpt: string;
  note: string;
  color: 'peach' | 'amber' | 'slate';
  createdAt: string;
}

export interface PurchaseRecord {
  id: string;
  idempotencyKey?: string;
  reference: string;
  userId: string;
  userName: string;
  publicationId: string;
  publicationTitle: string;
  authorId: string;
  currency: CurrencyCode;
  paymentMethod:
    | 'paystack_card'
    | 'paystack_mpesa'
    | 'paystack_bank'
    | 'mpesa'
    | 'card'
    | 'usd_card'
    | 'free';
  grossAmountCents: number;
  discountAmountCents: number;
  netPaidCents: number;
  commissionRatePct: number;
  commissionAmountCents: number;
  writerEarningsCents: number;
  offerId?: string;
  status: 'completed' | 'refunded';
  createdAt: string;
}

export type PayoutChannel = 'mpesa' | 'airtel_money' | 'buy_goods' | 'bank' | 'mobile_money';
export type BillingPayoutPreference = 'mpesa' | 'airtel_money' | 'buy_goods' | 'bank' | 'card';

export interface PayoutRequest {
  id: string;
  writerId: string;
  writerName: string;
  amountUsdCents: number;
  amountKesCents: number;
  currency: CurrencyCode;
  destination: string; // e.g., M-Pesa +254..., Airtel Money, Buy Goods Till, or Bank ...
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  note?: string;
  paystackReference?: string;
  paystackTransferCode?: string;
  paystackRecipientCode?: string;
  paystackChannel?: PayoutChannel;
  paystackPaidAt?: string;
  processedBy?: string;
  requestedAt: string;
  processedAt?: string;
}

export interface ModerationReport {
  id: string;
  type: 'review' | 'copyright' | 'publication';
  targetId: string;
  targetTitle: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userName: string;
  userEmail: string;
  topic: string;
  subject: string;
  message: string;
  status: 'open' | 'answered' | 'closed';
  reply?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'sale' | 'purchase' | 'moderation' | 'review' | 'payout' | 'subscription' | 'system';
  targetPath?: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  commissionRatePct: number; // default e.g. 15%
  kesPerUsd: number; // default e.g. 129
  votePriceKesCents?: number; // default 2000 (KES 20 per vote)
  votePriceUsdCents?: number; // default 200 (USD $2.00 per vote)
  defaultTrialDays: number;
  allowPublicUploads: boolean;
  offersEnabled: boolean;
  adsEnabled?: boolean;
  minSubscribersForAds?: number;
  readerPremiumUsdCents?: number;
  readerPremiumKesCents?: number;
  readerPremiumTrialDays?: number;
  homepageHeroTitle: string;
  homepageHeroSubtitle: string;
}

export interface AdPricingPlan {
  id: string;
  code: string;
  name: string;
  placement: string;
  description: string;
  durationDays: number;
  priceUsdCents: number;
  priceKesCents: number;
  active: boolean;
  updatedAt: string;
}

export interface AdCampaign {
  id: string;
  ownerUserId?: string;
  advertiserName: string;
  advertiserEmail: string;
  companyName: string;
  targetUrl: string;
  headline: string;
  summary: string;
  placement: string;
  planId: string;
  planName: string;
  currency: CurrencyCode;
  amountUsdCents: number;
  amountKesCents: number;
  paymentMethod: 'paystack_card' | 'paystack_mpesa' | 'paystack_bank';
  paymentReference: string;
  status: 'pending_review' | 'active' | 'paused' | 'rejected' | 'completed';
  impressions: number;
  clicks: number;
  startsAt?: string;
  endsAt?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonetizationApplication {
  id: string;
  writerId: string;
  writerName: string;
  writerEmail: string;
  authorId?: string;
  status: 'pending_review' | 'needs_info' | 'verified' | 'rejected';
  legalFullName: string;
  country: string;
  governmentIdType: 'national_id' | 'passport' | 'drivers_license';
  governmentIdLast4: string;
  taxIdLast4: string;
  residencyAddress: string;
  payoutChannel: 'mpesa' | 'bank';
  payoutAccountMasked: string;
  portfolioUrl?: string;
  humanAuthoredDeclaration: boolean;
  copyrightOwnershipDeclaration: boolean;
  identityVerified: boolean;
  taxVerified: boolean;
  payoutVerified: boolean;
  originalWorkVerified: boolean;
  complianceScore: number; // 0..100
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedAt: string;
  updatedAt: string;
}

export type PartnershipType =
  | 'publisher'
  | 'distributor'
  | 'sponsor'
  | 'literary_org'
  | 'institution'
  | 'media';

export interface PartnerApplication {
  id: string;
  userId: string;
  applicantName: string;
  applicantEmail: string;
  organizationName: string;
  partnershipType: PartnershipType;
  websiteUrl: string;
  country: string;
  regionsServed: string;
  registrationIdLast4: string;
  taxIdLast4: string;
  audienceSize: string;
  proposalSummary: string;
  authenticityDeclaration: boolean;
  termsDeclaration: boolean;
  status: 'pending_review' | 'changes_requested' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedAt: string;
  updatedAt: string;
}

export interface NotificationPrefs {
  emailUpdates: boolean;
  salesAlerts: boolean;
  releaseAlerts: boolean;
  marketing: boolean;
}

export interface BillingContact {
  companyName?: string;
  billingEmail?: string;
  country?: string;
  payoutPreference?: BillingPayoutPreference;
  payoutProvider?: string;
  payoutMask?: string;
}

export interface AccountBillingSummary {
  currency: CurrencyCode;
  billingContact?: BillingContact;
  readerPremium: {
    id: string;
    status: string;
    amountUsdCents: number;
    amountKesCents: number;
    currency: CurrencyCode;
    currentPeriodEnd: string;
    trialEndsAt?: string;
    paymentReference?: string;
  } | null;
  writerSubscription: SubscriptionRecord | null;
  purchases: PurchaseRecord[];
  awardVotes: Array<AwardVote & { awardTitle?: string; authorName?: string }>;
  adCampaigns: AdCampaign[];
  payouts: PayoutRequest[];
  totals: {
    spentUsdCents: number;
    spentKesCents: number;
    payoutsPaidUsdCents: number;
    payoutsPendingUsdCents: number;
  };
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  initials: string;
  avatarUrl?: string;
  roles: UserRole[];
  status: 'active' | 'suspended' | 'revoked';
  revokedReason?: string;
  revokedAt?: string;
  revokedBy?: string;
  preferredCurrency: CurrencyCode;
  preferredLanguage: string;
  bio?: string;
  notificationPrefs?: NotificationPrefs;
  billingContact?: BillingContact;
  authorId?: string;
  premium?: boolean;
  premiumEndsAt?: string;
  activityDates?: string[];
  claimedMissionIds?: string[];
  xpBonus?: number;
  createdAt: string;
}

export interface StreakCalendarDay {
  date: string; // YYYY-MM-DD
  count: number;
  active: boolean;
  isToday: boolean;
}

export interface BadgeItem {
  id: string;
  track: 'reader' | 'writer';
  title: string;
  description: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  symbol: 'book' | 'flame' | 'crown' | 'headphones' | 'quill' | 'star' | 'library' | 'mic' | 'spark' | 'trophy' | 'compass' | 'heart';
  unlocked: boolean;
  progress: number;
  target: number;
  unlockedAt?: string;
}

export interface MissionItem {
  id: string;
  track: 'reader' | 'writer';
  cadence: 'daily' | 'weekly' | 'milestone';
  title: string;
  description: string;
  progress: number;
  target: number;
  xpReward: number;
  completed: boolean;
  claimed: boolean;
}

export interface GamificationProfile {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  checkedInToday: boolean;
  level: number;
  xp: number;
  nextLevelXp: number;
  levelTitle: string;
  calendarDays: StreakCalendarDay[];
  readerBadges: BadgeItem[];
  writerBadges: BadgeItem[];
  missions: MissionItem[];
}

export interface WriterFollowerInfo {
  userId: string;
  name: string;
  initials: string;
  emailMasked: string;
  followedAt: string;
  booksOwned: number;
}

export interface TopReaderInfo {
  userId: string;
  name: string;
  initials: string;
  emailMasked: string;
  purchasesCount: number;
  ownedCount: number;
  spentUsdCents: number;
  avgProgressPct: number;
  lastActivityAt: string;
}

export interface BootstrapPayload {
  publications: Publication[];
  authors: AuthorProfile[];
  offers: Offer[];
  reviews: Review[];
  packages: PackagePlan[];
  categories: { name: string; slug: string; count: number }[];
  settings: PlatformSettings;
}

export interface EffectivePrice {
  originalCents: number;
  finalCents: number;
  discountCents: number;
  hasOffer: boolean;
  offerLabel?: string;
  offerEndsAt?: string;
  offerId?: string;
}

export function computeEffectivePrice(
  pub: Publication,
  offers: Offer[],
  currency: CurrencyCode,
  kesPerUsd: number
): EffectivePrice {
  const originalCents = currency === 'USD' ? pub.priceUsdCents : pub.priceKesCents;
  if (pub.isFree || originalCents === 0) {
    return { originalCents: 0, finalCents: 0, discountCents: 0, hasOffer: false };
  }
  const now = Date.now();
  const activeOffer = offers.find(
    (o) =>
      o.publicationId === pub.id &&
      o.status === 'active' &&
      new Date(o.startsAt).getTime() <= now &&
      new Date(o.endsAt).getTime() >= now
  );
  if (!activeOffer) {
    return { originalCents, finalCents: originalCents, discountCents: 0, hasOffer: false };
  }
  let discountCents = 0;
  let offerLabel = '';
  if (activeOffer.discountType === 'percent') {
    discountCents = Math.round((originalCents * Math.min(90, Math.max(1, activeOffer.discountValue))) / 100);
    offerLabel = `${activeOffer.discountValue}% off`;
  } else {
    const fixedInCurrency =
      currency === 'USD' ? activeOffer.discountValue : Math.round(activeOffer.discountValue * kesPerUsd);
    discountCents = Math.min(originalCents - 50, Math.max(0, fixedInCurrency));
    offerLabel = activeOffer.title;
  }
  const finalCents = Math.max(0, originalCents - discountCents);
  return {
    originalCents,
    finalCents,
    discountCents,
    hasOffer: discountCents > 0,
    offerLabel,
    offerEndsAt: activeOffer.endsAt,
    offerId: activeOffer.id,
  };
}

export function formatMoney(cents: number, currency: CurrencyCode): string {
  if (cents <= 0) return 'Free';
  const amount = cents / 100;
  if (currency === 'KES') {
    return `KES ${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `$${amount.toFixed(2)}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  return `${secs}s`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(rem)}`;
  return `${pad(mins)}:${pad(rem)}`;
}
