import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  Building2,
  UserCog,
  Users,
  ShoppingBag,
  FileText,
  Layers,
  CreditCard,
  HandCoins,
  BarChart3,
  MessageCircle,
  History,
  ShieldCheck,
  Smartphone,
  LifeBuoy,
  Newspaper,
  ListPlus,
  Percent,
  Tags,
  ArrowRightLeft,
  Printer,
  GalleryHorizontal,
  LogOut,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { PAGE_PERMISSIONS } from '../auth/permissions';
import { NotificationsToggle } from './NotificationsToggle';
import { printerOrderService } from '../services/superAdminService';
import logoArt from '../assets/images/LogoArt.png';
import { useNewOrderAlerts } from '../hooks/useNewOrderAlerts';

interface LayoutProps {
  children: React.ReactNode;
}

type NavIcon = ComponentType<{ className?: string }>;

interface NavItem {
  name: string;
  path: string;
  icon: NavIcon;
}

interface NavGroup {
  id: string;
  label: string;
  icon: NavIcon;
  items: NavItem[];
}

// Standalone links shown above the collapsible groups.
const topLevel: NavItem[] = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
];

const groups: NavGroup[] = [
  {
    id: 'operations',
    label: 'Operations',
    icon: ShoppingBag,
    items: [
      { name: 'Orders', path: '/orders', icon: ShoppingBag },
      { name: 'Quotation Queue', path: '/quotations', icon: FileText },
      { name: 'Printer Sales', path: '/printer-sales', icon: Printer },
      { name: 'Services', path: '/services', icon: Layers },
      { name: 'Product Pricing', path: '/pricing', icon: Tags },
      { name: 'Pricing Migration', path: '/pricing/migration', icon: ArrowRightLeft },
      { name: 'Discounts', path: '/discounts', icon: Percent },
    ],
  },
  {
    id: 'organization',
    label: 'Organization',
    icon: Building2,
    items: [
      { name: 'Branches', path: '/branches', icon: Building2 },
      { name: 'Managers', path: '/managers', icon: UserCog },
      { name: 'Clerks', path: '/clerks', icon: Users },
      { name: 'Clients', path: '/clients', icon: Users },
    ],
  },
  {
    id: 'engagement',
    label: 'Engagement',
    icon: MessageCircle,
    items: [
      { name: 'WhatsApp', path: '/whatsapp', icon: MessageCircle },
      { name: 'Support Tickets', path: '/support', icon: LifeBuoy },
      { name: 'Blog Posts', path: '/blog', icon: Newspaper },
      { name: 'Promo Banners', path: '/promo-banners', icon: GalleryHorizontal },
      { name: 'Waitlist', path: '/waitlist', icon: ListPlus },
    ],
  },
  {
    id: 'admin',
    label: 'Administration',
    icon: ShieldCheck,
    items: [
      { name: 'Service fee', path: '/commission', icon: HandCoins },
      { name: 'Billing', path: '/billing', icon: CreditCard },
      { name: 'Reports', path: '/reports', icon: BarChart3 },
      { name: 'Activity Logs', path: '/activity-logs', icon: History },
      { name: 'Roles & Permissions', path: '/roles', icon: ShieldCheck },
      { name: 'App Updates', path: '/app-updates', icon: Smartphone },
    ],
  },
];

const OPEN_GROUPS_KEY = 'admin-nav-open-groups';

