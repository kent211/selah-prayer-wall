export const PRAYER_CATEGORIES = [
  'Health',
  'Family',
  'Studies',
  'Work and Career',
  'Relationships',
  'Spiritual Growth',
  'Personal Struggles',
  'Others',
] as const;

export type PrayerCategoryConstant = (typeof PRAYER_CATEGORIES)[number];

export type CategoryTone = 'default' | 'leaf' | 'sky' | 'gold';

export interface CategoryMeta {
  value: PrayerCategoryConstant;
  slug: string;
  label: string;
  description: string;
  tone: CategoryTone;
}

export const CATEGORY_METADATA: Record<PrayerCategoryConstant, CategoryMeta> = {
  Health: {
    value: 'Health',
    slug: 'health',
    label: 'Health',
    description: 'Healing, recovery, strength, and peace of mind.',
    tone: 'default',
  },
  Family: {
    value: 'Family',
    slug: 'family',
    label: 'Family',
    description: 'Parents, children, loved ones, and unity at home.',
    tone: 'gold',
  },
  Studies: {
    value: 'Studies',
    slug: 'studies',
    label: 'Studies',
    description: 'Exams, clarity, perseverance, and wisdom in learning.',
    tone: 'sky',
  },
  'Work and Career': {
    value: 'Work and Career',
    slug: 'work-and-career',
    label: 'Work and Career',
    description: 'Job transitions, guidance, provision, and calling.',
    tone: 'leaf',
  },
  Relationships: {
    value: 'Relationships',
    slug: 'relationships',
    label: 'Relationships',
    description: 'Friendships, reconciliation, marriage, and community.',
    tone: 'gold',
  },
  'Spiritual Growth': {
    value: 'Spiritual Growth',
    slug: 'spiritual-growth',
    label: 'Spiritual Growth',
    description: 'Deepening faith, gratitude, discernment, and renewal.',
    tone: 'leaf',
  },
  'Personal Struggles': {
    value: 'Personal Struggles',
    slug: 'personal-struggles',
    label: 'Personal Struggles',
    description: 'Grief, anxiety, seasons of waiting, and inner strength.',
    tone: 'sky',
  },
  Others: {
    value: 'Others',
    slug: 'others',
    label: 'Others',
    description: 'Praise reports, community needs, and general requests.',
    tone: 'default',
  },
};

export const CATEGORY_TONES: Record<PrayerCategoryConstant, CategoryTone> = {
  Health: 'default',
  Family: 'gold',
  Studies: 'sky',
  'Work and Career': 'leaf',
  Relationships: 'gold',
  'Spiritual Growth': 'leaf',
  'Personal Struggles': 'sky',
  Others: 'default',
};

export const ENCOURAGEMENT_OPTIONS = [
  'Praying for peace',
  'Standing with you',
  'Trusting God with you',
  'Lifting you up',
] as const;

export type EncouragementOption = (typeof ENCOURAGEMENT_OPTIONS)[number];

export type VerseTopic = 'Peace' | 'Community' | 'Strength' | 'Gratitude' | 'Hope';

export interface SelahVerse {
  reference: string;
  text: string;
  prompt: string;
  topic: VerseTopic;
}

