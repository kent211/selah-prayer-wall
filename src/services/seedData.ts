import type {
  PrayerAcknowledgment,
  PrayerEncouragement,
  PrayerRequest,
} from '@/types/prayer';

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export interface SeedPayload {
  requests: PrayerRequest[];
  acknowledgments: PrayerAcknowledgment[];
  encouragements: PrayerEncouragement[];
}

/**
 * Initial sample church community requests spanning 6 of the 8 categories.
 * "Relationships" and "Others" intentionally start empty so empty-filter states
 * can be experienced naturally.
 *
 * Acknowledgment and encouragement counts are backed by individual records from
 * distinct synthetic participant IDs so counts and toggle logic match.
 */
export function buildSeedData(): SeedPayload {
  const requests: PrayerRequest[] = [
    {
      id: 'seed-prayer-1',
      displayName: 'Hannah M.',
      isAnonymous: false,
      category: 'Health',
      status: 'active',
      content:
        'My dad starts physical therapy next week after his knee replacement. Please pray for steady healing, patience on difficult days, and wisdom for his care team. We are deeply grateful for how smoothly the surgery went and for the church meals dropped off this week.',
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
    },
    {
      id: 'seed-prayer-2',
      displayName: null,
      isAnonymous: true,
      category: 'Personal Struggles',
      status: 'active',
      content:
        'I have been carrying a quiet heaviness and anxiety about the months ahead. Some mornings feel hard to begin. Asking our church family to pray for peace that slows my racing thoughts and reminds me I do not have to hold everything together on my own.',
      createdAt: hoursAgo(7),
      updatedAt: hoursAgo(7),
    },
    {
      id: 'seed-prayer-3',
      displayName: 'Daniel',
      isAnonymous: false,
      category: 'Studies',
      status: 'active',
      content:
        'Final board exams are two weeks away. I have put in the hours, and now I am praying for rest, clarity of mind, and calm focus—especially when self-doubt creeps in late at night.',
      createdAt: hoursAgo(19),
      updatedAt: hoursAgo(19),
    },
    {
      id: 'seed-prayer-4',
      displayName: 'Grace & Eli',
      isAnonymous: false,
      category: 'Family',
      status: 'active',
      content:
        'Our family is preparing to move closer to our aging parents this spring. Please pray for unity as we make practical decisions, smooth timing with housing, and strength for this new season together.',
      createdAt: hoursAgo(34),
      updatedAt: hoursAgo(34),
    },
    {
      id: 'seed-prayer-5',
      displayName: 'Marcus',
      isAnonymous: false,
      category: 'Work and Career',
      status: 'active',
      content:
        'After a sudden layoff last month, I am interviewing for two roles that both feel meaningful in different ways. Praying for discernment, open doors, and steady provision for our household while we wait.',
      createdAt: hoursAgo(58),
      updatedAt: hoursAgo(58),
    },
    {
      id: 'seed-prayer-6',
      displayName: null,
      isAnonymous: true,
      category: 'Spiritual Growth',
      status: 'active',
      content:
        'I want to rebuild a quieter, more honest rhythm of prayer each morning instead of rushing straight into my phone and to-do list. Please pray for a sincere heart and consistency one small step at a time.',
      createdAt: hoursAgo(86),
      updatedAt: hoursAgo(86),
    },
  ];

  const seedCounts: Record<string, number> = {
    'seed-prayer-1': 14,
    'seed-prayer-2': 23,
    'seed-prayer-3': 9,
    'seed-prayer-4': 11,
    'seed-prayer-5': 17,
    'seed-prayer-6': 8,
  };

  const acknowledgments: PrayerAcknowledgment[] = [];

  for (const request of requests) {
    const count = seedCounts[request.id] ?? 0;
    const baseTime = new Date(request.createdAt).getTime();
    for (let i = 0; i < count; i += 1) {
      acknowledgments.push({
        id: `seed-ack-${request.id}-${i + 1}`,
        prayerRequestId: request.id,
        participantId: `seed-member-${i + 1}`,
        createdAt: new Date(baseTime + (i + 1) * 10 * 60 * 1000).toISOString(),
      });
    }
  }

  const encouragements: PrayerEncouragement[] = [
    {
      id: 'seed-enc-1',
      prayerRequestId: 'seed-prayer-1',
      participantId: 'seed-member-1',
      message: 'Lifting you up',
      createdAt: hoursAgo(1.5),
    },
    {
      id: 'seed-enc-2',
      prayerRequestId: 'seed-prayer-1',
      participantId: 'seed-member-2',
      message: 'Standing with you',
      createdAt: hoursAgo(1),
    },
    {
      id: 'seed-enc-3',
      prayerRequestId: 'seed-prayer-2',
      participantId: 'seed-member-3',
      message: 'Praying for peace',
      createdAt: hoursAgo(5),
    },
    {
      id: 'seed-enc-4',
      prayerRequestId: 'seed-prayer-2',
      participantId: 'seed-member-4',
      message: 'Standing with you',
      createdAt: hoursAgo(4),
    },
    {
      id: 'seed-enc-5',
      prayerRequestId: 'seed-prayer-5',
      participantId: 'seed-member-5',
      message: 'Trusting God with you',
      createdAt: hoursAgo(40),
    },
    {
      id: 'seed-enc-6',
      prayerRequestId: 'seed-prayer-4',
      participantId: 'seed-member-6',
      message: 'Praying for peace',
      createdAt: hoursAgo(22),
    },
  ];

  return { requests, acknowledgments, encouragements };
}
