import { useState } from 'react';
import { useIsPhone } from '../hooks/useIsPhone';
import { useQuery } from '@tanstack/react-query';
import { reportService } from '../services/superAdminService';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Layout } from '../components/Layout';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { iosInputCls } from '../components/ui/FormField';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

const shortDay = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export const Reports = () => {
  const phone = useIsPhone();
  const [period, setPeriod] = useState('30d');
  const [branchId] = useState('');

  const { data: report, isLoading } = useQuery({
    queryKey: ['revenue-report', period, branchId],
    queryFn: () => reportService.getRevenue({ period, branchId: branchId || undefined }),
  });

  return (
    <Layout>
      <div>
        <PageHeader title="Revenue Reports" subtitle="Analytics and revenue breakdown" />

        <div className="mb-4">
          <select value={period} onChange={(e) => setPeriod(e.target.value)}
            className={`max-w-xs ${iosInputCls}`}>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16"><LoadingSpinner /></div>
        ) : report ? (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
              <StatCard label="Total Revenue" value={`GHS ${report.totalRevenue?.toFixed(2) || '0.00'}`} />
              <StatCard label="Paid Revenue" value={`GHS ${report.paidRevenue?.toFixed(2) || '0.00'}`} />
              <StatCard label="Pending Revenue" value={`GHS ${report.pendingRevenue?.toFixed(2) || '0.00'}`} />
              <StatCard label="Orders" value={String(report.orderCount || 0)} />
              <StatCard label="Avg Order Value" value={`GHS ${report.averageOrderValue?.toFixed(2) || '0.00'}`} />
            </div>

            {/* Daily Trends Chart */}
            {report.dailyTrends && report.dailyTrends.length > 0 && (
              <Card className="p-5 mb-4">
                <h3 className="text-sm font-semibold text-ios-label mb-4">Revenue Trend</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={report.dailyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="date" style={{ fontSize: '11px' }} {...(phone && { tickFormatter: shortDay, minTickGap: 24 })} />
                    <YAxis style={{ fontSize: '11px' }} {...(phone && { width: 40 })} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="revenue" stroke="#111827" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="orders" stroke="#6B7280" strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </Card>
            )}

            {/* Category Performance */}
            {report.categoryPerformance && report.categoryPerformance.length > 0 && (
              <Card className="p-5 mb-4">
                <h3 className="text-sm font-semibold text-ios-label mb-4">Category Performance</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={report.categoryPerformance} layout={phone ? 'vertical' : 'horizontal'}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    {/* On a phone the bars lie down, so every category name has room */}
                    <XAxis style={{ fontSize: '11px' }} {...(phone ? { type: 'number' as const } : { dataKey: 'category' })} />
                    <YAxis style={{ fontSize: '11px' }} {...(phone && { type: 'category' as const, dataKey: 'category', width: 92 })} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="revenue" fill="#111827" radius={phone ? [0, 6, 6, 0] : [6, 6, 0, 0]} name="Revenue" />
                    <Bar dataKey="orders" fill="#D1D5DB" radius={phone ? [0, 6, 6, 0] : [6, 6, 0, 0]} name="Orders" />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            )}

            {/* Top Services Table */}
            {report.topServices && report.topServices.length > 0 && (
              <Card className="overflow-hidden">
                <div className="px-5 py-4 border-b border-ios-gray5">
                  <h3 className="text-sm font-semibold text-ios-label">Top Services</h3>
                </div>
                <table className="table-cards w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left px-4 py-3 font-medium text-ios-secondary-label">#</th>
                      <th className="text-left px-4 py-3 font-medium text-ios-secondary-label">Service</th>
                      <th className="text-right px-4 py-3 font-medium text-ios-secondary-label">Revenue</th>
                      <th className="text-right px-4 py-3 font-medium text-ios-secondary-label">Orders</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ios-gray5">
                    {report.topServices.map((svc, i) => (
                      <tr key={svc.name} className="hover:bg-ios-gray6">
                        <td className="max-md:hidden px-4 py-3 text-ios-gray">{i + 1}</td>
                        <td className="px-4 py-3 font-medium text-ios-label">{svc.name}</td>
                        <td data-label="Revenue" className="px-4 py-3 text-right text-ios-label">GHS {svc.revenue?.toFixed(2)}</td>
                        <td data-label="Orders" className="px-4 py-3 text-right text-ios-secondary-label">{svc.orders}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </>
        ) : (
          <div className="text-center py-16 text-ios-gray">No report data available</div>
        )}
      </div>
    </Layout>
  );
};

const StatCard = ({ label, value }: { label: string; value: string }) => (
  <Card className="p-4">
    <p className="text-xs font-medium text-ios-secondary-label uppercase tracking-wide">{label}</p>
    <p className="text-xl font-bold text-ios-label mt-1">{value}</p>
  </Card>
);
