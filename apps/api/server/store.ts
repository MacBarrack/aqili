import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_VOTE_PRICE_KES_CENTS,
  DEFAULT_VOTE_PRICE_USD_CENTS,
  type AdCampaign,
  type AdPricingPlan,
  type AuditLog,
  type AuthorProfile,
  type AwardVote,
  type AwardWithResults,
  type Bookmark,
  type CurrencyCode,
  type Entitlement,
  type ModerationReport,
  type MonetizationApplication,
  type NotificationItem,
  type Offer,
  type PackagePlan,
  type PartnerApplication,
  type PayoutRequest,
  type PlatformSettings,
  type Publication,
  type PublicUser,
  type PurchaseRecord,
  type ReadingNote,
  type Review,
  type SubscriptionRecord,
  type SupportTicket,
  type UserRole,
  type WriterAward,
} from '../../../packages/shared/types.ts';

export interface StoredUser extends PublicUser {
  passwordHash: string;
}

export interface AqiliDatabase {
  users: StoredUser[];
  authors: AuthorProfile[];
  publications: Publication[];
  offers: Offer[];
  reviews: Review[];
  packages: PackagePlan[];
  subscriptions: SubscriptionRecord[];
  readerPremiumSubscriptions: {
    id: string;
    userId: string;
    status: 'trial' | 'active' | 'past_due' | 'cancelled' | 'expired';
    amountUsdCents: number;
    amountKesCents: number;
    currency: CurrencyCode;
    trialEndsAt?: string;
    currentPeriodEnd: string;
    provider: 'paystack';
    providerReference?: string;
    cancelledAt?: string;
    createdAt: string;
  }[];
  entitlements: Entitlement[];
  wishlists: { userId: string; publicationId: string; createdAt: string }[];
  follows: { userId: string; authorId: string; createdAt: string }[];
  bookmarks: Bookmark[];
  notes: ReadingNote[];
  purchases: PurchaseRecord[];
  payouts: PayoutRequest[];
  reports: ModerationReport[];
  tickets: SupportTicket[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  newsletter: { email: string; subscribedAt: string }[];
  awards: WriterAward[];
  awardVotes: AwardVote[];
  adPlans: AdPricingPlan[];
  adCampaigns: AdCampaign[];
  monetizationApplications: MonetizationApplication[];
  partnerApplications: PartnerApplication[];
  settings: PlatformSettings;
}

const DATA_DIR = path.resolve(
  process.env.AQILI_STORAGE_DIR?.trim() || path.join(process.cwd(), 'data')
);
const DATA_FILE = path.join(DATA_DIR, 'aqili-store.json');

import {
  hashPassword,
  makeInitials,
  newUuid,
  verifyPassword,
} from './crypto-utils.ts';
import { isPostgresConfigured } from '../database/index.ts';
import {
  getLastPgLoadedAt,
  loadDbFromPostgres,
  syncDbToPostgres,
} from './pg-store.ts';

export { hashPassword, makeInitials, newUuid, verifyPassword };

export function toPublicUser(u: StoredUser): PublicUser {
  const { passwordHash: _ignored, ...rest } = u;
  if (!rest.avatarUrl && u.authorId && dbCache) {
    const linkedAuthor = dbCache.authors.find((a) => a.id === u.authorId);
    if (linkedAuthor?.portraitUrl) {
      rest.avatarUrl = linkedAuthor.portraitUrl;
    }
  }
  return rest;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const daysAhead = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

export function createSeedDatabase(): AqiliDatabase {
  const settings: PlatformSettings = {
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

  const isProd = process.env.NODE_ENV === 'production';
  const users: StoredUser[] = [];
  if (!isProd) {
    users.push(
      {
        id: 'usr_amina',
        email: 'amina@aqili.demo',
        name: 'Amina Ochieng',
        initials: 'AO',
        roles: ['reader', 'writer'],
        status: 'active',
        preferredCurrency: 'KES',
        preferredLanguage: 'English',
        bio: 'Essayist, literary critic, and avid audiobook listener based in Nairobi.',
        authorId: 'auth_amina',
        passwordHash: hashPassword('ReaderPass2026!'),
        createdAt: daysAgo(120),
      },
      {
        id: 'usr_kwame',
        email: 'kwame@aqili.demo',
        name: 'Kwame Mensah',
        initials: 'KM',
        roles: ['reader', 'writer'],
        status: 'active',
        preferredCurrency: 'USD',
        preferredLanguage: 'English',
        bio: 'Author of contemporary African speculative fiction and investigative essays.',
        authorId: 'auth_kwame',
        passwordHash: hashPassword('WriterPass2026!'),
        createdAt: daysAgo(210),
      },
      {
        id: 'usr_halima',
        email: 'halima@aqili.demo',
        name: 'Dr. Halima Yusuf',
        initials: 'HY',
        roles: ['reader', 'writer'],
        status: 'active',
        preferredCurrency: 'USD',
        preferredLanguage: 'English',
        bio: 'Economic historian exploring trade corridors, urban design, and resilient markets.',
        authorId: 'auth_halima',
        passwordHash: hashPassword('AuthorPass2026!'),
        createdAt: daysAgo(180),
      },
      {
        id: 'usr_daniel',
        email: 'daniel@aqili.demo',
        name: 'Daniel Kiprop',
        initials: 'DK',
        roles: ['reader', 'writer'],
        status: 'active',
        preferredCurrency: 'KES',
        preferredLanguage: 'English',
        bio: 'Mountaineer, documentary writer, and audio storyteller capturing East African landscapes.',
        authorId: 'auth_daniel',
        passwordHash: hashPassword('TrailPass2026!'),
        createdAt: daysAgo(155),
      },
      {
        id: 'usr_admin',
        email: 'admin@aqili.demo',
        name: 'Wanjiku Kamau',
        initials: 'WK',
        roles: ['admin', 'super_admin', 'reader'],
        status: 'active',
        preferredCurrency: 'USD',
        preferredLanguage: 'English',
        bio: 'Head of Editorial Operations & Marketplace Governance at AQILI.',
        passwordHash: hashPassword('AdminPass2026!'),
        createdAt: daysAgo(300),
      }
    );
  }

  const authors: AuthorProfile[] = [
    {
      id: 'auth_kwame',
      userId: 'usr_kwame',
      slug: 'kwame-mensah',
      name: 'Kwame Mensah',
      headline: 'Literary & Speculative Novelist',
      bio: 'Kwame Mensah writes atmospheric novels bridging ancestral memory and contemporary urban life across Accra, Nairobi, and London. His works have been serialized in three continents and adapted for immersive audio.',
      location: 'Accra, Ghana',
      initials: 'KM',
      avatarBg: '#8B1E24',
      ratingAvg: 4.9,
      ratingCount: 148,
      followersCount: 1240,
      publicationsCount: 3,
      verified: true,
      website: 'https://aqili.press/authors/kwame-mensah',
    },
    {
      id: 'auth_daniel',
      userId: 'usr_daniel',
      slug: 'daniel-kiprop',
      name: 'Daniel Kiprop',
      headline: 'Documentary Writer & Narrator',
      bio: 'Former alpine guide turned essayist, Daniel documents highland ecology, endurance, and quiet human resilience across the Rift Valley and beyond.',
      location: 'Nanyuki, Kenya',
      initials: 'DK',
      avatarBg: '#3D4B52',
      ratingAvg: 4.8,
      ratingCount: 96,
      followersCount: 830,
      publicationsCount: 2,
      verified: true,
    },
    {
      id: 'auth_halima',
      userId: 'usr_halima',
      slug: 'halima-yusuf',
      name: 'Dr. Halima Yusuf',
      headline: 'Economic Historian & Essayist',
      bio: 'Halima Yusuf studies coastal trade routes, cooperative capital, and the architecture of modern independent publishing. She lectures internationally and hosts long-form audio series.',
      location: 'Mombasa, Kenya',
      initials: 'HY',
      avatarBg: '#4A5533',
      ratingAvg: 4.7,
      ratingCount: 74,
      followersCount: 615,
      publicationsCount: 2,
      verified: true,
    },
    {
      id: 'auth_amina',
      userId: 'usr_amina',
      slug: 'amina-ochieng',
      name: 'Amina Ochieng',
      headline: 'Critic, Designer & Cultural Writer',
      bio: 'Amina writes crisp monographs on visual culture, craft, typography, and digital creative independence. Her debut audio-essay series launched exclusively on AQILI.',
      location: 'Nairobi, Kenya',
      initials: 'AO',
      avatarBg: '#2C6E6A',
      ratingAvg: 4.8,
      ratingCount: 52,
      followersCount: 492,
      publicationsCount: 2,
      verified: true,
    },
  ];

  const publications: Publication[] = [
    {
      id: 'pub_rift',
      slug: 'above-the-rift',
      title: 'Above the Rift',
      subtitle: 'Field notes from high-altitude crossings',
      description: 'An intimate documentary memoir walking the volcanic ridges of Mount Kenya and the Aberdares at first light. Blending crisp field dispatches with quiet meditation on altitude, weather, and solitude.',
      authorId: 'auth_daniel',
      authorName: 'Daniel Kiprop',
      authorSlug: 'daniel-kiprop',
      narratorName: 'Daniel Kiprop',
      category: 'Memoir & Travel',
      categorySlug: 'memoir-travel',
      language: 'English',
      format: 'bundle',
      ebookFormats: ['EPUB', 'PDF'],
      audioFormats: ['MP3', 'M4A'],
      isbn: '978-9966-14-011-2',
      edition: 'First Digital Edition',
      publishedAt: daysAgo(62),
      pages: 268,
      totalDurationSec: 5400,
      coverUrl: '/images/cover_savannah_echoes_1798389409787.jpg',
      coverTheme: { bg: '#374247', fg: '#F4F5F6', accent: '#C65D3B', style: 'minimal' },
      priceUsdCents: 1199,
      priceKesCents: 155000,
      isFree: false,
      status: 'published',
      featuredRank: 1,
      isTrending: true,
      ratingAvg: 4.8,
      ratingCount: 64,
      viewsCount: 3820,
      uniqueVisitors: 2740,
      acquisitionsCount: 412,
      purchasesCount: 412,
      listeningHours: 642,
      createdAt: daysAgo(70),
      updatedAt: daysAgo(12),
      chapters: [
        {
          id: 'ch_rift_1',
          title: 'Chapter 1: Before the Timberline',
          order: 1,
          durationSec: 1240,
          wordCount: 3100,
          isPreview: true,
          toneHz: 196,
          content:
            'At four in the morning the cedar forest smells faintly of damp ash and cold eucalyptus. We lace our boots in silence by the blue ring of a kerosene stove, listening for the wind that always arrives an hour before sunrise on the eastern shoulder.\n\nMountains refuse hurried introductions. You climb not to announce yourself at a ridge, but to slowly strip away the habits of flat ground—the habit of speaking too quickly, the habit of checking clocks instead of cloud edges.\n\nBy the time the bamboo opens into moorland, the mist carries the silver hush of high altitude. Ahead, the granite needles emerge one by one like notes remembered from an older song.',
        },
        {
          id: 'ch_rift_2',
          title: 'Chapter 2: Maps Drawn in Weather',
          order: 2,
          durationSec: 1560,
          wordCount: 3900,
          toneHz: 220,
          content:
            'Every paper map assumes stillness, yet the ridge is a living argument between warm valley air and glacial dusk. My grandfather kept his route directions inside his head as a sequence of water springs and shepherd stones.\n\nWhen we cross the tarn at midday, low hail sweeps across the scree and turns the black basalt glossy. We crouch beneath an overhang of giant lobelia and share salted tea.\n\nTo understand distance up here, stop counting kilometers. Measure effort by the clarity of breath and the generosity of the companions walking behind you.',
        },
        {
          id: 'ch_rift_3',
          title: 'Chapter 3: The Long Descent',
          order: 3,
          durationSec: 2600,
          wordCount: 4200,
          toneHz: 246.9,
          content:
            'Returning to the valley always feels louder than expected. Motorcycle engines climb through red dust, radios drift from iron-roofed shops, and warm rain hits the cabbage terraces.\n\nYet the silence you carry back in your ribs does not evaporate immediately. It sits underneath ordinary conversations like clean granite beneath grass—reminding you what endures when the noise settles.',
        },
      ],
    },
    {
      id: 'pub_crimson',
      slug: 'the-crimson-meridian',
      title: 'The Crimson Meridian',
      subtitle: 'Read the silence between empires',
      description: 'AQILI’s flagship literary release of the season. Set across two decades along a shifting coastal border, Kwame Mensah weaves an unforgettable story of cartographers, radio archivists, and forbidden manuscripts bound in red silk.',
      authorId: 'auth_kwame',
      authorName: 'Kwame Mensah',
      authorSlug: 'kwame-mensah',
      narratorName: 'Tunde Adeyemi',
      category: 'Literary Fiction',
      categorySlug: 'literary-fiction',
      language: 'English',
      format: 'bundle',
      ebookFormats: ['EPUB', 'PDF'],
      audioFormats: ['MP3', 'M4A'],
      isbn: '978-9966-14-088-4',
      edition: 'Annotated Audio + Ebook',
      publishedAt: daysAgo(28),
      pages: 342,
      totalDurationSec: 7380,
      coverUrl: '/images/cover_crimson_horizon_1798389408897.jpg',
      coverTheme: { bg: '#7A0B18', fg: '#FFFFFF', accent: '#C65D3B', style: 'editorial' },
      priceUsdCents: 1499,
      priceKesCents: 193500,
      isFree: false,
      status: 'published',
      featuredRank: 2,
      isTrending: true,
      ratingAvg: 4.9,
      ratingCount: 112,
      viewsCount: 9410,
      uniqueVisitors: 6820,
      acquisitionsCount: 894,
      purchasesCount: 894,
      listeningHours: 1480,
      createdAt: daysAgo(45),
      updatedAt: daysAgo(4),
      chapters: [
        {
          id: 'ch_crim_1',
          title: 'Part I: Letters Folded in Vermilion',
          order: 1,
          durationSec: 1980,
          wordCount: 4400,
          isPreview: true,
          toneHz: 164.8,
          content:
            'Every archive has one drawer nobody opens before noon. In the coastal ministry at Sekondi, it was Drawer Seventeen—lined with oiled cedar and smelling faintly of iron ink and monsoon salt.\n\nWhen Selina unlocked it during the power cut of October 1989, she found no tax ledgers or shipping manifests. Inside lay four linen-wrapped notebooks tied with crimson silk cord, each margin annotated in two distinct handwritings separated by thirty years.\n\nThe first entry was dated the night the lighthouse switched off its northern beam. “A map,” the elder hand began, “is only a polite agreement about what we pretend does not move.”',
        },
        {
          id: 'ch_crim_2',
          title: 'Part II: Night Frequencies',
          order: 2,
          durationSec: 2720,
          wordCount: 5100,
          toneHz: 174.6,
          content:
            'Shortwave listeners learn to read static the way fishermen read swell lines. Between midnight and two, when domestic stations yield to open air, distant broadcasts bounce off the high atmosphere and drop softly into concrete courtyards.\n\nFor seven evenings Selina tuned across the sixty-meter band, comparing the coordinates inked along the notebooks with the stations announcing tide times from Mombasa, Lisbon, and Alexandria.\n\nSomeone else had been reading the meridian before her—leaving subtle pauses where a city name once stood.',
        },
        {
          id: 'ch_crim_3',
          title: 'Part III: The Basalt Ledger',
          order: 3,
          durationSec: 2680,
          wordCount: 4850,
          toneHz: 196,
          content:
            'By the harbor wall, the tide retreats to reveal dark volcanic slabs scored with old mooring grooves. Here, merchants once weighted silk bales with polished red stones before lifting them onto lateen dhows.\n\nSelina understood then why the notebooks had been bound in color rather than number: red survived the damp longer than ink, catching a viewer’s eye even across decades of dust and quiet neglect.',
        },
      ],
    },
    {
      id: 'pub_compass',
      slug: 'quiet-capital',
      title: 'Quiet Capital',
      subtitle: 'Field guides for resilient ventures',
      description: 'Drawing on twelve years of archival fieldwork across East African cooperatives, publishing houses, and maritime guilds, Dr. Halima Yusuf outlines how patient businesses outlast speculative hype.',
      authorId: 'auth_halima',
      authorName: 'Dr. Halima Yusuf',
      authorSlug: 'halima-yusuf',
      narratorName: 'Dr. Halima Yusuf',
      category: 'Business & Economics',
      categorySlug: 'business-economics',
      language: 'English',
      format: 'ebook',
      ebookFormats: ['EPUB', 'PDF'],
      audioFormats: [],
      isbn: '978-9966-14-052-5',
      edition: 'Revised 2026 Edition',
      publishedAt: daysAgo(90),
      pages: 294,
      totalDurationSec: 0,
      coverUrl: '/images/cover_olive_wisdom_1798389409928.jpg',
      coverTheme: { bg: '#475234', fg: '#F4F1E8', accent: '#C8AE6B', style: 'serif' },
      priceUsdCents: 999,
      priceKesCents: 129000,
      isFree: false,
      status: 'published',
      featuredRank: 3,
      isTrending: true,
      ratingAvg: 4.7,
      ratingCount: 58,
      viewsCount: 4210,
      uniqueVisitors: 3110,
      acquisitionsCount: 368,
      purchasesCount: 368,
      listeningHours: 0,
      createdAt: daysAgo(95),
      updatedAt: daysAgo(15),
      chapters: [
        {
          id: 'ch_comp_1',
          title: '1. The Compass Before the Scale',
          order: 1,
          durationSec: 0,
          wordCount: 3400,
          isPreview: true,
          content:
            'Fast growth rewards volume; patient enterprise rewards trust. When we examined forty independent organizations that survived three currency cycles without external rescue, almost every one shared the same unglamorous trait: they knew the exact margin of their smallest product line before expanding into a second.\n\nA compass does not promise a straight road. It protects your bearing when fog swallows the horizon.',
        },
        {
          id: 'ch_comp_2',
          title: '2. Credit Built on Reputation',
          order: 2,
          durationSec: 0,
          wordCount: 3800,
          content:
            'Across Lamu and Zanzibar, timber merchants financed six-month voyages on two signatures and a shared witness. Their default rates were lower than modern unsecured portfolios because social memory operated faster than litigation.\n\nDigital marketplaces can restore that dignity when they reward honest reviews, transparent commissions, and timely payouts.',
        },
      ],
    },
    {
      id: 'pub_arches',
      slug: 'architecture-of-calm',
      title: 'Architecture of Calm',
      subtitle: 'Designing spaces for deep thought',
      description: 'An illustrated monograph and audio walk investigating tactile materials, curved acoustic forms, and daylight proportions in modern cultural spaces, studios, and digital reading rooms.',
      authorId: 'auth_amina',
      authorName: 'Amina Ochieng',
      authorSlug: 'amina-ochieng',
      narratorName: 'Amina Ochieng',
      category: 'Design & Culture',
      categorySlug: 'design-culture',
      language: 'English',
      format: 'audiobook',
      ebookFormats: [],
      audioFormats: ['MP3', 'M4A'],
      edition: 'Studio Binaural Edition',
      publishedAt: daysAgo(18),
      totalDurationSec: 4620,
      coverUrl: '/images/cover_teal_pulse_1798389409679.jpg',
      coverTheme: { bg: '#73B9B3', fg: '#14201F', accent: '#E07A5F', style: 'arch' },
      priceUsdCents: 899,
      priceKesCents: 116000,
      isFree: false,
      status: 'published',
      featuredRank: 4,
      isTrending: true,
      ratingAvg: 4.8,
      ratingCount: 41,
      viewsCount: 3560,
      uniqueVisitors: 2680,
      acquisitionsCount: 289,
      purchasesCount: 289,
      listeningHours: 518,
      createdAt: daysAgo(22),
      updatedAt: daysAgo(2),
      chapters: [
        {
          id: 'ch_arch_1',
          title: 'Episode 1: Softening the Right Angle',
          order: 1,
          durationSec: 1420,
          wordCount: 2900,
          isPreview: true,
          toneHz: 261.6,
          content:
            'Notice what happens to your shoulders when you step beneath an arch. Sharp corners terminate sound abruptly; gentle curves shepherd echoes downward into quiet warmth.\n\nGreat digital products borrow the same wisdom. When navigation breathes, typography stays restrained, and controls respond softly without flashing clutter, the mind stops defending itself and begins reading.',
        },
        {
          id: 'ch_arch_2',
          title: 'Episode 2: The Color of Daylight',
          order: 2,
          durationSec: 1620,
          wordCount: 3150,
          toneHz: 293.7,
          content:
            'Pure white glare exhausts the eye within twenty minutes. Galleries and master printmakers prefer slightly tinted papers—bone, stone, chalk—allowing ink contrast to feel crisp without shouting.\n\nAt dusk, warm amber accents guide focus cleanly across low luminance interfaces.',
        },
        {
          id: 'ch_arch_3',
          title: 'Episode 3: Rooms Without Hurry',
          order: 3,
          durationSec: 1580,
          wordCount: 3000,
          toneHz: 329.6,
          content:
            'Design is the silent host of attention. Whether shaping clay vessels or crafting a reader interface, every omitted ornament makes room for the reader’s own imagination.',
        },
      ],
    },
    {
      id: 'pub_nairobi',
      slug: 'rain-over-kilimani',
      title: 'Rain Over Kilimani',
      subtitle: 'Stories after the evening commute',
      description: 'Twelve interconnected short stories set inside bookshops, rooftop cafés, and late-night matatu stops during Nairobi’s April rains. Warm, luminous, and sharply observed.',
      authorId: 'auth_kwame',
      authorName: 'Kwame Mensah',
      authorSlug: 'kwame-mensah',
      narratorName: 'Njeri Mwangi',
      category: 'Literary Fiction',
      categorySlug: 'literary-fiction',
      language: 'English',
      format: 'bundle',
      ebookFormats: ['EPUB', 'PDF'],
      audioFormats: ['MP3'],
      edition: 'Complete Story Cycle',
      publishedAt: daysAgo(40),
      pages: 214,
      totalDurationSec: 4980,
      coverUrl: '/images/cover_nairobi_midnight_1798389411252.jpg',
      coverTheme: { bg: '#1D2940', fg: '#F7EDE2', accent: '#C65D3B', style: 'editorial' },
      priceUsdCents: 1099,
      priceKesCents: 142000,
      isFree: false,
      status: 'published',
      isTrending: true,
      ratingAvg: 4.9,
      ratingCount: 38,
      viewsCount: 2890,
      uniqueVisitors: 2140,
      acquisitionsCount: 245,
      purchasesCount: 245,
      listeningHours: 390,
      createdAt: daysAgo(50),
      updatedAt: daysAgo(6),
      chapters: [
        {
          id: 'ch_nrb_1',
          title: 'Story 1: The Last Umbrella on Argwings',
          order: 1,
          durationSec: 1620,
          wordCount: 3200,
          isPreview: true,
          toneHz: 220,
          content:
            'By five-thirty the clouds above Ngong Road had dropped low enough to brush the cranes. In the glass lobby, two strangers waited for the same storm to blink first, watching amber headlights smear gold ribbons down the wet tarmac.\n\n“You always carry a paperback in your coat?” she asked.\n“Only in April,” he smiled. “Phones lose signal faster than chapters.”',
        },
        {
          id: 'ch_nrb_2',
          title: 'Story 2: Third-Floor Balcony',
          order: 2,
          durationSec: 1840,
          wordCount: 3500,
          toneHz: 246.9,
          content:
            'Every apartment window in Kilimani tells a different time of night. Some glow with kitchens simmering sukuma wiki, others with late spreadsheets, and one quiet blue lamp belongs to an architect writing poems in the margins of floor plans.',
        },
      ],
    },
    {
      id: 'pub_craft',
      slug: 'notes-on-unhurried-writing',
      title: 'Notes on Unhurried Writing',
      subtitle: 'A free handbook for independent authors',
      description: 'An open-access practical guide covering narrative structure, editorial self-revision, cover direction, audiobook scripting, and building a lasting direct readership without burnout.',
      authorId: 'auth_amina',
      authorName: 'Amina Ochieng',
      authorSlug: 'amina-ochieng',
      category: 'Writing & Craft',
      categorySlug: 'writing-craft',
      language: 'English',
      format: 'ebook',
      ebookFormats: ['EPUB', 'PDF'],
      audioFormats: [],
      edition: 'Open AQILI Monograph',
      publishedAt: daysAgo(75),
      pages: 148,
      coverUrl: '/images/cover_quiet_craft_1798389410709.jpg',
      coverTheme: { bg: '#E6DFD3', fg: '#1F1D1A', accent: '#B85134', style: 'minimal' },
      priceUsdCents: 0,
      priceKesCents: 0,
      isFree: true,
      status: 'published',
      isTrending: false,
      ratingAvg: 4.8,
      ratingCount: 89,
      viewsCount: 5120,
      uniqueVisitors: 4050,
      acquisitionsCount: 1640,
      purchasesCount: 0,
      listeningHours: 0,
      createdAt: daysAgo(80),
      updatedAt: daysAgo(10),
      chapters: [
        {
          id: 'ch_craft_1',
          title: 'On Starting Before Certainty',
          order: 1,
          durationSec: 0,
          wordCount: 2400,
          isPreview: true,
          content:
            'Every durable book begins as an honest notebook filled with imperfect sentences. Resist the temptation to polish paragraph one while chapter twelve remains invisible.\n\nDraft with the door closed, edit with the window open, and read every pivotal page aloud before calling a manuscript finished.',
        },
        {
          id: 'ch_craft_2',
          title: 'Preparing a Manuscript for Audio',
          order: 2,
          durationSec: 0,
          wordCount: 2100,
          content:
            'Written prose forgives long parenthetical clauses; the ear asks for rhythm. Trim redundant signposts, vary sentence lengths naturally, and allow clean breathing spaces between major scene turns.',
        },
      ],
    },
    {
      id: 'pub_free_swahili',
      slug: 'coastal-proverbs-reimagined',
      title: 'Coastal Proverbs Reimagined',
      subtitle: 'Essays on memory, ocean & language',
      description: 'Free anthology translating and reflecting upon timeless Swahili proverbs for a new generation of thinkers, artists, and builders.',
      authorId: 'auth_halima',
      authorName: 'Dr. Halima Yusuf',
      authorSlug: 'halima-yusuf',
      narratorName: 'Rashid Salim',
      category: 'Essays & Philosophy',
      categorySlug: 'essays-philosophy',
      language: 'English / Swahili',
      format: 'bundle',
      ebookFormats: ['EPUB', 'PDF'],
      audioFormats: ['MP3'],
      edition: 'Community Open Edition',
      publishedAt: daysAgo(55),
      pages: 132,
      totalDurationSec: 3200,
      coverTheme: { bg: '#1D1C1A', fg: '#F5EFE6', accent: '#C65D3B', style: 'serif' },
      priceUsdCents: 0,
      priceKesCents: 0,
      isFree: true,
      status: 'published',
      ratingAvg: 4.9,
      ratingCount: 47,
      viewsCount: 2940,
      uniqueVisitors: 2300,
      acquisitionsCount: 1120,
      purchasesCount: 0,
      listeningHours: 298,
      createdAt: daysAgo(60),
      updatedAt: daysAgo(9),
      chapters: [
        {
          id: 'ch_sw_1',
          title: 'Haraka Haraka: On Measured Craft',
          order: 1,
          durationSec: 1600,
          wordCount: 2100,
          isPreview: true,
          toneHz: 220,
          content:
            '“Haraka haraka haina baraka” is rarely a plea for laziness. It is an instruction on integrity: rushing past small structural checks borrows speed from tomorrow’s repairs.\n\nAcross boatyards in Malindi and contemporary design studios alike, patience remains the sharpest competitive edge.',
        },
        {
          id: 'ch_sw_2',
          title: 'Bahari Haigawanywi: Shared Knowledge',
          order: 2,
          durationSec: 1600,
          wordCount: 1950,
          toneHz: 261.6,
          content:
            'No vessel owns the current beneath its hull. Ideas widen when readers gather around them, challenge them in reviews, and carry them into new languages.',
        },
      ],
    },
    {
      id: 'pub_audio_night',
      slug: 'signals-from-the-savannah',
      title: 'Signals from the Savannah',
      subtitle: 'Oral histories in binaural field audio',
      description: 'An intimate four-part audiobook documenting acoustic ecologists, radio hosts, and night-shift engineers working beneath open East African skies.',
      authorId: 'auth_daniel',
      authorName: 'Daniel Kiprop',
      authorSlug: 'daniel-kiprop',
      narratorName: 'Daniel Kiprop',
      category: 'Memoir & Travel',
      categorySlug: 'memoir-travel',
      language: 'English',
      format: 'audiobook',
      ebookFormats: [],
      audioFormats: ['MP3', 'M4A'],
      edition: 'Binaural Audio Original',
      publishedAt: daysAgo(12),
      totalDurationSec: 5100,
      coverTheme: { bg: '#9B3A26', fg: '#FAF5EE', accent: '#C65D3B', style: 'arch' },
      priceUsdCents: 1299,
      priceKesCents: 167500,
      isFree: false,
      status: 'published',
      ratingAvg: 4.7,
      ratingCount: 29,
      viewsCount: 1840,
      uniqueVisitors: 1410,
      acquisitionsCount: 174,
      purchasesCount: 174,
      listeningHours: 286,
      createdAt: daysAgo(18),
      updatedAt: daysAgo(1),
      chapters: [
        {
          id: 'ch_sig_1',
          title: 'Tape 1: Wind Over the Acacia Line',
          order: 1,
          durationSec: 1700,
          wordCount: 2200,
          isPreview: true,
          toneHz: 185,
          content:
            'Microphones hear humility before humans do. When we leave our recorder on a fence post outside Laikipia at dusk, the landscape takes twenty minutes to forget we arrived.',
        },
        {
          id: 'ch_sig_2',
          title: 'Tape 2: Voices on AM 1188',
          order: 2,
          durationSec: 1700,
          wordCount: 2300,
          toneHz: 207.6,
          content:
            'Across rural counties, late-night call-in broadcasts become libraries without walls—trading harvest tips, lullabies, and news of rain arriving from the west.',
        },
      ],
    },
    {
      id: 'pub_free_modern',
      slug: 'independent-mind',
      title: 'The Independent Mind',
      subtitle: 'Essays on focus & deep reading',
      description: 'Short, sharp reflections on reclaiming uninterrupted attention in a fractured digital decade. Free for all AQILI readers.',
      authorId: 'auth_kwame',
      authorName: 'Kwame Mensah',
      authorSlug: 'kwame-mensah',
      category: 'Essays & Philosophy',
      categorySlug: 'essays-philosophy',
      language: 'English',
      format: 'ebook',
      ebookFormats: ['EPUB'],
      audioFormats: [],
      edition: 'Reader Welcome Edition',
      publishedAt: daysAgo(105),
      pages: 96,
      coverTheme: { bg: '#E9EAEF', fg: '#15161A', accent: '#C65D3B', style: 'minimal' },
      priceUsdCents: 0,
      priceKesCents: 0,
      isFree: true,
      status: 'published',
      ratingAvg: 4.6,
      ratingCount: 31,
      viewsCount: 2410,
      uniqueVisitors: 1890,
      acquisitionsCount: 980,
      purchasesCount: 0,
      listeningHours: 0,
      createdAt: daysAgo(110),
      updatedAt: daysAgo(30),
      chapters: [
        {
          id: 'ch_ind_1',
          title: 'Attention Is an Estate',
          order: 1,
          durationSec: 0,
          wordCount: 1900,
          isPreview: true,
          content:
            'Treat your first waking hour like protected land. A book asks for slow presence; a feed asks for reflex. Whichever one you feed first quietly sets the weather for the entire afternoon.',
        },
      ],
    },
    {
      id: 'pub_pending_1',
      slug: 'glass-and-graphite',
      title: 'Glass & Graphite',
      subtitle: 'Contemporary architecture sketches from Dar',
      description: 'A visual monograph submitted for editorial approval examining coastal modernism, perforated concrete breeze-blocks, and shaded courtyards.',
      authorId: 'auth_amina',
      authorName: 'Amina Ochieng',
      authorSlug: 'amina-ochieng',
      category: 'Design & Culture',
      categorySlug: 'design-culture',
      language: 'English',
      format: 'ebook',
      ebookFormats: ['PDF'],
      audioFormats: [],
      edition: 'Submission Draft v1',
      publishedAt: daysAgo(2),
      pages: 186,
      coverTheme: { bg: '#2B3238', fg: '#F4F4F5', accent: '#C65D3B', style: 'editorial' },
      priceUsdCents: 1399,
      priceKesCents: 180500,
      isFree: false,
      status: 'pending_review',
      ratingAvg: 0,
      ratingCount: 0,
      viewsCount: 0,
      uniqueVisitors: 0,
      acquisitionsCount: 0,
      purchasesCount: 0,
      listeningHours: 0,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
      chapters: [
        {
          id: 'ch_gg_1',
          title: 'Introduction: Cooling Without Machines',
          order: 1,
          durationSec: 0,
          wordCount: 2200,
          isPreview: true,
          content:
            'Long before glazed curtain walls dominated urban avenues, masons tuned wall thickness and louver geometry to welcome ocean trade winds through shaded verandas.',
        },
      ],
    },
  ];

  const offers: Offer[] = [
    {
      id: 'off_crimson_launch',
      writerId: 'auth_kwame',
      publicationId: 'pub_crimson',
      publicationTitle: 'The Crimson Meridian',
      title: 'Season Spotlight 25% Off',
      discountType: 'percent',
      discountValue: 25,
      startsAt: daysAgo(7),
      endsAt: daysAhead(14),
      status: 'active',
      redemptionsCount: 142,
      revenueUsdCents: 159608,
    },
    {
      id: 'off_compass_bundle',
      writerId: 'auth_halima',
      publicationId: 'pub_compass',
      publicationTitle: 'Quiet Capital',
      title: 'Reader Week $3 Off',
      discountType: 'fixed_usd_cents',
      discountValue: 300,
      startsAt: daysAgo(3),
      endsAt: daysAhead(10),
      status: 'active',
      redemptionsCount: 48,
      revenueUsdCents: 33552,
    },
    {
      id: 'off_rift_winter',
      writerId: 'auth_daniel',
      publicationId: 'pub_rift',
      publicationTitle: 'Above the Rift',
      title: 'Trail Companion 15% Off',
      discountType: 'percent',
      discountValue: 15,
      startsAt: daysAgo(2),
      endsAt: daysAhead(18),
      status: 'active',
      redemptionsCount: 31,
      revenueUsdCents: 31589,
    },
  ];

  const reviews: Review[] = [
    {
      id: 'rev_1',
      targetType: 'book',
      targetId: 'pub_crimson',
      targetTitle: 'The Crimson Meridian',
      userId: 'usr_amina',
      userName: 'Amina Ochieng',
      userInitials: 'AO',
      rating: 5,
      title: 'Extraordinary prose and atmospheric audio',
      body: 'Switching seamlessly from the serif ebook reader to the chapter audiobook during my evening commute changed how I experience literary fiction.',
      verifiedPurchase: true,
      authorReply: 'Thank you so much, Amina — glad the crimson notebook scenes translated warmly to audio.',
      authorReplyAt: daysAgo(5),
      createdAt: daysAgo(8),
    },
    {
      id: 'rev_2',
      targetType: 'audiobook',
      targetId: 'pub_arches',
      targetTitle: 'Architecture of Calm',
      userId: 'usr_kwame',
      userName: 'Kwame Mensah',
      userInitials: 'KM',
      rating: 5,
      title: 'A soothing masterclass on design restraint',
      body: 'Listened straight through at 1x speed with the sleep timer set before bed. Thoughtful, concise, and wonderfully paced.',
      verifiedPurchase: true,
      createdAt: daysAgo(6),
    },
    {
      id: 'rev_3',
      targetType: 'book',
      targetId: 'pub_compass',
      targetTitle: 'Quiet Capital',
      userId: 'usr_daniel',
      userName: 'Daniel Kiprop',
      userInitials: 'DK',
      rating: 5,
      title: 'Grounded economics without buzzwords',
      body: 'Every chapter feels researched in real markets rather than generic slide decks. Essential reading for independent founders.',
      verifiedPurchase: true,
      createdAt: daysAgo(14),
    },
    {
      id: 'rev_4',
      targetType: 'author',
      targetId: 'auth_kwame',
      targetTitle: 'Kwame Mensah',
      userId: 'usr_amina',
      userName: 'Amina Ochieng',
      userInitials: 'AO',
      rating: 5,
      title: 'Consistent brilliance across novels and essays',
      body: 'One of the most disciplined stylists publishing independently today.',
      verifiedPurchase: true,
      createdAt: daysAgo(10),
    },
  ];

  const packages: PackagePlan[] = [
    {
      id: 'pkg_basic',
      code: 'basic',
      name: 'Basic Writer',
      audience: 'For independent authors launching their first catalog',
      priceUsdCents: 900,
      priceKesCents: 116000,
      billingInterval: 'month',
      trialDays: 14,
      maxPublications: 5,
      maxAudiobooks: 2,
      storageGb: 10,
      canRunOffers: true,
      advancedAnalytics: false,
      featuredEligible: false,
      features: [
        'Up to 5 ebooks (EPUB & PDF)',
        'Up to 2 audiobooks with chapter splitting',
        '10 GB private encrypted media storage',
        'Writer promotions & time-bound offers',
        'Core sales, views & earnings reporting',
        '14-day free trial for new writers',
      ],
    },
    {
      id: 'pkg_premium',
      code: 'premium',
      name: 'Premium Publisher',
      audience: 'For established authors, audio creators & imprints',
      priceUsdCents: 2400,
      priceKesCents: 309500,
      billingInterval: 'month',
      trialDays: 14,
      maxPublications: 50,
      maxAudiobooks: 25,
      storageGb: 120,
      canRunOffers: true,
      advancedAnalytics: true,
      featuredEligible: true,
      features: [
        'Up to 50 ebooks & bundles',
        'Up to 25 full audiobooks (MP3 & M4A)',
        '120 GB protected streaming storage',
        'Priority featured marketplace eligibility',
        'Deep chapter listening & conversion analytics',
        'Automated offer scheduling & reader insights',
      ],
    },
  ];

  const subscriptions: SubscriptionRecord[] = [
    {
      id: 'sub_kwame',
      writerId: 'auth_kwame',
      packageId: 'pkg_premium',
      packageCode: 'premium',
      packageName: 'Premium Publisher',
      status: 'active',
      currentPeriodEnd: daysAhead(22),
      amountUsdCents: 2400,
      currency: 'USD',
    },
    {
      id: 'sub_halima',
      writerId: 'auth_halima',
      packageId: 'pkg_basic',
      packageCode: 'basic',
      packageName: 'Basic Writer',
      status: 'active',
      currentPeriodEnd: daysAhead(16),
      amountUsdCents: 900,
      currency: 'USD',
    },
    {
      id: 'sub_daniel',
      writerId: 'auth_daniel',
      packageId: 'pkg_premium',
      packageCode: 'premium',
      packageName: 'Premium Publisher',
      status: 'active',
      currentPeriodEnd: daysAhead(19),
      amountUsdCents: 2400,
      currency: 'KES',
    },
    {
      id: 'sub_amina',
      writerId: 'auth_amina',
      packageId: 'pkg_basic',
      packageCode: 'basic',
      packageName: 'Basic Writer',
      status: 'trial',
      trialStartedAt: daysAgo(4),
      trialEndsAt: daysAhead(10),
      currentPeriodEnd: daysAhead(10),
      amountUsdCents: 900,
      currency: 'KES',
    },
  ];

  const entitlements: Entitlement[] = [
    {
      id: 'ent_amina_crimson',
      userId: 'usr_amina',
      publicationId: 'pub_crimson',
      acquiredVia: 'purchase',
      purchaseId: 'pur_seed_1',
      formats: 'bundle',
      readingProgress: 42,
      lastChapterIndex: 1,
      listeningProgressSec: 840,
      completedReading: false,
      completedListening: false,
      acquiredAt: daysAgo(15),
      lastActivityAt: daysAgo(1),
    },
    {
      id: 'ent_amina_free',
      userId: 'usr_amina',
      publicationId: 'pub_free_swahili',
      acquiredVia: 'free',
      formats: 'bundle',
      readingProgress: 100,
      lastChapterIndex: 1,
      listeningProgressSec: 3200,
      completedReading: true,
      completedListening: true,
      acquiredAt: daysAgo(30),
      lastActivityAt: daysAgo(5),
    },
    {
      id: 'ent_amina_arches',
      userId: 'usr_amina',
      publicationId: 'pub_arches',
      acquiredVia: 'author_owner',
      formats: 'audiobook',
      readingProgress: 0,
      lastChapterIndex: 0,
      listeningProgressSec: 340,
      completedReading: false,
      completedListening: false,
      acquiredAt: daysAgo(22),
      lastActivityAt: daysAgo(2),
    },
  ];

  const purchases: PurchaseRecord[] = [
    {
      id: 'pur_seed_1',
      reference: 'AQ-2026-1041',
      userId: 'usr_amina',
      userName: 'Amina Ochieng',
      publicationId: 'pub_crimson',
      publicationTitle: 'The Crimson Meridian',
      authorId: 'auth_kwame',
      currency: 'USD',
      paymentMethod: 'mpesa',
      grossAmountCents: 1499,
      discountAmountCents: 375,
      netPaidCents: 1124,
      commissionRatePct: 15,
      commissionAmountCents: 169,
      writerEarningsCents: 955,
      offerId: 'off_crimson_launch',
      status: 'completed',
      createdAt: daysAgo(15),
    },
    {
      id: 'pur_seed_2',
      reference: 'AQ-2026-1042',
      userId: 'usr_daniel',
      userName: 'Daniel Kiprop',
      publicationId: 'pub_compass',
      publicationTitle: 'Quiet Capital',
      authorId: 'auth_halima',
      currency: 'USD',
      paymentMethod: 'card',
      grossAmountCents: 999,
      discountAmountCents: 300,
      netPaidCents: 699,
      commissionRatePct: 15,
      commissionAmountCents: 105,
      writerEarningsCents: 594,
      offerId: 'off_compass_bundle',
      status: 'completed',
      createdAt: daysAgo(14),
    },
    {
      id: 'pur_seed_3',
      reference: 'AQ-2026-1043',
      userId: 'usr_kwame',
      userName: 'Kwame Mensah',
      publicationId: 'pub_arches',
      publicationTitle: 'Architecture of Calm',
      authorId: 'auth_amina',
      currency: 'USD',
      paymentMethod: 'usd_card',
      grossAmountCents: 899,
      discountAmountCents: 0,
      netPaidCents: 899,
      commissionRatePct: 15,
      commissionAmountCents: 135,
      writerEarningsCents: 764,
      status: 'completed',
      createdAt: daysAgo(9),
    },
    {
      id: 'pur_seed_4',
      reference: 'AQ-2026-1044',
      userId: 'usr_halima',
      userName: 'Dr. Halima Yusuf',
      publicationId: 'pub_crimson',
      publicationTitle: 'The Crimson Meridian',
      authorId: 'auth_kwame',
      currency: 'USD',
      paymentMethod: 'card',
      grossAmountCents: 1499,
      discountAmountCents: 0,
      netPaidCents: 1499,
      commissionRatePct: 15,
      commissionAmountCents: 225,
      writerEarningsCents: 1274,
      status: 'completed',
      createdAt: daysAgo(6),
    },
    {
      id: 'pur_seed_5',
      reference: 'AQ-2026-1045',
      userId: 'usr_amina',
      userName: 'Amina Ochieng',
      publicationId: 'pub_rift',
      publicationTitle: 'Above the Rift',
      authorId: 'auth_daniel',
      currency: 'USD',
      paymentMethod: 'mpesa',
      grossAmountCents: 1199,
      discountAmountCents: 180,
      netPaidCents: 1019,
      commissionRatePct: 15,
      commissionAmountCents: 153,
      writerEarningsCents: 866,
      offerId: 'off_rift_winter',
      status: 'completed',
      createdAt: daysAgo(3),
    },
    {
      id: 'pur_seed_6',
      reference: 'AQ-2026-1046',
      userId: 'usr_halima',
      userName: 'Dr. Halima Yusuf',
      publicationId: 'pub_nairobi',
      publicationTitle: 'Rain Over Kilimani',
      authorId: 'auth_kwame',
      currency: 'USD',
      paymentMethod: 'usd_card',
      grossAmountCents: 1099,
      discountAmountCents: 0,
      netPaidCents: 1099,
      commissionRatePct: 15,
      commissionAmountCents: 165,
      writerEarningsCents: 934,
      status: 'completed',
      createdAt: daysAgo(2),
    },
    {
      id: 'pur_seed_7',
      reference: 'AQ-2026-1047',
      userId: 'usr_daniel',
      userName: 'Daniel Kiprop',
      publicationId: 'pub_arches',
      publicationTitle: 'Architecture of Calm',
      authorId: 'auth_amina',
      currency: 'USD',
      paymentMethod: 'mpesa',
      grossAmountCents: 899,
      discountAmountCents: 0,
      netPaidCents: 899,
      commissionRatePct: 15,
      commissionAmountCents: 135,
      writerEarningsCents: 764,
      status: 'completed',
      createdAt: daysAgo(1),
    },
  ];

  const payouts: PayoutRequest[] = [
    {
      id: 'pay_1',
      writerId: 'auth_kwame',
      writerName: 'Kwame Mensah',
      amountUsdCents: 1850,
      amountKesCents: 238650,
      currency: 'USD',
      destination: 'Bank ··· 4419 (USD)',
      status: 'pending',
      requestedAt: daysAgo(1),
    },
    {
      id: 'pay_2',
      writerId: 'auth_amina',
      writerName: 'Amina Ochieng',
      amountUsdCents: 620,
      amountKesCents: 79980,
      currency: 'KES',
      destination: 'M-Pesa +254 712 ••• 890',
      status: 'paid',
      paystackReference: 'PSK-TRF-2026-009412',
      paystackTransferCode: 'TRF_aqili_009412',
      paystackChannel: 'mpesa',
      paystackPaidAt: daysAgo(12),
      processedBy: 'Wanjiku Kamau',
      requestedAt: daysAgo(14),
      processedAt: daysAgo(12),
    },
  ];

  const awards: WriterAward[] = [
    {
      id: 'awd_author_year_2026',
      title: 'Author of the Year 2026',
      category: 'Overall Excellence',
      season: '2026 Season',
      description: 'Celebrating the independent writer whose prose, craft, and reader connection defined the AQILI catalog this year.',
      prizeGiftNote: 'Winner receives cash award, trophy, and global editorial showcase.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      nomineeAuthorIds: ['auth_kwame', 'auth_daniel', 'auth_halima', 'auth_amina'],
      status: 'open',
      closesAt: daysAhead(21),
      createdAt: daysAgo(14),
      updatedAt: daysAgo(2),
    },
    {
      id: 'awd_audio_storyteller_2026',
      title: 'Best Audio Storyteller',
      category: 'Audiobook & Narration',
      season: '2026 Season',
      description: 'Honoring remarkable vocal pacing, atmospheric field sound, and intimate chapter narration across AQILI audiobooks.',
      prizeGiftNote: 'Winner receives studio recording grant and curated gift package.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      nomineeAuthorIds: ['auth_daniel', 'auth_amina', 'auth_kwame'],
      status: 'open',
      closesAt: daysAhead(16),
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
    {
      id: 'awd_emerging_global_2026',
      title: 'Emerging Global Writer',
      category: 'Emerging Writer',
      season: '2026 Season',
      description: 'Dedicated to lifting rising independent authors worldwide with funding, mentorship, and global readership visibility.',
      prizeGiftNote: 'Vote proceeds sponsor publishing grants & gifts for rising voices.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      nomineeAuthorIds: ['auth_amina', 'auth_daniel', 'auth_halima'],
      status: 'open',
      closesAt: daysAhead(25),
      createdAt: daysAgo(8),
      updatedAt: daysAgo(1),
    },
    {
      id: 'awd_fiction_prize_2026',
      title: 'Fiction & Storytelling Prize',
      category: 'Fiction & Storytelling',
      season: '2026 Season',
      description: 'Honoring bold literary fiction, speculative worlds, and unforgettable character-driven narratives.',
      prizeGiftNote: 'Winner receives cash prize, print anthology feature & reader gifts.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      nomineeAuthorIds: ['auth_kwame', 'auth_amina'],
      status: 'open',
      closesAt: daysAhead(18),
      createdAt: daysAgo(7),
      updatedAt: daysAgo(1),
    },
    {
      id: 'awd_nonfiction_essays_2026',
      title: 'Non-Fiction & Essays Award',
      category: 'Non-Fiction & Essays',
      season: '2026 Season',
      description: 'Recognizing fearless essays, economic history, memoir, and documentary writing that illuminates real lives.',
      prizeGiftNote: 'Supports research stipends, gifts & international distribution.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      nomineeAuthorIds: ['auth_halima', 'auth_daniel'],
      status: 'open',
      closesAt: daysAhead(20),
      createdAt: daysAgo(6),
      updatedAt: daysAgo(1),
    },
  ];

  const sv = (id: string, awardId: string, userId: string, authorId: string, votesCount: number, days: number): AwardVote => ({
    id,
    awardId,
    userId,
    authorId,
    votesCount,
    currency: 'USD',
    unitPriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
    amountKesCents: votesCount * DEFAULT_VOTE_PRICE_KES_CENTS,
    unitPriceUsdCents: DEFAULT_VOTE_PRICE_USD_CENTS,
    amountUsdCents: votesCount * DEFAULT_VOTE_PRICE_USD_CENTS,
    paymentMethod: 'seed',
    paymentReference: `SEED-${id.toUpperCase()}`,
    paymentStatus: 'seed',
    createdAt: daysAgo(days),
  });

  const awardVotes: AwardVote[] = [
    sv('av_1', 'awd_author_year_2026', 'seed_voter_1', 'auth_kwame', 5, 8),
    sv('av_2', 'awd_author_year_2026', 'seed_voter_2', 'auth_kwame', 10, 7),
    sv('av_3', 'awd_author_year_2026', 'seed_voter_3', 'auth_kwame', 3, 6),
    sv('av_4', 'awd_author_year_2026', 'seed_voter_4', 'auth_amina', 10, 6),
    sv('av_5', 'awd_author_year_2026', 'seed_voter_5', 'auth_amina', 5, 5),
    sv('av_6', 'awd_author_year_2026', 'seed_voter_6', 'auth_halima', 8, 4),
    sv('av_7', 'awd_author_year_2026', 'seed_voter_7', 'auth_daniel', 6, 3),
    sv('av_8', 'awd_audio_storyteller_2026', 'seed_voter_1', 'auth_daniel', 8, 7),
    sv('av_9', 'awd_audio_storyteller_2026', 'seed_voter_2', 'auth_amina', 5, 5),
    sv('av_10', 'awd_audio_storyteller_2026', 'seed_voter_3', 'auth_kwame', 4, 3),
    sv('av_11', 'awd_emerging_global_2026', 'seed_voter_4', 'auth_amina', 12, 4),
    sv('av_12', 'awd_emerging_global_2026', 'seed_voter_5', 'auth_daniel', 7, 3),
    sv('av_13', 'awd_emerging_global_2026', 'seed_voter_6', 'auth_halima', 6, 2),
    sv('av_14', 'awd_fiction_prize_2026', 'seed_voter_7', 'auth_kwame', 9, 3),
    sv('av_15', 'awd_fiction_prize_2026', 'seed_voter_8', 'auth_amina', 7, 2),
    sv('av_16', 'awd_nonfiction_essays_2026', 'seed_voter_9', 'auth_halima', 11, 2),
    sv('av_17', 'awd_nonfiction_essays_2026', 'seed_voter_10', 'auth_daniel', 6, 1),
  ];

  const reports: ModerationReport[] = [
    {
      id: 'rep_1',
      type: 'publication',
      targetId: 'pub_pending_1',
      targetTitle: 'Glass & Graphite',
      reporterName: 'Editorial Queue',
      reason: 'New ebook submission awaiting metadata & rights review.',
      status: 'open',
      createdAt: daysAgo(2),
    },
    {
      id: 'rep_2',
      type: 'copyright',
      targetId: 'pub_free_modern',
      targetTitle: 'The Independent Mind',
      reporterName: 'Anonymous Claim #109',
      reason: 'Requested confirmation of original anthology reprint permissions.',
      status: 'open',
      createdAt: daysAgo(5),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'not_1',
      userId: 'usr_amina',
      title: 'Welcome to your 14-day Basic trial',
      body: 'Your writer studio trial ends in 10 days. Publish ebooks, audio, and offers anytime.',
      category: 'subscription',
      targetPath: '/writer/subscription',
      read: false,
      createdAt: daysAgo(4),
    },
    {
      id: 'not_2',
      userId: 'usr_amina',
      title: 'New sale: Architecture of Calm',
      body: 'A reader purchased your audiobook edition (+$7.64 net earnings).',
      category: 'sale',
      targetPath: '/writer/earnings',
      read: false,
      createdAt: daysAgo(1),
    },
    {
      id: 'not_3',
      userId: 'usr_admin',
      title: 'Pending publication submission',
      body: 'Glass & Graphite by Amina Ochieng is waiting in moderation review.',
      category: 'moderation',
      targetPath: '/admin/moderation',
      read: false,
      createdAt: daysAgo(2),
    },
    {
      id: 'not_4',
      userId: 'usr_kwame',
      title: 'Payout request received',
      body: 'Your payout request of $18.50 is pending finance review.',
      category: 'payout',
      targetPath: '/writer/earnings',
      read: false,
      createdAt: daysAgo(1),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud_1',
      actorId: 'usr_admin',
      actorName: 'Wanjiku Kamau',
      actorRole: 'super_admin',
      action: 'commission.updated',
      entityType: 'settings',
      entityId: 'global',
      detail: 'Platform commission set to 15% for ebooks, audiobooks, and bundles.',
      createdAt: daysAgo(30),
    },
    {
      id: 'aud_2',
      actorId: 'usr_admin',
      actorName: 'Wanjiku Kamau',
      actorRole: 'super_admin',
      action: 'publication.featured',
      entityType: 'publication',
      entityId: 'pub_crimson',
      detail: 'Assigned The Crimson Meridian to hero showcase position 2.',
      createdAt: daysAgo(25),
    },
    {
      id: 'aud_3',
      actorId: 'usr_admin',
      actorName: 'Wanjiku Kamau',
      actorRole: 'super_admin',
      action: 'payout.paid',
      entityType: 'payout',
      entityId: 'pay_2',
      detail: 'Processed M-Pesa payout of KES 800 ($6.20) to Amina Ochieng.',
      createdAt: daysAgo(12),
    },
  ];

  return {
    users,
    authors,
    publications,
    offers,
    reviews,
    packages,
    subscriptions,
    readerPremiumSubscriptions: [],
    entitlements,
    wishlists: [{ userId: 'usr_amina', publicationId: 'pub_compass', createdAt: daysAgo(3) }],
    follows: [{ userId: 'usr_amina', authorId: 'auth_kwame', createdAt: daysAgo(20) }],
    bookmarks: [
      {
        id: 'bm_1',
        userId: 'usr_amina',
        publicationId: 'pub_crimson',
        chapterIndex: 1,
        positionLabel: 'Part II · Shortwave coordinates',
        type: 'ebook',
        createdAt: daysAgo(2),
      },
    ],
    notes: [
      {
        id: 'note_1',
        userId: 'usr_amina',
        publicationId: 'pub_crimson',
        chapterIndex: 0,
        excerpt: 'A map is only a polite agreement about what we pretend does not move.',
        note: 'Core thesis of the entire opening section.',
        color: 'peach',
        createdAt: daysAgo(4),
      },
    ],
    purchases,
    payouts,
    reports,
    tickets: [],
    notifications,
    auditLogs,
    newsletter: [{ email: 'hello@aqili.press', subscribedAt: daysAgo(40) }],
    awards,
    awardVotes,
    adPlans: [],
    adCampaigns: [],
    monetizationApplications: [],
    partnerApplications: [],
    settings,
  };
}

let dbCache: AqiliDatabase | null = null;
let dbDirty = false;
let loadPromise: Promise<AqiliDatabase> | null = null;
let flushPromise: Promise<void> | null = null;

export function isPostgresStoreMode(): boolean {
  if (process.env.AQILI_STORE_DRIVER === 'json') return false;
  if (process.env.AQILI_STORE_DRIVER === 'postgres') return true;
  return isPostgresConfigured();
}

export async function ensureStoreReady(options: { forceRefresh?: boolean; maxAgeMs?: number } = {}): Promise<AqiliDatabase> {
  if (!isPostgresStoreMode()) {
    return getDb();
  }
  if (flushPromise) {
    await flushPromise;
  }
  const maxAgeMs = options.maxAgeMs ?? 5000;
  const stale = !dbCache || Date.now() - getLastPgLoadedAt() > maxAgeMs;
  if (!options.forceRefresh && !stale && dbCache) {
    return dbCache;
  }
  if (loadPromise) return loadPromise;
  loadPromise = loadDbFromPostgres()
    .then(async (loaded) => {
      dbCache = loaded;
      dbDirty = false;
      try {
        if (ensureBootstrapAdmin(loaded)) {
          dbDirty = true;
          await syncDbToPostgres(loaded);
          dbDirty = false;
        }
      } catch (err) {
        console.warn('[store] Bootstrap admin check skipped:', err instanceof Error ? err.message : err);
      }
      return loaded;
    })
    .finally(() => {
      loadPromise = null;
    });
  return loadPromise;
}

export async function flushDb(): Promise<void> {
  if (!isPostgresStoreMode()) return;
  if (!dbDirty || !dbCache) return;
  if (flushPromise) {
    await flushPromise;
    if (!dbDirty || !dbCache) return;
  }
  const snapshotDb = dbCache;
  dbDirty = false;
  flushPromise = syncDbToPostgres(snapshotDb)
    .catch((err) => {
      dbDirty = true;
      throw err;
    })
    .finally(() => {
      flushPromise = null;
    });
  await flushPromise;
}

export function hasPendingDbWrite(): boolean {
  return dbDirty;
}

export function invalidateDbCache(): void {
  dbCache = null;
  dbDirty = false;
}

function hydrateDbDefaults(db: AqiliDatabase): AqiliDatabase {
  if (!Array.isArray(db.readerPremiumSubscriptions)) {
    db.readerPremiumSubscriptions = [];
  }
  db.settings.readerPremiumUsdCents ??= 799;
  db.settings.readerPremiumKesCents ??= 103071;
  db.settings.readerPremiumTrialDays ??= 7;
  if (!db.settings.votePriceKesCents || db.settings.votePriceKesCents <= 0) {
    db.settings.votePriceKesCents = DEFAULT_VOTE_PRICE_KES_CENTS;
  }
  if (!db.settings.votePriceUsdCents || db.settings.votePriceUsdCents <= 0) {
    db.settings.votePriceUsdCents = DEFAULT_VOTE_PRICE_USD_CENTS;
  }
  const extraAwardDefs: Omit<WriterAward, 'nomineeAuthorIds'>[] = [
    {
      id: 'awd_author_year_2026',
      title: 'Author of the Year 2026',
      category: 'Overall Excellence',
      season: '2026 Season',
      description: 'Celebrating the independent writer whose prose, craft, and reader connection defined the AQILI catalog this year.',
      prizeGiftNote: 'Winner receives cash award, trophy, and global editorial showcase.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      status: 'open',
      closesAt: daysAhead(21),
      createdAt: daysAgo(14),
      updatedAt: daysAgo(2),
    },
    {
      id: 'awd_audio_storyteller_2026',
      title: 'Best Audio Storyteller',
      category: 'Audiobook & Narration',
      season: '2026 Season',
      description: 'Honoring remarkable vocal pacing, atmospheric field sound, and intimate chapter narration across AQILI audiobooks.',
      prizeGiftNote: 'Winner receives studio recording grant and curated gift package.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      status: 'open',
      closesAt: daysAhead(16),
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
    {
      id: 'awd_emerging_global_2026',
      title: 'Emerging Global Writer',
      category: 'Emerging Writer',
      season: '2026 Season',
      description: 'Dedicated to lifting rising independent authors worldwide with funding, mentorship, and global readership visibility.',
      prizeGiftNote: 'Vote proceeds sponsor publishing grants & gifts for rising voices.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      status: 'open',
      closesAt: daysAhead(25),
      createdAt: daysAgo(8),
      updatedAt: daysAgo(1),
    },
    {
      id: 'awd_fiction_prize_2026',
      title: 'Fiction & Storytelling Prize',
      category: 'Fiction & Storytelling',
      season: '2026 Season',
      description: 'Honoring bold literary fiction, speculative worlds, and unforgettable character-driven narratives.',
      prizeGiftNote: 'Winner receives cash prize, print anthology feature & reader gifts.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      status: 'open',
      closesAt: daysAhead(18),
      createdAt: daysAgo(7),
      updatedAt: daysAgo(1),
    },
    {
      id: 'awd_nonfiction_essays_2026',
      title: 'Non-Fiction & Essays Award',
      category: 'Non-Fiction & Essays',
      season: '2026 Season',
      description: 'Recognizing fearless essays, economic history, memoir, and documentary writing that illuminates real lives.',
      prizeGiftNote: 'Supports research stipends, gifts & international distribution.',
      votePriceKesCents: DEFAULT_VOTE_PRICE_KES_CENTS,
      status: 'open',
      closesAt: daysAhead(20),
      createdAt: daysAgo(6),
      updatedAt: daysAgo(1),
    },
  ];
  if (!Array.isArray(db.awards)) {
    db.awards = [];
  }
  const allAuthorIds = db.authors.slice(0, 4).map((a) => a.id);
  for (const def of extraAwardDefs) {
    const existing = db.awards.find((a) => a.id === def.id);
    if (!existing && allAuthorIds.length >= 2) {
      db.awards.push({ ...def, nomineeAuthorIds: allAuthorIds.slice(0, Math.min(allAuthorIds.length, def.id === 'awd_author_year_2026' ? 4 : 3)) });
    } else if (existing) {
      existing.votePriceKesCents ||= DEFAULT_VOTE_PRICE_KES_CENTS;
      existing.votePriceUsdCents ||= DEFAULT_VOTE_PRICE_USD_CENTS;
      existing.prizeGiftNote ||= def.prizeGiftNote;
    }
  }
  if (!Array.isArray(db.awardVotes)) {
    db.awardVotes = [];
  }
  for (const v of db.awardVotes) {
    if (!v.votesCount || v.votesCount < 1) v.votesCount = 1;
    if (!v.unitPriceKesCents || v.unitPriceKesCents <= 0) v.unitPriceKesCents = DEFAULT_VOTE_PRICE_KES_CENTS;
    if (!v.amountKesCents || v.amountKesCents <= 0) v.amountKesCents = v.votesCount * v.unitPriceKesCents;
    if (!v.unitPriceUsdCents || v.unitPriceUsdCents <= 0) v.unitPriceUsdCents = DEFAULT_VOTE_PRICE_USD_CENTS;
    if (!v.amountUsdCents || v.amountUsdCents <= 0) v.amountUsdCents = v.votesCount * v.unitPriceUsdCents;
    if (!v.currency) v.currency = 'USD';
    if (!v.paymentStatus) v.paymentStatus = v.userId.startsWith('seed_') ? 'seed' : 'paid';
    if (!v.paymentMethod) v.paymentMethod = v.userId.startsWith('seed_') ? 'seed' : 'paystack_mpesa';
  }
  for (const pub of db.publications) {
    if (pub.paymentConfirmed === undefined) {
      if (pub.status === 'published' && !pub.isFree && pub.priceUsdCents > 0) {
        pub.paymentConfirmed = true;
        pub.paymentReference ||= `PSK-PUB-${pub.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8)}`;
        pub.paymentConfirmedAt ||= pub.publishedAt;
      } else {
        pub.paymentConfirmed = false;
      }
    }
  }
  for (const py of db.payouts) {
    if (py.status === 'paid' && !py.paystackReference) {
      py.paystackReference = `PSK-TRF-${py.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`;
      py.paystackTransferCode ||= `TRF_aqili_${py.id.replace(/[^a-zA-Z0-9]/g, '')}`;
      py.paystackChannel ||= py.destination.toLowerCase().includes('m-pesa') ? 'mpesa' : 'bank';
      py.paystackPaidAt ||= py.processedAt || py.requestedAt;
      py.processedBy ||= 'Finance Admin';
    }
  }
  if (db.settings.adsEnabled === undefined) {
    db.settings.adsEnabled = true;
  }
  if (!db.settings.minSubscribersForAds || db.settings.minSubscribersForAds < 0) {
    db.settings.minSubscribersForAds = 1000;
  }
  const nowIso = new Date().toISOString();
  const defaultAdPlans: AdPricingPlan[] = [
    {
      id: '00000000-0000-0000-0000-000000000105',
      code: 'starter_monthly',
      name: 'Starter Monthly Spotlight',
      placement: 'Web + Mobile Discover Card',
      description: 'Launch your book, brand, or event across AQILI web and mobile Discover shelves for just $21 per month.',
      durationDays: 30,
      priceUsdCents: 2100,
      priceKesCents: 270900,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: '00000000-0000-0000-0000-000000000104',
      code: 'newsletter_feature',
      name: 'Reader Dispatch Spotlight',
      placement: 'Weekly Email & In-App Digest',
      description: 'Feature your story, launch, or brand inside the curated AQILI reader & writer dispatch sent weekly.',
      durationDays: 30,
      priceUsdCents: 3900,
      priceKesCents: 503100,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: '00000000-0000-0000-0000-000000000102',
      code: 'category_banner',
      name: 'Discover & Mobile Banner',
      placement: 'Web Catalog & Mobile Reader App',
      description: 'High-intent editorial sponsor banner placed inside genre catalogs and the AQILI mobile Reader Discover feed.',
      durationDays: 30,
      priceUsdCents: 4900,
      priceKesCents: 632100,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: '00000000-0000-0000-0000-000000000103',
      code: 'audio_pre_roll',
      name: 'Audiobook Companion Spot',
      placement: 'Audiobook Player Pre-Roll Card',
      description: 'Warm sponsor card displayed alongside audiobook previews for deeply engaged commuters and listeners.',
      durationDays: 30,
      priceUsdCents: 7900,
      priceKesCents: 1019100,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: '00000000-0000-0000-0000-000000000101',
      code: 'homepage_spotlight',
      name: 'Homepage & App Takeover',
      placement: 'Hero Showcase & Featured Rail',
      description: 'Signature top-of-house placement across the AQILI homepage, web Discover shelf, and mobile featured rail.',
      durationDays: 30,
      priceUsdCents: 12900,
      priceKesCents: 1664100,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: '00000000-0000-0000-0000-000000000106',
      code: 'annual_partner_pass',
      name: 'Annual Brand Partner Pass',
      placement: 'Year-Round Web, Mobile & Dispatch',
      description: 'Always-on brand visibility across Discover, Audiobook previews, and quarterly newsletter spotlights for 365 days.',
      durationDays: 365,
      priceUsdCents: 19900,
      priceKesCents: 2567100,
      active: true,
      updatedAt: nowIso,
    },
  ];
  if (!Array.isArray(db.adPlans) || db.adPlans.length === 0) {
    db.adPlans = defaultAdPlans;
  } else {
    for (const def of defaultAdPlans) {
      if (!db.adPlans.some((p) => p.code === def.code)) {
        db.adPlans.push(def);
      }
    }
    db.adPlans.sort((a, b) => a.priceUsdCents - b.priceUsdCents);
  }
  if (!Array.isArray(db.adCampaigns)) {
    db.adCampaigns = [];
  }
  if (!Array.isArray(db.monetizationApplications)) {
    db.monetizationApplications = [];
  }
  if (!Array.isArray(db.partnerApplications)) {
    db.partnerApplications = [];
  }
  for (const pub of db.publications) {
    if (pub.humanAuthoredAttestation === undefined) {
      pub.humanAuthoredAttestation = true;
      pub.humanAuthoredAttestedAt ||= pub.publishedAt;
    }
    if (!pub.humanAuthenticityStatus) {
      pub.humanAuthenticityStatus = pub.status === 'published' ? 'verified_human' : 'pending_review';
    }
    if (!pub.copyrightStatus) {
      pub.copyrightStatus = 'clear';
    }
  }
  return db;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function matchesBootstrapAdminCredentials(email: string, password: string): boolean {
  const configuredEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const configuredPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!configuredEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)) return false;
  if (!configuredPassword || configuredPassword.length < 8) return false;
  const normalizedEmail = email.trim().toLowerCase();
  return (
    timingSafeStringEqual(normalizedEmail, configuredEmail) &&
    timingSafeStringEqual(password, configuredPassword)
  );
}

export function promoteOrCreateBootstrapAdmin(
  db: AqiliDatabase,
  options: { syncPasswordAlways?: boolean } = {}
): boolean {
  const configuredEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const configuredPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (configuredEmail === undefined && configuredPassword === undefined) return false;

  const email = configuredEmail?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set BOOTSTRAP_ADMIN_EMAIL to a valid administrator email address.');
  }
  if (!configuredPassword || configuredPassword.length < 8) {
    throw new Error('Set BOOTSTRAP_ADMIN_PASSWORD to a password with at least 8 characters.');
  }

  const existingUser = db.users.find((user) => user.email.toLowerCase() === email);
  if (existingUser && existingUser.status !== 'active') {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL belongs to an inactive account; restore or replace that account first.');
  }

  const fallbackName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Platform Administrator';
  if (existingUser) {
    let changed = false;
    const wasSuperAdmin = existingUser.roles.includes('super_admin');
    const mergedRoles = Array.from(
      new Set([...existingUser.roles, 'admin', 'super_admin', 'reader'])
    ) as UserRole[];
    if (mergedRoles.length !== existingUser.roles.length) {
      existingUser.roles = mergedRoles;
      changed = true;
    }
    if (!existingUser.name?.trim()) {
      existingUser.name = fallbackName;
      existingUser.initials = makeInitials(fallbackName);
      changed = true;
    }
    const passwordMatches = verifyPassword(configuredPassword, existingUser.passwordHash);
    if ((!wasSuperAdmin || options.syncPasswordAlways) && !passwordMatches) {
      existingUser.passwordHash = hashPassword(configuredPassword);
      changed = true;
    }
    return changed;
  }

  db.users.unshift({
    id: newUuid(),
    email,
    name: fallbackName,
    initials: makeInitials(fallbackName),
    roles: ['admin', 'super_admin', 'reader'],
    status: 'active',
    preferredCurrency: 'USD',
    preferredLanguage: 'English',
    bio: 'Primary AQILI Platform Administrator.',
    passwordHash: hashPassword(configuredPassword),
    createdAt: new Date().toISOString(),
  });
  return true;
}

function ensureBootstrapAdmin(db: AqiliDatabase): boolean {
  return promoteOrCreateBootstrapAdmin(db);
}

export function getDb(): AqiliDatabase {
  if (dbCache) return dbCache;
  if (isPostgresStoreMode()) {
    throw new Error('[store] PostgreSQL store is not initialized yet. Await ensureStoreReady() before handling requests.');
  }
  if (process.env.NODE_ENV === 'production' && process.env.AQILI_STORE_DRIVER !== 'json') {
    throw new Error('DATABASE_URL must be configured in production.');
  }
  let storeExists = fs.existsSync(DATA_FILE);
  try {
    if (storeExists) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      dbCache = hydrateDbDefaults(JSON.parse(raw) as AqiliDatabase);
    }
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[store] Failed reading the persistent application store.', { cause: err });
    }
    console.error('[store] Failed reading store file, recreating seed:', err);
    storeExists = false;
  }
  if (!dbCache) {
    dbCache = hydrateDbDefaults(createSeedDatabase());
  }
  const bootstrapChanged = ensureBootstrapAdmin(dbCache);
  if (!storeExists || bootstrapChanged) saveDb();
  return dbCache;
}

export function buildAwardsWithResults(userId?: string): AwardWithResults[] {
  const db = getDb();
  const defaultKesPrice = db.settings.votePriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS;
  const defaultUsdPrice = db.settings.votePriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS;
  return db.awards.map((award) => {
    const unitKes = award.votePriceKesCents || defaultKesPrice;
    const unitUsd = award.votePriceUsdCents || defaultUsdPrice;
    const votesForAward = db.awardVotes.filter((v) => v.awardId === award.id);
    const totalVotes = votesForAward.reduce((sum, v) => sum + (v.votesCount || 1), 0);
    const totalRaisedKesCents = votesForAward.reduce(
      (sum, v) => sum + (v.amountKesCents || (v.votesCount || 1) * unitKes),
      0
    );
    const totalRaisedUsdCents = votesForAward.reduce(
      (sum, v) => sum + (v.amountUsdCents || (v.votesCount || 1) * unitUsd),
      0
    );
    const nominees = award.nomineeAuthorIds
      .map((authorId) => db.authors.find((a) => a.id === authorId))
      .filter((a): a is AuthorProfile => Boolean(a))
      .map((author) => {
        const authorVotesList = votesForAward.filter((v) => v.authorId === author.id);
        const votes = authorVotesList.reduce((sum, v) => sum + (v.votesCount || 1), 0);
        const amountRaisedKesCents = authorVotesList.reduce(
          (sum, v) => sum + (v.amountKesCents || (v.votesCount || 1) * unitKes),
          0
        );
        const amountRaisedUsdCents = authorVotesList.reduce(
          (sum, v) => sum + (v.amountUsdCents || (v.votesCount || 1) * unitUsd),
          0
        );
        return {
          author,
          votes,
          amountRaisedKesCents,
          amountRaisedUsdCents,
          sharePct: totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0,
          isWinner: award.winnerAuthorId === author.id,
        };
      })
      .sort((a, b) => (b.isWinner ? 1 : 0) - (a.isWinner ? 1 : 0) || b.votes - a.votes);
    const userVotesList = userId ? votesForAward.filter((v) => v.userId === userId) : [];
    const userVotedAuthorId =
      userVotesList.length > 0 ? userVotesList[userVotesList.length - 1].authorId : undefined;
    const userVotesCount = userVotesList.reduce((sum, v) => sum + (v.votesCount || 1), 0);
    const userContributedKesCents = userVotesList.reduce(
      (sum, v) => sum + (v.amountKesCents || (v.votesCount || 1) * unitKes),
      0
    );
    const userContributedUsdCents = userVotesList.reduce(
      (sum, v) => sum + (v.amountUsdCents || (v.votesCount || 1) * unitUsd),
      0
    );
    return {
      ...award,
      votePriceKesCents: unitKes,
      votePriceUsdCents: unitUsd,
      totalVotes,
      totalRaisedKesCents,
      totalRaisedUsdCents,
      nominees,
      userVotedAuthorId,
      userVotesCount,
      userContributedKesCents,
      userContributedUsdCents,
    };
  });
}

export function saveDb(): void {
  if (!dbCache) return;
  if (isPostgresStoreMode()) {
    dbDirty = true;
    return;
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(dbCache, null, 2), 'utf-8');
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('[store] Failed saving store file:', err);
    if (process.env.NODE_ENV === 'production') throw err;
  }
}

