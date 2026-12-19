import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Clock, Menu, Plus, X } from 'lucide-react';
import { ChurchLogo } from '@/components/shared/ChurchLogo';
import { Button } from '@/components/ui/button';
import { usePrayers } from '@/hooks/usePrayers';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/wall', label: 'Prayer Wall' },
  { to: '/saved', label: 'Saved Prayers' },
  { to: '/my-prayers', label: 'My Prayers' },
] as const;

const prefetchedRoutes = new Set<string>();

function prefetchRoute(to: string): void {
  if (prefetchedRoutes.has(to)) {
    return;
  }
  prefetchedRoutes.add(to);
  if (to === '/') {
    void import('@/pages/HomePage');
  } else if (to === '/wall') {
    void import('@/pages/PrayerWallPage');
  } else if (to === '/saved') {
    void import('@/pages/SavedPrayersPage');
  } else if (to === '/my-prayers') {
    void import('@/pages/MyPrayersPage');
  }
}

export function Navbar() {
  const {
    savedPrayers,
    prayers,
    activeSlotCount,
    maxActiveSlots,
    openSubmitDialog,
    openPrayerFocus,
  } = usePrayers();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-sm">
      <div className="church-spectrum-bar h-[2px] w-full" aria-hidden="true" />

      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2.5 rounded-lg py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Selah — ICOC East Pasig Prayer Wall home"
        >
          <ChurchLogo size={34} alt="ICOC East Pasig emblem" />
          <div className="min-w-0 leading-tight">
            <span className="block font-serif text-lg font-semibold tracking-tight text-foreground sm:text-[1.2rem]">
              Selah
            </span>
            <span className="hidden truncate text-[11px] font-medium tracking-wide text-muted-foreground sm:block">
              ICOC East Pasig Prayer Wall
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              onMouseEnter={() => prefetchRoute(link.to)}
              onFocus={() => prefetchRoute(link.to)}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'bg-primary-soft text-primary'
                    : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
                )
              }
            >
              {link.to === '/saved' ? (
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              ) : null}
              <span>{link.label}</span>
              {link.to === '/saved' && savedPrayers.length > 0 ? (
                <span
                  aria-label={`${savedPrayers.length} saved`}
                  className="ml-0.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold tabular-nums text-primary-foreground"
                >
                  {savedPrayers.length}
                </span>
              ) : null}
              {link.to === '/my-prayers' && activeSlotCount > 0 ? (
                <span
                  aria-label={`${activeSlotCount} of ${maxActiveSlots} active`}
                  className="ml-0.5 inline-flex h-4.5 items-center justify-center rounded-full bg-surface-subtle px-1.5 text-[10px] font-semibold tabular-nums text-muted-foreground"
                >
                  {activeSlotCount}/{maxActiveSlots}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openPrayerFocus({ source: 'wall' })}
            disabled={prayers.length === 0}
            className="h-9 px-3 text-muted-foreground hover:text-primary"
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            Pause &amp; Pray
          </Button>
          <Button onClick={() => openSubmitDialog()} size="sm" className="btn-tactile-glow h-9 px-4">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Share a Prayer
          </Button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Button
            onClick={() => openSubmitDialog()}
            size="sm"
            className="h-9 px-3 text-xs"
            aria-label="Share a Prayer Request"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Share
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen ? (
          <motion.nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-border bg-surface lg:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              <p className="px-3.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground sm:hidden">
                ICOC East Pasig Prayer Wall
              </p>
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary-soft text-primary'
                        : 'text-foreground hover:bg-surface-subtle',
                    )
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    {link.to === '/saved' ? (
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    ) : null}
                    {link.label}
                  </span>
                  {link.to === '/saved' && savedPrayers.length > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-medium tabular-nums text-primary-foreground">
                      {savedPrayers.length}
                    </span>
                  ) : null}
                  {link.to === '/my-prayers' && activeSlotCount > 0 ? (
                    <span className="inline-flex h-5 items-center justify-center rounded-full bg-surface-subtle px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                      {activeSlotCount}/{maxActiveSlots}
                    </span>
                  ) : null}
                </NavLink>
              ))}
              <button
                type="button"
                disabled={prayers.length === 0}
                onClick={() => {
                  setMobileOpen(false);
                  openPrayerFocus({ source: 'wall' });
                }}
                className="flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium text-primary transition-colors hover:bg-primary-soft disabled:opacity-50 cursor-pointer"
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                Pause &amp; Pray
              </button>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
