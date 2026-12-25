import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Menu, Plus, X } from 'lucide-react';
import { KomuniprayLogo } from '@/components/shared/KomuniprayLogo';
import { Button } from '@/components/ui/button';
import { usePrayers } from '@/hooks/usePrayers';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/my-prayers', label: 'My Prayers' },
  { to: '/wall', label: 'Prayer Wall' },
  { to: '/saved', label: 'Saved Prayers' },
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
    activeSlotCount,
    maxActiveSlots,
    openSubmitDialog,
  } = usePrayers();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';
  const isHeroOverlay = isHome && !scrolled && !mobileOpen;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-all duration-300',
        isHeroOverlay
          ? 'border-b border-transparent bg-transparent'
          : 'border-b border-border/80 bg-white/88 shadow-[0_2px_18px_-8px_rgb(15_17_19/0.08)] backdrop-blur-md',
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2 rounded-full py-1 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2.5 sm:pr-2"
          aria-label="Komunipray — Community Prayer home"
        >
          <KomuniprayLogo size={36} alt="Komunipray emblem" />
          <div className="min-w-0 leading-tight">
            <span className="block truncate font-display text-base font-bold tracking-[-0.02em] text-[#1D3536] sm:text-[1.12rem]">
              Komunipray
            </span>
          </div>
        </Link>

        <div className="hidden items-center gap-6 lg:flex">
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1"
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
                    'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.875rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isActive
                      ? isHeroOverlay
                        ? 'bg-primary-soft/90 text-[#226B6C] ring-1 ring-[#56AAAA]/20 backdrop-blur-sm'
                        : 'bg-primary-soft text-[#226B6C]'
                      : isHeroOverlay
                        ? 'text-[#1D3536]/80 hover:bg-surface-subtle/90 hover:text-[#1D3536]'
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
                    className="ml-0.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#F785CA] px-1.5 text-[10px] font-semibold tabular-nums text-white"
                  >
                    {savedPrayers.length}
                  </span>
                ) : null}
                {link.to === '/my-prayers' && activeSlotCount > 0 ? (
                  <span
                    aria-label={`${activeSlotCount} of ${maxActiveSlots} active`}
                    className="ml-0.5 inline-flex h-4.5 items-center justify-center rounded-full bg-white/85 px-1.5 text-[10px] font-semibold tabular-nums text-[#226B6C] ring-1 ring-[#56AAAA]/30"
                  >
                    {activeSlotCount}/{maxActiveSlots}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>

          <Button
            onClick={() => openSubmitDialog()}
            size="sm"
            className="btn-tactile-glow h-9 rounded-full bg-[#378A8B] px-4.5 text-xs font-semibold text-white hover:bg-[#2C7273]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Post a Prayer
          </Button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Button
            onClick={() => openSubmitDialog()}
            size="sm"
            className="h-9 rounded-full bg-[#378A8B] px-3.5 text-xs font-semibold text-white hover:bg-[#2C7273]"
            aria-label="Post a Prayer Request"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Post
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={cn(
              'rounded-full',
              isHeroOverlay && 'bg-white/85 text-[#1D3536] ring-1 ring-border/80 backdrop-blur-sm hover:bg-surface-subtle',
            )}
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
            className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-white/95 backdrop-blur-md lg:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary-soft text-[#226B6C]'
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
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F785CA] px-1.5 text-[11px] font-semibold tabular-nums text-white">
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
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
