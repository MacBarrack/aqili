import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// ---------- IDENTITY ----------
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    initials: text('initials').notNull(),
    passwordHash: text('password_hash').notNull(),
    roles: jsonb('roles').$type<string[]>().notNull().default(['reader']),
    status: text('status').notNull().default('active'), // active | suspended
    preferredCurrency: text('preferred_currency').notNull().default('USD'),
    preferredLanguage: text('preferred_language').notNull().default('English'),
    bio: text('bio'),
    avatarUrl: text('avatar_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('idx_profiles_status').on(t.status)]
);

export const authorProfiles = pgTable('author_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  headline: text('headline').notNull(),
  bio: text('bio').notNull(),
  location: text('location').notNull(),
  initials: text('initials').notNull(),
  avatarBg: text('avatar_bg').notNull(),
  ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }).default('0').notNull(),
  ratingCount: integer('rating_count').default(0).notNull(),
  followersCount: integer('followers_count').default(0).notNull(),
  publicationsCount: integer('publications_count').default(0).notNull(),
  verified: boolean('verified').default(false).notNull(),
  website: text('website'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------- PUBLISHING ----------
export const publications = pgTable(
  'publications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull(),
    description: text('description').notNull(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => authorProfiles.id, { onDelete: 'cascade' }),
    narratorName: text('narrator_name'),
    category: text('category').notNull(),
    categorySlug: text('category_slug').notNull(),
    language: text('language').notNull().default('English'),
    format: text('format').notNull(), // ebook | audiobook | bundle
    ebookFormats: jsonb('ebook_formats').$type<string[]>().default([]).notNull(),
    audioFormats: jsonb('audio_formats').$type<string[]>().default([]).notNull(),
    isbn: text('isbn'),
    edition: text('edition').notNull(),
    pages: integer('pages'),
    totalDurationSec: integer('total_duration_sec').default(0).notNull(),
    coverStorageKey: text('cover_storage_key'),
    coverTheme: jsonb('cover_theme').$type<{ bg: string; fg: string; accent: string; style: string }>().notNull(),
    priceUsdCents: integer('price_usd_cents').default(0).notNull(),
    priceKesCents: integer('price_kes_cents').default(0).notNull(),
    isFree: boolean('is_free').default(false).notNull(),
    status: text('status').notNull().default('draft'),
    featuredRank: integer('featured_rank'),
    isTrending: boolean('is_trending').default(false).notNull(),
    moderationNote: text('moderation_note'),
    ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }).default('0').notNull(),
    ratingCount: integer('rating_count').default(0).notNull(),
    viewsCount: integer('views_count').default(0).notNull(),
    uniqueVisitors: integer('unique_visitors').default(0).notNull(),
    acquisitionsCount: integer('acquisitions_count').default(0).notNull(),
    purchasesCount: integer('purchases_count').default(0).notNull(),
    listeningHours: numeric('listening_hours', { precision: 10, scale: 2 }).default('0').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('idx_publications_status').on(t.status),
    index('idx_publications_category').on(t.categorySlug),
    index('idx_publications_author').on(t.authorId),
  ]
);

export const chapters = pgTable('chapters', {
  id: uuid('id').defaultRandom().primaryKey(),
  publicationId: uuid('publication_id')
    .notNull()
    .references(() => publications.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  sortOrder: integer('sort_order').notNull(),
  durationSec: integer('duration_sec').default(0).notNull(),
  wordCount: integer('word_count').default(0).notNull(),
  content: text('content').notNull(),
  audioStorageKey: text('audio_storage_key'),
  isPreview: boolean('is_preview').default(false).notNull(),
});

// ---------- OFFERS & REVIEWS ----------
export const offers = pgTable('offers', {
  id: uuid('id').defaultRandom().primaryKey(),
  writerId: uuid('writer_id')
    .notNull()
    .references(() => authorProfiles.id, { onDelete: 'cascade' }),
  publicationId: uuid('publication_id')
    .notNull()
    .references(() => publications.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  discountType: text('discount_type').notNull(), // percent | fixed_usd_cents
  discountValue: integer('discount_value').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  status: text('status').notNull().default('active'),
  redemptionsCount: integer('redemptions_count').default(0).notNull(),
  revenueUsdCents: integer('revenue_usd_cents').default(0).notNull(),
});

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    targetType: text('target_type').notNull(), // book | audiobook | author
    targetId: uuid('target_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    verifiedPurchase: boolean('verified_purchase').default(false).notNull(),
    authorReply: text('author_reply'),
    authorReplyAt: timestamp('author_reply_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uniq_user_target_review').on(t.userId, t.targetType, t.targetId)]
);

// ---------- SUBSCRIPTIONS & FINANCIALS ----------
export const packages = pgTable('packages', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  audience: text('audience').notNull(),
  priceUsdCents: integer('price_usd_cents').notNull(),
  priceKesCents: integer('price_kes_cents').notNull(),
  billingInterval: text('billing_interval').notNull().default('month'),
  trialDays: integer('trial_days').notNull().default(14),
  maxPublications: integer('max_publications').notNull(),
  maxAudiobooks: integer('max_audiobooks').notNull(),
  storageGb: integer('storage_gb').notNull(),
  canRunOffers: boolean('can_run_offers').default(true).notNull(),
  advancedAnalytics: boolean('advanced_analytics').default(false).notNull(),
  featuredEligible: boolean('featured_eligible').default(false).notNull(),
  features: jsonb('features').$type<string[]>().notNull().default([]),
});

