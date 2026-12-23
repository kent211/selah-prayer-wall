import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { KomuniprayLogo } from '@/components/shared/KomuniprayLogo';
import { usePrayers } from '@/hooks/usePrayers';
import { activeStorageMode } from '@/services';

export function Footer() {
  const { openSubmitDialog } = usePrayers();

  return (
    <footer className="mt-16 border-t border-border bg-surface-subtle/60">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1.4fr]">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <KomuniprayLogo size={32} alt="Komunipray emblem" />
              <div className="leading-tight">
                <span className="block font-display text-lg font-bold tracking-[-0.025em] text-foreground">
                  Komunipray
                </span>
                <span className="block text-[11px] font-medium text-muted-foreground">
                  Kumunidad + Pray
                </span>
              </div>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              An open, welcoming prayer wall for everyone. Post what is on your
              heart and lift one another up in quiet care.
            </p>
          </div>

          <div>
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Explore
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:block sm:space-y-2.5">
              <li>
                <Link
                  to="/"
                  className="text-foreground/85 transition-colors hover:text-[#2E7BC7]"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/my-prayers"
                  className="text-foreground/85 transition-colors hover:text-[#2E7BC7]"
                >
                  My Prayers
                </Link>
              </li>
              <li>
                <Link
                  to="/wall"
                  className="text-foreground/85 transition-colors hover:text-[#2E7BC7]"
                >
                  Prayer Wall
                </Link>
              </li>
              <li>
                <Link
                  to="/wall?tab=answered"
                  className="text-foreground/85 transition-colors hover:text-[#2E7BC7]"
                >
                  Answered Prayers
                </Link>
              </li>
              <li>
                <Link
                  to="/saved"
                  className="text-foreground/85 transition-colors hover:text-[#2E7BC7]"
                >
                  Saved Prayers
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openSubmitDialog()}
                  className="text-foreground/85 transition-colors hover:text-[#2E7BC7] cursor-pointer"
                >
                  Post a Prayer
                </button>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#2E7BC7]"
                aria-hidden="true"
              />
              <div className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                <p className="font-semibold text-foreground">
                  Open to Everyone &amp; Privacy-First
                </p>
                <p>
                  Anyone can post or pray here—no account required. Anonymous
                  posts never expose or store your name.
                </p>
                <p>
                  {activeStorageMode === 'supabase'
                    ? 'Synced live across devices with Row Level Security.'
                    : 'Running in local browser preview mode.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} Komunipray &middot; Kumunidad + Pray.</p>
          <p className="font-serif italic">
            &ldquo;Be still, and know that I am God.&rdquo; &mdash; Psalm 46:10
          </p>
        </div>
      </div>
    </footer>
  );
}
