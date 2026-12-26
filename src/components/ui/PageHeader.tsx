import type { ReactNode } from 'react';

export const PageHeader = ({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-4">
    <div className="min-w-0">
      <h1 className="text-xl font-bold text-ios-label tracking-tight">{title}</h1>
      {subtitle && <div className="text-xs text-ios-secondary-label mt-0.5">{subtitle}</div>}
    </div>
    {actions && <div className="flex items-center flex-wrap gap-2">{actions}</div>}
  </div>
);
