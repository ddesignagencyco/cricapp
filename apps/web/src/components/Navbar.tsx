'use client';

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Award,
  Bell,
  Calendar,
  ChevronDown,
  Globe,
  Heart,
  Home,
  Images,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Newspaper,
  PenLine,
  Radio,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Tv,
  Wrench,
  User,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react';
import Logo from './Logo';
import RemoteImage from './RemoteImage';
import EntityAvatar from './EntityAvatar';
import { useTheme } from './ThemeProvider';
import { useAuth } from './AuthProvider';
import { getInitials } from '../utils/helpers';
import { preloadWhenIdle } from '../utils/preloadWhenIdle';

type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
};

const primaryNavItems: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/matches', label: 'Matches', icon: Activity },
  { to: '/streams', label: 'Streams', icon: Radio },
  { to: '/videos', label: 'Videos', icon: Tv },
  { to: '/schedules', label: 'Schedule', icon: Calendar },
  { to: '/psl', label: 'PSL', icon: Trophy },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/predictions', label: 'Predictions', icon: Sparkles },
  { to: '/tools', label: 'Tools', icon: Wrench },
  { to: '/gallery', label: 'Gallery', icon: Images },
];

const secondaryNavItems: NavItem[] = [
  { to: '/teams', label: 'Teams', icon: Shield },
  { to: '/players', label: 'Players', icon: UserRound },
  { to: '/tournaments', label: 'Tournaments', icon: Award },
  { to: '/tours', label: 'Tours', icon: Globe },
  { to: '/authors', label: 'Authors', icon: PenLine },
];

const liveItems: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/matches', label: 'Matches', icon: Activity },
  { to: '/streams', label: 'Streams', icon: Radio },
  { to: '/videos', label: 'Videos', icon: Tv },
  { to: '/schedules', label: 'Schedule', icon: Calendar },
  { to: '/predictions', label: 'Predictions', icon: Sparkles },
];

const exploreItems: NavItem[] = [
  { to: '/teams', label: 'Teams', icon: Shield },
  { to: '/players', label: 'Players', icon: UserRound },
  { to: '/psl', label: 'PSL', icon: Trophy },
  { to: '/tours', label: 'Tours', icon: Globe },
  { to: '/tournaments', label: 'Tournaments', icon: Award },
  { to: '/tools', label: 'Tools', icon: Wrench },
  { to: '/gallery', label: 'Gallery', icon: Images },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/authors', label: 'Authors', icon: PenLine },
];

const navItems = [...liveItems, ...exploreItems];

