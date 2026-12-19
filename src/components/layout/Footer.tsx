import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { ChurchLogo } from '@/components/shared/ChurchLogo';
import { usePrayers } from '@/hooks/usePrayers';
import { activeStorageMode } from '@/services';

export function Footer() {
  const { openSubmitDialog, openPrayerFocus, prayers } = usePrayers();

  return (
    <footer className="mt-12 border-t border-border bg-surface-subtle/60">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1.4fr]">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChurchLogo size={32} alt="ICOC East Pasig emblem" />
              <div className="leading-tight">
                <span className="block font-serif text-lg font-semibold text-foreground">
                  Selah
                </span>
                <span className="block text-[11px] font-medium text-muted-foreground">
                  ICOC East Pasig Prayer Wall
                </span>
              </div>
            </Link>
            <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-muted-foreground">
              A place to share. A church family that cares. Pause and lift one
              another up in prayer.
            </p>
          </div>

          <div>
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Explore
            </h2>
            <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:block sm:space-y-2">
              <li>
                <Link to="/" className="text-foreground/85 transition-colors hover:text-primary">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/wall" className="text-foreground/85 transition-colors hover:text-primary">
                  Prayer Wall
                </Link>
              </li>
              <li>
                <Link to="/saved" className="text-foreground/85 transition-colors hover:text-primary">
                  Saved Prayers
                </Link>
              </li>
              <li>
                <Link to="/my-prayers" className="text-foreground/85 transition-colors hover:text-primary">
                  My Prayers
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  disabled={prayers.length === 0}
                  onClick={() => openPrayerFocus({ source: 'wall' })}
                  className="text-foreground/85 transition-colors hover:text-primary disabled:opacity-50 cursor-pointer"
                >
                  Pause &amp; Pray
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openSubmitDialog()}
                  className="text-foreground/85 transition-colors hover:text-primary cursor-pointer"
                >
                  Share a Prayer
                </button>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">
                  Privacy &amp; Data Notice
                </p>
                <p>
                  Public requests are visible to the church community. Anonymous
                  submissions never expose or store your name.
                </p>
                <p>
                  {activeStorageMode === 'supabase'
                    ? 'Connected to ICOC East Pasig’s Supabase database with Row Level Security.'
                    : 'Running in local browser storage prototype mode.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} Selah &middot; ICOC East Pasig Prayer Wall.</p>
          <p className="font-serif italic">
            &ldquo;Be still, and know that I am God.&rdquo; &mdash; Psalm 46:10
          </p>
        </div>
      </div>
    </footer>
  );
}
