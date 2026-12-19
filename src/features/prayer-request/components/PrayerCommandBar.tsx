import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  Clock,
  EyeOff,
  PenLine,
  Search,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePrayers } from '@/hooks/usePrayers';
import { CATEGORY_TONES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { PrayerCategory } from '@/types/prayer';

const ROTATING_PROMPTS = [
  'Pray for healing and strength for my dad...',
  'Ask for wisdom and calm before our exams...',
  'Lift up a quiet burden anonymously...',
  'Pray for guidance in a new career season...',
  'Stand with a friend facing a hard week...',
] as const;

const CATEGORY_KEYWORDS: ReadonlyArray<{
  category: PrayerCategory;
  terms: readonly string[];
}> = [
  {
    category: 'Health',
    terms: ['heal', 'health', 'sick', 'surgery', 'hospital', 'doctor', 'recover', 'pain', 'mom', 'dad', 'cancer', 'therapy'],
  },
  {
    category: 'Studies',
    terms: ['exam', 'study', 'class', 'school', 'thesis', 'college', 'board', 'pass', 'grade', 'apla', 'quiz'],
  },
  {
    category: 'Work and Career',
    terms: ['job', 'work', 'career', 'interview', 'layoff', 'office', 'boss', 'provision', 'income', 'business'],
  },
  {
    category: 'Family',
    terms: ['family', 'home', 'parents', 'child', 'children', 'kids', 'spouse', 'wife', 'husband', 'move', 'household'],
  },
  {
    category: 'Relationships',
    terms: ['friend', 'relationship', 'marriage', 'forgive', 'reconcil', 'partner', 'dating', 'conflict'],
  },
  {
    category: 'Spiritual Growth',
    terms: ['faith', 'god', 'bible', 'scripture', 'church', 'worship', 'pray', 'discern', 'gratitude', 'thankful', 'praise'],
  },
  {
    category: 'Personal Struggles',
    terms: ['anxious', 'anxiety', 'stress', 'heavy', 'grief', 'lonely', 'tired', 'depress', 'fear', 'doubt', 'peace', 'struggle'],
  },
];

function detectSuggestedCategory(text: string): PrayerCategory {
  const lower = text.toLowerCase();
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.terms.some((term) => lower.includes(term))) {
      return entry.category;
    }
  }
  return 'Others';
}

const QUICK_PILLS: ReadonlyArray<
  | { kind: 'category'; label: string; category: PrayerCategory }
  | { kind: 'anonymous'; label: string }
  | { kind: 'focus'; label: string }
> = [
  { kind: 'category', label: 'Health', category: 'Health' },
  { kind: 'category', label: 'Family', category: 'Family' },
  { kind: 'category', label: 'Studies', category: 'Studies' },
  { kind: 'category', label: 'Work & Career', category: 'Work and Career' },
  { kind: 'anonymous', label: 'Anonymous' },
  { kind: 'focus', label: 'Pause & Pray' },
];