export function addAuditLog(
  actor: StoredUser,
  action: string,
  entityType: string,
  entityId: string,
  detail: string
): void {
  const db = getDb();
  db.auditLogs.unshift({
    id: newUuid(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.roles.includes('super_admin') ? 'super_admin' : actor.roles[0],
    action,
    entityType,
    entityId,
    detail,
    createdAt: new Date().toISOString(),
  });
}

export function pushNotification(
  userId: string,
  title: string,
  body: string,
  category: NotificationItem['category'],
  targetPath?: string
): void {
  const db = getDb();
  db.notifications.unshift({
    id: newUuid(),
    userId,
    title,
    body,
    category,
    targetPath,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

export function recomputePublicationStats(pubId: string): void {
  const db = getDb();
  const pub = db.publications.find((p) => p.id === pubId);
  if (!pub) return;
  const relevant = db.reviews.filter(
    (r) => (r.targetType === 'book' || r.targetType === 'audiobook') && r.targetId === pubId
  );
  if (relevant.length === 0) {
    pub.ratingAvg = 0;
    pub.ratingCount = 0;
  } else {
    const sum = relevant.reduce((acc, r) => acc + r.rating, 0);
    pub.ratingAvg = Number((sum / relevant.length).toFixed(1));
    pub.ratingCount = relevant.length;
  }
}

export function recomputeAuthorStats(authorId: string): void {
  const db = getDb();
  const author = db.authors.find((a) => a.id === authorId);
  if (!author) return;
  author.publicationsCount = db.publications.filter(
    (p) => p.authorId === authorId && p.status === 'published'
  ).length;
  author.followersCount = Math.max(
    author.followersCount,
    db.follows.filter((f) => f.authorId === authorId).length
  );
  const relevant = db.reviews.filter((r) => r.targetType === 'author' && r.targetId === authorId);
  if (relevant.length > 0) {
    const sum = relevant.reduce((acc, r) => acc + r.rating, 0);
    author.ratingAvg = Number((sum / relevant.length).toFixed(1));
    author.ratingCount = relevant.length;
  }
}

export function getWriterBalanceUsdCents(writerId: string): {
  grossUsdCents: number;
  discountsUsdCents: number;
  commissionUsdCents: number;
  netEarnedUsdCents: number;
  paidOutUsdCents: number;
  pendingPayoutUsdCents: number;
  availableUsdCents: number;
} {
  const db = getDb();
  const authorPurchases = db.purchases.filter(
    (p) => p.authorId === writerId && p.status === 'completed'
  );
  const toUsd = (cents: number, currency: CurrencyCode) =>
    currency === 'USD' ? cents : Math.round(cents / db.settings.kesPerUsd);

  const grossUsdCents = authorPurchases.reduce((s, p) => s + toUsd(p.grossAmountCents, p.currency), 0);
  const discountsUsdCents = authorPurchases.reduce(
    (s, p) => s + toUsd(p.discountAmountCents, p.currency),
    0
  );
  const commissionUsdCents = authorPurchases.reduce(
    (s, p) => s + toUsd(p.commissionAmountCents, p.currency),
    0
  );
  const netEarnedUsdCents = authorPurchases.reduce(
    (s, p) => s + toUsd(p.writerEarningsCents, p.currency),
    0
  );
  const writerPayouts = db.payouts.filter((py) => py.writerId === writerId);
  const paidOutUsdCents = writerPayouts
    .filter((py) => py.status === 'paid')
    .reduce((s, py) => s + py.amountUsdCents, 0);
  const pendingPayoutUsdCents = writerPayouts
    .filter((py) => py.status === 'pending' || py.status === 'approved')
    .reduce((s, py) => s + py.amountUsdCents, 0);
  const availableUsdCents = Math.max(0, netEarnedUsdCents - paidOutUsdCents - pendingPayoutUsdCents);

  return {
    grossUsdCents,
    discountsUsdCents,
    commissionUsdCents,
    netEarnedUsdCents,
    paidOutUsdCents,
    pendingPayoutUsdCents,
    availableUsdCents,
  };
}

export function isAdminRole(roles: UserRole[]): boolean {
  return roles.some((r) =>
    ['admin', 'super_admin', 'finance_admin', 'content_moderator'].includes(r)
  );
}