// Search (services/search + results UI) stays out of the initial bundle, but is
// fetched once the page is idle and on first touch: loading it only on tap made
// the search icon look dead for seconds on slow mobile networks.
const loadSearchBar = () => import('./SearchBar');
const SearchBar = dynamic(loadSearchBar, { ssr: false });

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const menuCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moreCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openMenu = () => {
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    setMenuOpen(true);
  };

  const closeMenuSoon = () => {
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    menuCloseTimer.current = setTimeout(() => setMenuOpen(false), 140);
  };

  const toggleMenu = () => {
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    setMenuOpen((open) => !open);
  };

  const openMore = () => {
    if (moreCloseTimer.current) clearTimeout(moreCloseTimer.current);
    setMoreOpen(true);
  };

  const closeMoreSoon = () => {
    if (moreCloseTimer.current) clearTimeout(moreCloseTimer.current);
    moreCloseTimer.current = setTimeout(() => setMoreOpen(false), 140);
  };
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle, mounted } = useTheme();
  const { user, isAdmin, isSuperAdmin, isEditor, isAuthor, hasEditorialAccess, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setMenuOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => preloadWhenIdle(loadSearchBar), []);

  useEffect(() => {
    const onToggle = () => {
      setMobileOpen((open) => !open);
      setMenuOpen(false);
      setSearchOpen(false);
      setMoreOpen(false);
    };
    window.addEventListener('pcz:toggle-menu', onToggle);
    return () => window.removeEventListener('pcz:toggle-menu', onToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('pcz:menu-state', { detail: mobileOpen }));
  }, [mobileOpen]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMoreOpen(false);
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKeyDown);
      if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    router.push('/');
  };

  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to));
  const displayName = (user?.displayName || user?.username || user?.email || '').trim();

  const closeMobile = () => setMobileOpen(false);

  return (
    <>
    <header className="site-chrome sticky top-0 z-40 h-16 w-full shrink-0 border-b">
      <a
        href="#main-content"
        className="btn-brand fixed left-3 top-3 z-50 -translate-y-20 rounded px-3 py-2 text-sm font-medium focus:translate-y-0"
      >
        Skip to content
      </a>
      <nav className="mx-auto flex h-full max-w-site items-center justify-between px-4 sm:px-6">
        <div className="flex shrink-0 items-center">
          <Logo size="lg" variant="auto" priority />
        </div>

        <div className="hidden items-center justify-center gap-1 xl:gap-2 lg:flex">
          {primaryNavItems.map((item) => (
            <Link
              key={item.to}
              href={item.to}
              aria-current={isActive(item.to) ? 'page' : undefined}
              className={`site-nav-link relative px-2.5 py-1.5 text-sm font-medium transition-colors ${
                isActive(item.to)
                  ? 'text-accent after:absolute after:inset-x-2 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-accent'
                  : 'text-stext hover:text-mtext'
              }`}
            >
              {item.label}
            </Link>
          ))}

          <div
            ref={moreRef}
            className="relative"
            onPointerEnter={(event) => event.pointerType === 'mouse' && openMore()}
            onPointerLeave={(event) => event.pointerType === 'mouse' && closeMoreSoon()}
          >
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className={`site-nav-link relative flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium transition-colors ${
                secondaryNavItems.some((item) => isActive(item.to))
                  ? 'text-accent after:absolute after:inset-x-2 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-accent'
                  : 'text-stext hover:text-mtext'
              }`}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
            >
              More
              <ChevronDown size={14} className={`transition-transform duration-150 ${moreOpen ? 'rotate-180' : ''}`} />
            </button>
            {moreOpen && (
              <div className="absolute right-0 top-full z-50 pt-2">
                <div
                  role="menu"
                  className="elev-overlay w-44 overflow-hidden rounded-md border border-lborder bg-card p-1 shadow-lg"
                >
                  {secondaryNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.to);
                    return (
                      <Link
                        key={item.to}
                        href={item.to}
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-accent/10 text-accent'
                            : 'text-stext hover:bg-[var(--color-row-hover)] hover:text-mtext'
                        }`}
                      >
                        <Icon size={14} />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {mounted ? (
            <button
              type="button"
              onClick={toggle}
              className="site-nav-icon icon-btn h-9 w-9 text-stext"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          ) : (
            <span className="h-9 w-9 shrink-0" aria-hidden="true" />
          )}

          <button
            type="button"
            onPointerDown={() => void loadSearchBar()}
            onClick={() => {
              setSearchOpen((s) => !s);
              setMobileOpen(false);
            }}
            className="site-nav-icon icon-btn h-9 w-9 text-stext"
            aria-label="Search"
          >
            <Search size={18} />
          </button>
          {isAuthenticated && user ? (
            <div
              ref={menuRef}
              className="relative"
              // Hover-to-open is for mouse only: on touch the emulated mouseenter
              // opened the menu and the tap's click toggled it straight shut.
              onPointerEnter={(event) => event.pointerType === 'mouse' && openMenu()}
              onPointerLeave={(event) => event.pointerType === 'mouse' && closeMenuSoon()}
            >
              <button
                type="button"
                onClick={toggleMenu}
                className="site-nav-icon icon-btn h-9 w-9 text-stext"
                aria-label="Account menu"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <User size={18} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full z-50 pt-2">
                <div
                  role="menu"
                  className="elev-overlay z-[60] w-72 overflow-hidden rounded-md border border-lborder bg-elevated"
                >
                  <div className="border-b border-lborder bg-elevated/70 px-3.5 py-3.5">
                    <div className="flex items-center gap-3">
                      <ProfileAvatar name={displayName} src={user.avatarUrl} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-mtext">{user.displayName || user.username}</p>
                        <p className="truncate text-xs text-stext">@{user.username}</p>
                        <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {isSuperAdmin ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[var(--color-brand)] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[var(--color-brand-fg)]">
                          <ShieldCheck size={10} /> Superadmin
                        </span>
                      ) : isAdmin ? (
                        <span className="inline-flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent">
                          <ShieldCheck size={10} /> Admin
                        </span>
                      ) : isEditor ? (
                        <span className="inline-flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent">
                          <PenLine size={10} /> Editor
                        </span>
                      ) : isAuthor ? (
                        <span className="inline-flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent">
                          <PenLine size={10} /> Author
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-stext">
                          Member
                        </span>
                      )}
                      {user.emailVerified && (
                        <span className="inline-flex items-center rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent">
                          Verified
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-1.5">
                    <ProfileMenuLink href="/profile" icon={User} label="Profile" hint="Account details" active={pathname.startsWith('/profile')} />
                    <ProfileMenuLink href="/favorites" icon={Heart} label="Favorites" hint="Saved teams and players" active={pathname.startsWith('/favorites')} />
                    <ProfileMenuLink href="/settings/notifications" icon={Bell} label="Notifications" hint="Alerts and devices" active={pathname.startsWith('/settings/notifications')} />
                    {hasEditorialAccess && (
                      <ProfileMenuLink href="/editorial" icon={PenLine} label="Editorial Studio" hint="Write & manage articles" active={pathname.startsWith('/editorial')} />
                    )}
                    {isAdmin && (
                      <ProfileMenuLink href="/admin" icon={LayoutDashboard} label="CMS Dashboard" hint="Manage the site" active={pathname.startsWith('/admin')} />
                    )}
                  </div>
                  <div className="border-t border-lborder p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm font-semibold text-danger transition-colors hover:bg-danger/10"
                    >
                      <span className="grid h-8 w-8 place-items-center rounded-md bg-danger/10">
                        <LogOut size={15} />
                      </span>
                      Sign out
                    </button>
                  </div>
                </div>
                </div>
              )}
            </div>
          ) : (
            <div
              ref={menuRef}
              className="relative"
              // Hover-to-open is for mouse only: on touch the emulated mouseenter
              // opened the menu and the tap's click toggled it straight shut.
              onPointerEnter={(event) => event.pointerType === 'mouse' && openMenu()}
              onPointerLeave={(event) => event.pointerType === 'mouse' && closeMenuSoon()}
            >
              <button
                type="button"
                onClick={() => {
                  toggleMenu();
                  setMobileOpen(false);
                }}
                className="site-nav-icon icon-btn h-9 w-9 text-stext"
                aria-label="Sign in menu"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <User size={18} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full z-50 pt-2">
                <div
                  role="menu"
                  className="elev-overlay z-[60] w-72 overflow-hidden rounded-md border border-lborder bg-elevated"
                >
                  <div className="border-b border-lborder bg-elevated/70 px-3.5 py-3.5">
                    <p className="text-sm font-semibold text-mtext">Welcome to CriczApp</p>
                    <p className="mt-1 text-xs leading-relaxed text-stext">
                      Sign in to save favorites, comment on matches, and follow live scores.
                    </p>
                  </div>
                  <div className="space-y-1.5 p-2">
                    <Link
                      href="/login"
                      role="menuitem"
                      className="btn-brand flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold"
                      onClick={() => setMenuOpen(false)}
                    >
                      <LogIn size={15} />
                      Sign in
                    </Link>
                    <Link
                      href="/register"
                      role="menuitem"
                      className="flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold text-mtext transition-colors hover:bg-[var(--color-row-hover)]"
                      style={{ border: '1px solid var(--color-lborder)' }}
                      onClick={() => setMenuOpen(false)}
                    >
                      <UserPlus size={15} />
                      Create account
                    </Link>
                  </div>
                  <div className="border-t border-lborder px-3.5 py-2.5">
                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-stext hover:text-accent"
                      onClick={() => setMenuOpen(false)}
                    >
                      Forgot password?
                    </Link>
                  </div>
                </div>
                </div>
              )}
            </div>
          )}

        </div>
      </nav>
    </header>

      {searchOpen && <SearchBar autoFocus onDone={() => setSearchOpen(false)} />}

      {mobileOpen && (
        <>
          <button
            type="button"
            tabIndex={-1}
            className="mobile-drawer-scrim fixed inset-0 z-[90] bg-black/50 lg:hidden"
            aria-label="Close menu"
            onClick={closeMobile}
          />
          <div
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Browse"
            className="mobile-drawer fixed inset-y-0 right-0 z-[95] flex w-[min(20rem,86vw)] flex-col border-l border-lborder bg-primary text-mtext shadow-2xl lg:hidden"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-lborder px-4">
              <Logo size="md" variant="auto" />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  autoFocus
                  onClick={closeMobile}
                  className="grid h-9 w-9 place-items-center rounded-md text-stext hover:bg-[var(--color-row-hover)] hover:text-mtext"
                  aria-label="Close menu"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
              <MobileSection label="Live">
                {liveItems.map((item) => (
                  <MobileNavLink key={item.to} item={item} active={isActive(item.to)} />
                ))}
              </MobileSection>

              <MobileSection label="Explore">
                {exploreItems.map((item) => (
                  <MobileNavLink key={item.to} item={item} active={isActive(item.to)} />
                ))}
              </MobileSection>


            </div>
          </div>
        </>
      )}
    </>
  );
}

function ProfileAvatar({
  name,
  src,
  size,
}: {
  name: string;
  src?: string | null;
  size: number;
}) {
  if (src) {
    return (
      <RemoteImage
        src={src}
        alt={name}
        width={size}
        height={size}
        className="avatar-3d shrink-0 rounded-full bg-entity-avatar object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <EntityAvatar
      className="text-xs font-bold"
      style={{ width: size, height: size }}
    >
      {getInitials(name)}
    </EntityAvatar>
  );
}

function ProfileMenuLink({
  href,
  icon: Icon,
  label,
  hint,
  active,
}: {
  href: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  label: string;
  hint: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-md px-2.5 py-2 transition-colors ${
        active
          ? 'text-accent after:absolute after:inset-x-2.5 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-accent'
          : 'text-mtext hover:bg-[var(--color-row-hover)]'
      }`}
    >
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${
          active ? 'bg-accent/15 text-accent' : 'bg-elevated text-stext'
        }`}
      >
        <Icon size={15} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className={`block text-xs font-medium ${active ? 'text-accent' : 'text-muted-foreground'}`}>{hint}</span>
      </span>
    </Link>
  );
}

function MobileSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="mb-5 last:mb-0">
      <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-stext">{label}</p>
      <div className="mt-2 space-y-0.5">{children}</div>
    </section>
  );
}

function MobileNavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.to}
      aria-current={active ? 'page' : undefined}
      // `relative` is required: the active bar is an `after:` pseudo-element,
      // and without a positioned ancestor it resolves against the nearest positioned
      // ancestor (the menu panel), so it stretched a full-width blue rule across the
      // sheet instead of sitting beside this one row.
      className={`relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors ${
        active
          ? 'bg-accent/10 text-accent after:absolute after:inset-y-2 after:left-0 after:w-1 after:rounded-r-full after:bg-accent'
          : 'text-mtext hover:bg-[var(--color-row-hover)]'
      }`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${
          active ? 'bg-accent/15 text-accent' : 'bg-secondary text-stext'
        }`}
      >
        <Icon size={16} />
      </span>
      {item.label}
    </Link>
  );
}