export function PrayerCommandBar() {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { openSubmitDialog, openPrayerFocus, prayers } = usePrayers();

  const [draft, setDraft] = useState('');
  const [isAnonymousMode, setIsAnonymousMode] = useState(false);
  const [promptIndex, setPromptIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  // Lightweight animated typing placeholder (paused when typing or reduced motion)
  useEffect(() => {
    if (prefersReducedMotion || draft.length > 0) {
      return;
    }
    const current = ROTATING_PROMPTS[promptIndex];
    const delay = isDeleting ? 24 : charIndex >= current.length ? 1600 : 46;

    const timer = window.setTimeout(() => {
      if (!isDeleting) {
        if (charIndex < current.length) {
          setCharIndex((prev) => prev + 1);
        } else {
          setIsDeleting(true);
        }
      } else if (charIndex > 0) {
        setCharIndex((prev) => prev - 1);
      } else {
        setIsDeleting(false);
        setPromptIndex((prev) => (prev + 1) % ROTATING_PROMPTS.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion, draft.length, promptIndex, charIndex, isDeleting]);

  const placeholder = prefersReducedMotion
    ? 'Write a prayer request or search the wall...'
    : ROTATING_PROMPTS[promptIndex].slice(0, charIndex) || 'Write a prayer request...';

  const trimmed = draft.trim();
  const suggestedCategory = useMemo(
    () => detectSuggestedCategory(trimmed),
    [trimmed],
  );

  const matchingCount = useMemo(() => {
    if (!trimmed) {
      return 0;
    }
    const q = trimmed.toLowerCase();
    return prayers.filter(
      (p) =>
        p.content.toLowerCase().includes(q) ||
        (p.displayName ?? 'anonymous').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    ).length;
  }, [trimmed, prayers]);

  const handleOpenComposer = () => {
    openSubmitDialog({
      category: trimmed ? suggestedCategory : undefined,
      content: trimmed || undefined,
      isAnonymous: isAnonymousMode,
    });
  };

  const handleSearchWall = () => {
    if (trimmed) {
      navigate(`/wall?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/wall');
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleOpenComposer();
  };

  return (
    <div className="space-y-3">
      <div className="command-glow-ring">
        <form
          onSubmit={handleSubmit}
          className="rounded-[calc(1.125rem-1.5px)] bg-surface/95 p-3 backdrop-blur-md sm:p-4"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <PenLine className="h-4 w-4" aria-hidden="true" />
            </span>

            <label htmlFor="hero-prayer-command" className="sr-only">
              Write a prayer request or search the prayer wall
            </label>
            <input
              id="hero-prayer-command"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={placeholder}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none sm:text-[0.96rem]"
            />

            <button
              type="button"
              aria-pressed={isAnonymousMode}
              onClick={() => setIsAnonymousMode((prev) => !prev)}
              title="Toggle anonymous draft"
              className={cn(
                'hidden shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:inline-flex cursor-pointer',
                isAnonymousMode
                  ? 'border-primary/40 bg-primary-soft text-primary'
                  : 'border-border bg-surface-subtle/60 text-muted-foreground hover:text-foreground',
              )}
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isAnonymousMode ? 'Anonymous' : 'Named'}</span>
            </button>

            <Button
              type="submit"
              size="sm"
              className="btn-tactile-glow h-9 shrink-0 px-3.5"
            >
              <span>Share</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          {/* Live Smart Preview Bar when user types */}
          {trimmed.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Sparkles className="h-3 w-3 text-primary" aria-hidden="true" />
                  Suggested:
                </span>
                <Badge variant={CATEGORY_TONES[suggestedCategory]}>
                  {suggestedCategory}
                </Badge>
                <span className="text-muted-foreground">
                  &middot; {isAnonymousMode ? 'Anonymous' : 'With your name'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSearchWall}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-primary transition-colors hover:bg-primary-soft cursor-pointer"
                >
                  <Search className="h-3 w-3" aria-hidden="true" />
                  <span>
                    Search wall{matchingCount > 0 ? ` (${matchingCount})` : ''}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
              <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                Quick actions:
              </span>
              {QUICK_PILLS.map((pill) => {
                if (pill.kind === 'focus') {
                  return (
                    <button
                      key={pill.label}
                      type="button"
                      disabled={prayers.length === 0}
                      onClick={() => openPrayerFocus({ source: 'wall' })}
                      className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary-soft/65 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary-soft disabled:opacity-50 cursor-pointer"
                    >
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {pill.label}
                    </button>
                  );
                }
                if (pill.kind === 'anonymous') {
                  return (
                    <button
                      key={pill.label}
                      type="button"
                      onClick={() => openSubmitDialog({ isAnonymous: true })}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground/85 transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary cursor-pointer"
                    >
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                      {pill.label}
                    </button>
                  );
                }
                return (
                  <button
                    key={pill.label}
                    type="button"
                    onClick={() => openSubmitDialog(pill.category)}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground/85 transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary cursor-pointer"
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