const readStoredOpenGroups = (): string[] | null => {
  try {
    const raw = localStorage.getItem(OPEN_GROUPS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
};

const groupForPath = (pathname: string) =>
  groups.find((g) => g.items.some((item) => pathname.startsWith(item.path)));

export const Layout = ({ children }: LayoutProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, can, superAdmin } = useAuth();
  const canOpen = (path: string) => !PAGE_PERMISSIONS[path] || can(PAGE_PERMISSIONS[path]);
  const visibleTop = topLevel.filter((item) => canOpen(item.path));
  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((item) => canOpen(item.path)) }))
    .filter((g) => g.items.length > 0);

  // Powers the "new order" badge on the Printer Sales tab — kept fresh without
  // requiring ops to open the page to notice a new order came in.
  const { data: printerOrdersData } = useQuery({
    queryKey: ['printer-orders', 'badge', 'PROCESSING'],
    queryFn: () => printerOrderService.getAll({ status: 'PROCESSING', limit: 1 }),
    refetchInterval: 30000,
    enabled: can('marketplace.manage'),
  });
  const newPrinterOrderCount = printerOrdersData?.total ?? 0;
  const ordersNeedingPrice = useNewOrderAlerts(can(['quotes.manage', 'custom_requests.manage']));

  const badgeFor = (path: string) =>
    path === '/printer-sales' ? newPrinterOrderCount : path === '/quotations' ? ordersNeedingPrice : 0;

  // Open groups: restored from storage, and always include the group that owns
  // the current route so the active link is never hidden.
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    const stored = readStoredOpenGroups();
    const initial = new Set(stored ?? groups.map((g) => g.id));
    const active = groupForPath(location.pathname);
    if (active) initial.add(active.id);
    return initial;
  });

  useEffect(() => {
    const active = groupForPath(location.pathname);
    if (active && !openGroups.has(active.id)) {
      setOpenGroups((prev) => new Set(prev).add(active.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify([...openGroups]));
    } catch {
      /* storage unavailable — ignore */
    }
  }, [openGroups]);

  // Below the lg breakpoint the sidebar is a drawer
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // The item whose path is the longest match for the page (so /billing/shops/… lights up Billing)
  const activePath = [...topLevel, ...groups.flatMap((g) => g.items)]
    .map((i) => i.path)
    .filter((p) => location.pathname === p || location.pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];

  const renderLink = (item: NavItem, nested = false) => {
    const isActive = item.path === activePath;
    const Icon = item.icon;
    const badgeCount = badgeFor(item.path);
    return (
      <Link
        key={item.path}
        to={item.path}
        onClick={() => setNavOpen(false)}
        className={`flex items-center gap-2.5 py-2 max-lg:py-3 rounded-xl text-sm font-medium transition-colors ${
          nested ? 'pl-9 pr-3' : 'px-3'
        } ${
          isActive
            ? 'bg-white shadow-ios text-ios-label'
            : 'text-ios-secondary-label hover:bg-black/5'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="flex-1 truncate">{item.name}</span>
        {badgeCount > 0 && <Badge count={badgeCount} />}
      </Link>
    );
  };

  return (
    <div className="h-dvh bg-ios-grouped-bg flex justify-center">
      <div className="w-full max-w-330 flex min-w-0">
        {navOpen && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setNavOpen(false)} />}

        {/* Sidebar */}
        <div
          id="admin-nav"
          className={`w-60 shrink-0 flex flex-col px-5 py-7 max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:w-72 max-lg:max-w-[85vw] max-lg:bg-ios-grouped-bg max-lg:px-4 max-lg:pt-[max(1rem,env(safe-area-inset-top))] max-lg:pb-[max(1rem,env(safe-area-inset-bottom))] max-lg:transition-[translate,visibility] max-lg:duration-200 ${
            navOpen ? 'max-lg:shadow-2xl' : 'max-lg:-translate-x-full max-lg:invisible'
          }`}
        >
          <div className="flex items-center justify-between">
            <img src={logoArt} alt="PrintDecore" className="h-28 max-lg:h-16 w-auto" />
            <button type="button" onClick={() => setNavOpen(false)} aria-label="Close menu" className="lg:hidden w-11 h-11 flex items-center justify-center rounded-full text-ios-secondary-label hover:bg-black/5">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto space-y-6 pr-1">
            <div className="space-y-1">{visibleTop.map((item) => renderLink(item))}</div>

            {visibleGroups.map((group) => {
              const isOpen = openGroups.has(group.id);
              const containsActive = group.items.some((item) => item.path === location.pathname);
              const hiddenBadge = isOpen
                ? 0
                : group.items.reduce((sum, item) => sum + badgeFor(item.path), 0);
              const GroupIcon = group.icon;
              return (
                <div key={group.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className={`flex items-center gap-2.5 w-full px-3 py-2 max-lg:py-3 rounded-xl text-sm font-semibold transition-colors hover:bg-black/5 ${
                      containsActive && !isOpen ? 'text-ios-label' : 'text-ios-secondary-label'
                    }`}
                  >
                    <GroupIcon className="w-4 h-4 shrink-0" />
                    <span className="flex-1 text-left">{group.label}</span>
                    {hiddenBadge > 0 && <Badge count={hiddenBadge} />}
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? '' : '-rotate-90'}`}
                    />
                  </button>

                  {isOpen && (
                    <div className="space-y-1">
                      {group.items.map((item) => renderLink(item, true))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="pt-3 space-y-1">
            {superAdmin && <p className="px-3 pb-1 text-xs text-ios-secondary-label truncate" title={superAdmin.email}>{superAdmin.name}</p>}
            <NotificationsToggle />
            <button
              onClick={handleLogout}
              className="flex items-center gap-2.5 w-full px-3 py-2 max-lg:py-3 rounded-xl text-sm font-medium text-ios-secondary-label hover:bg-black/5 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="lg:hidden shrink-0 flex items-center gap-1 px-2 pt-[env(safe-area-inset-top)] bg-white border-b border-ios-gray5">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Open menu"
              aria-expanded={navOpen}
              aria-controls="admin-nav"
              className="relative w-11 h-12 flex items-center justify-center text-ios-label"
            >
              <Menu className="w-5 h-5" />
              {newPrinterOrderCount + ordersNeedingPrice > 0 && <span className="absolute top-2.5 right-2 w-2 h-2 rounded-full bg-ios-red" />}
            </button>
            <span className="text-sm font-semibold text-ios-label truncate">
              {[...topLevel, ...groups.flatMap((g) => g.items)].find((i) => i.path === activePath)?.name ?? 'Printdecore'}
            </span>
          </header>
          <div className="flex-1 overflow-y-auto">
            <main className="p-4 md:p-6 lg:p-8 lg:pl-4 max-lg:pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</main>
          </div>
        </div>
      </div>
    </div>
  );
};

const Badge = ({ count }: { count: number }) => (
  <span className="min-w-4.5 h-4.5 px-1 flex items-center justify-center rounded-full bg-ios-red text-white text-[10px] font-semibold">
    {count > 99 ? '99+' : count}
  </span>
);
