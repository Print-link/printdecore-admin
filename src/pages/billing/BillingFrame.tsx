import { useEffect, useRef, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Layout } from '../../components/Layout';
import { PageHeader } from '../../components/ui/PageHeader';

const TABS = [
  { to: '/billing', label: 'Overview', end: true },
  { to: '/billing/shops', label: 'Shops' },
  { to: '/billing/usage', label: 'Feature usage' },
  { to: '/billing/plans', label: 'Plans' },
  { to: '/billing/activity', label: 'Activity' },
  { to: '/billing/settings', label: 'Settings' },
];

/** Every billing page: the header, then a row of tabs */
export const BillingFrame = ({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) => {
  // On a phone the tabs scroll sideways: bring the open one into view
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = tabs.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current=page]');
    if (nav && active) nav.scrollLeft = active.offsetLeft - nav.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, []);
  return (
  <Layout>
    <div>
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
      <nav ref={tabs} aria-label="Billing" className="-mt-1 mb-5 flex gap-1 overflow-x-auto border-b border-ios-gray4">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `-mb-px whitespace-nowrap border-b-2 px-3 py-2 max-md:py-3 text-sm transition-colors ${
                isActive ? 'border-ios-label font-semibold text-ios-label' : 'border-transparent text-ios-secondary-label hover:text-ios-label'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      {children}
    </div>
  </Layout>
  );
};

/** A titled block on a white surface */
export const Panel = ({ title, aside, children, className = '' }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`rounded-ios bg-white shadow-ios ${className}`}>
    {(title || aside) && (
      <header className="flex items-center justify-between gap-3 border-b border-ios-gray5 px-4 sm:px-5 py-3">
        {title && <h2 className="text-sm font-semibold text-ios-label">{title}</h2>}
        {aside && <div className="text-xs text-ios-secondary-label">{aside}</div>}
      </header>
    )}
    {children}
  </section>
);

export const Loading = () => (
  <div className="space-y-3" aria-busy="true" aria-label="Loading">
    {[0, 1, 2].map((i) => (
      <div key={i} className="h-24 animate-pulse rounded-ios bg-white shadow-ios" />
    ))}
  </div>
);

export const LoadError = ({ onRetry }: { onRetry: () => void }) => (
  <div className="rounded-ios bg-white p-8 text-center shadow-ios">
    <p className="text-sm text-ios-label">This page couldn't load.</p>
    <button onClick={onRetry} className="tap mt-2 text-sm font-medium text-brand-hover hover:underline">
      Try again
    </button>
  </div>
);