export const SELAH_VERSES: readonly SelahVerse[] = [
  {
    reference: 'Psalm 46:10',
    text: 'Be still, and know that I am God.',
    prompt: 'Take one slow breath before praying for the next person on your heart.',
    topic: 'Peace',
  },
  {
    reference: 'Philippians 4:6–7',
    text: 'In every situation, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God will guard your hearts and your minds.',
    prompt: 'Turn one worry into a quiet sentence of prayer right now.',
    topic: 'Peace',
  },
  {
    reference: 'Matthew 18:20',
    text: 'For where two or three gather in my name, there am I with them.',
    prompt: 'Even across screens and distance, we gather together in one spirit.',
    topic: 'Community',
  },
  {
    reference: 'Galatians 6:2',
    text: 'Carry each other’s burdens, and in this way you will fulfill the law of Christ.',
    prompt: 'Choose one request on the wall today and carry it with them in prayer.',
    topic: 'Community',
  },
  {
    reference: 'Matthew 11:28',
    text: 'Come to me, all you who are weary and burdened, and I will give you rest.',
    prompt: 'Remember those in our community carrying silent burdens today.',
    topic: 'Strength',
  },
  {
    reference: 'Isaiah 41:10',
    text: 'Do not fear, for I am with you; do not be dismayed, for I am your God. I will strengthen you and help you.',
    prompt: 'Lift up someone stepping into an uncertain week ahead.',
    topic: 'Strength',
  },
  {
    reference: '1 Thessalonians 5:16–18',
    text: 'Rejoice always, pray continually, give thanks in all circumstances.',
    prompt: 'Thank God for one answered prayer you have witnessed this month.',
    topic: 'Gratitude',
  },
  {
    reference: 'Psalm 107:1',
    text: 'Give thanks to the Lord, for he is good; his love endures forever.',
    prompt: 'Visit the Praise Wall and celebrate how prayers have been answered.',
    topic: 'Gratitude',
  },
  {
    reference: 'Romans 12:12',
    text: 'Be joyful in hope, patient in affliction, faithful in prayer.',
    prompt: 'Save a request this week so you can pray for it more than once.',
    topic: 'Hope',
  },
  {
    reference: 'Jeremiah 29:11–12',
    text: 'Then you will call on me and come and pray to me, and I will listen to you.',
    prompt: 'Share what is on your heart openly or anonymously—you are heard.',
    topic: 'Hope',
  },
  {
    reference: 'James 5:16',
    text: 'Pray for each other so that you may be healed. The prayer of a righteous person is powerful and effective.',
    prompt: 'Tap "I’m Praying" on a health or family request right now.',
    topic: 'Community',
  },
  {
    reference: 'Psalm 121:1–2',
    text: 'I lift up my eyes to the mountains—where does my help come from? My help comes from the Lord, the Maker of heaven and earth.',
    prompt: 'Pause by the water for ten quiet seconds and place today in God’s hands.',
    topic: 'Peace',
  },
];

export const REPORT_REASON_OPTIONS = [
  {
    value: 'spam',
    label: 'Spam or promotional link',
    description: 'Unsolicited ads, scams, or unrelated links.',
  },
  {
    value: 'sensitive_personal_info',
    label: 'Private personal details',
    description: 'Phone numbers, addresses, or private information posted publicly.',
  },
  {
    value: 'inappropriate',
    label: 'Inappropriate or disrespectful content',
    description: 'Language or topics unsuitable for our community prayer wall.',
  },
  {
    value: 'harassment',
    label: 'Harassment or harmful content',
    description: 'Targeting, bullying, or potentially harmful statements.',
  },
  {
    value: 'other',
    label: 'Other community concern',
    description: 'Something else our moderators should gently review.',
  },
] as const;

export type ReportReasonValue = (typeof REPORT_REASON_OPTIONS)[number]['value'];

export const MAX_REPORT_DETAILS_LENGTH = 500;
export const REPORT_RATE_LIMIT_MAX_PER_HOUR = 10;

export const MAX_ACTIVE_PRAYERS_PER_DEVICE = 5;
export const MAX_ANSWERED_PRAYERS_PER_DEVICE = 20;
export const PUBLIC_ANSWERED_PRAYERS_LIMIT = 20;
export const MAX_PRAISE_NOTE_LENGTH = 400;

export const MIN_PRAYER_LENGTH = 10;
export const MAX_PRAYER_LENGTH = 1000;
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 60;

export const DUPLICATE_WINDOW_MS = 60_000;
export const RATE_LIMIT_WINDOW_MS = 10 * 60_000;
export const RATE_LIMIT_MAX_SUBMISSIONS = 5;
export const DAILY_RATE_LIMIT_MAX_SUBMISSIONS = 20;

export const STORAGE_KEYS = {
  initialized: 'selah:v1:initialized',
  participantId: 'selah:v1:participant-id',
  deviceId: 'selah:v1:device-id',
  requests: 'selah:v1:requests',
  acknowledgments: 'selah:v1:acknowledgments',
  savedPrayers: 'selah:v1:saved-prayers',
  encouragements: 'selah:v1:encouragements',
  reports: 'selah:v1:reports',
} as const;