export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').defaultRandom().primaryKey(),
  writerId: uuid('writer_id')
    .notNull()
    .references(() => authorProfiles.id, { onDelete: 'cascade' }),
  packageId: uuid('package_id')
    .notNull()
    .references(() => packages.id),
  status: text('status').notNull().default('trial'),
  trialStartedAt: timestamp('trial_started_at', { withTimezone: true }),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
  amountUsdCents: integer('amount_usd_cents').notNull(),
  currency: text('currency').notNull().default('USD'),
});

export const entitlements = pgTable(
  'entitlements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => publications.id, { onDelete: 'cascade' }),
    acquiredVia: text('acquired_via').notNull(), // free | purchase | author_owner
    readingProgress: integer('reading_progress').default(0).notNull(),
    lastChapterIndex: integer('last_chapter_index').default(0).notNull(),
    listeningProgressSec: integer('listening_progress_sec').default(0).notNull(),
    completedReading: boolean('completed_reading').default(false).notNull(),
    completedListening: boolean('completed_listening').default(false).notNull(),
    acquiredAt: timestamp('acquired_at', { withTimezone: true }).defaultNow().notNull(),
    lastActivityAt: timestamp('last_activity_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uniq_user_publication_entitlement').on(t.userId, t.publicationId)]
);

export const purchases = pgTable('purchases', {
  id: uuid('id').defaultRandom().primaryKey(),
  idempotencyKey: text('idempotency_key').unique(),
  reference: text('reference').notNull().unique(),
  userId: uuid('user_id')
    .notNull()
    .references(() => profiles.id),
  publicationId: uuid('publication_id')
    .notNull()
    .references(() => publications.id),
  authorId: uuid('author_id')
    .notNull()
    .references(() => authorProfiles.id),
  currency: text('currency').notNull(),
  paymentMethod: text('payment_method').notNull(),
  grossAmountCents: integer('gross_amount_cents').notNull(),
  discountAmountCents: integer('discount_amount_cents').notNull(),
  netPaidCents: integer('net_paid_cents').notNull(),
  commissionRatePct: numeric('commission_rate_pct', { precision: 5, scale: 2 }).notNull(),
  commissionAmountCents: integer('commission_amount_cents').notNull(),
  writerEarningsCents: integer('writer_earnings_cents').notNull(),
  offerId: uuid('offer_id').references(() => offers.id),
  status: text('status').notNull().default('completed'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const payoutRequests = pgTable('payout_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  writerId: uuid('writer_id')
    .notNull()
    .references(() => authorProfiles.id),
  amountUsdCents: integer('amount_usd_cents').notNull(),
  amountKesCents: integer('amount_kes_cents').notNull(),
  currency: text('currency').notNull(),
  destination: text('destination').notNull(),
  status: text('status').notNull().default('pending'),
  note: text('note'),
  requestedAt: timestamp('requested_at', { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
});

// ---------- READER TOOLS ----------
export const wishlists = pgTable(
  'wishlists',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => publications.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uniq_wishlist').on(t.userId, t.publicationId)]
);

export const authorFollows = pgTable(
  'author_follows',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => authorProfiles.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uniq_follow').on(t.userId, t.authorId)]
);

export const bookmarks = pgTable('bookmarks', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  publicationId: uuid('publication_id')
    .notNull()
    .references(() => publications.id, { onDelete: 'cascade' }),
  chapterIndex: integer('chapter_index').notNull(),
  positionLabel: text('position_label').notNull(),
  type: text('type').notNull(), // ebook | audio
  audioSec: integer('audio_sec'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const readingNotes = pgTable('reading_notes', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  publicationId: uuid('publication_id')
    .notNull()
    .references(() => publications.id, { onDelete: 'cascade' }),
  chapterIndex: integer('chapter_index').notNull(),
  excerpt: text('excerpt').notNull(),
  note: text('note').notNull(),
  color: text('color').notNull().default('peach'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------- ADMINISTRATION ----------
export const moderationReports = pgTable('moderation_reports', {
  id: uuid('id').defaultRandom().primaryKey(),
  type: text('type').notNull(), // review | copyright | publication
  targetId: text('target_id').notNull(),
  targetTitle: text('target_title').notNull(),
  reporterName: text('reporter_name').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('open'),
  resolutionNote: text('resolution_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const supportTickets = pgTable('support_tickets', {
  id: uuid('id').defaultRandom().primaryKey(),
  userName: text('user_name').notNull(),
  userEmail: text('user_email').notNull(),
  topic: text('topic').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('open'),
  reply: text('reply'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull(),
  category: text('category').notNull(),
  targetPath: text('target_path'),
  read: boolean('read').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorId: uuid('actor_id').references(() => profiles.id),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  detail: text('detail').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  email: text('email').primaryKey(),
  subscribedAt: timestamp('subscribed_at', { withTimezone: true }).defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: text('id').primaryKey().default('global'),
  platformName: text('platform_name').notNull().default('AQILI'),
  commissionRatePct: numeric('commission_rate_pct', { precision: 5, scale: 2 }).notNull().default('15'),
  kesPerUsd: numeric('kes_per_usd', { precision: 8, scale: 2 }).notNull().default('129'),
  defaultTrialDays: integer('default_trial_days').notNull().default(14),
  allowPublicUploads: boolean('allow_public_uploads').notNull().default(true),
  offersEnabled: boolean('offers_enabled').notNull().default(true),
  adsEnabled: boolean('ads_enabled').notNull().default(true),
  minSubscribersForAds: integer('min_subscribers_for_ads').notNull().default(1000),
  readerPremiumUsdCents: integer('reader_premium_usd_cents').notNull().default(799),
  readerPremiumKesCents: integer('reader_premium_kes_cents').notNull().default(103071),
  readerPremiumTrialDays: integer('reader_premium_trial_days').notNull().default(7),
  homepageHeroTitle: text('homepage_hero_title').notNull().default('Illuminate Your Mind.'),
  homepageHeroSubtitle: text('homepage_hero_subtitle').notNull().default('Read It. Hear It. Live It.'),
});

export const readerPremiumSubscriptions = pgTable(
  'reader_premium_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('trial'),
    amountUsdCents: integer('amount_usd_cents').notNull().default(0),
    amountKesCents: integer('amount_kes_cents').notNull().default(0),
    currency: text('currency').notNull().default('USD'),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
    provider: text('provider').notNull().default('paystack'),
    providerReference: text('provider_reference'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('idx_reader_premium_user').on(t.userId)]
);

export const adRevenueShareSettings = pgTable(
  'ad_revenue_share_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    writerId: uuid('writer_id')
      .notNull()
      .references(() => authorProfiles.id, { onDelete: 'cascade' }),
    publicationId: uuid('publication_id').references(() => publications.id, { onDelete: 'cascade' }),
    eligible: boolean('eligible').notNull().default(false),
    sharePct: numeric('share_pct', { precision: 5, scale: 2 }).notNull().default('0'),
    eligibleFormats: jsonb('eligible_formats').$type<string[]>().notNull().default([]),
    minimumPayoutUsdCents: integer('minimum_payout_usd_cents').notNull().default(10000),
    reportingPeriod: text('reporting_period').notNull().default('monthly'),
    paymentSchedule: text('payment_schedule').notNull().default('monthly'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('idx_ad_share_writer').on(t.writerId)]
);

export const adRevenueEntries = pgTable(
  'ad_revenue_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => publications.id, { onDelete: 'cascade' }),
    writerId: uuid('writer_id')
      .notNull()
      .references(() => authorProfiles.id, { onDelete: 'cascade' }),
    campaignId: uuid('campaign_id'),
    adFormat: text('ad_format').notNull(),
    grossRevenueUsdCents: integer('gross_revenue_usd_cents').notNull().default(0),
    writerSharePct: numeric('writer_share_pct', { precision: 5, scale: 2 }).notNull().default('0'),
    estimatedWriterEarningsUsdCents: integer('estimated_writer_earnings_usd_cents').notNull().default(0),
    status: text('status').notNull().default('estimated'),
    periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
    periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('idx_ad_revenue_writer').on(t.writerId),
    index('idx_ad_revenue_publication').on(t.publicationId),
  ]
);
