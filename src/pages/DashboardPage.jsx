import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { BarChart3, Plus } from 'lucide-react';
import Button from '../components/common/Button';
import Card, { CardHeader } from '../components/common/Card';
import PeriodFilter from '../components/common/PeriodFilter';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States';
import Notification from '../components/common/Notification';
import StatCard from '../components/dashboard/StatCard';
import PerformanceSummary from '../components/dashboard/PerformanceSummary';
import RecentTransactions from '../components/dashboard/RecentTransactions';
import BusinessManager from '../components/dashboard/BusinessManager';
import BusinessPhoto, { businessPhotoFor } from '../components/common/BusinessPhoto';
import RevenueExpenseChart from '../components/charts/RevenueExpenseChart';
import CategoryBreakdown from '../components/charts/CategoryBreakdown';
import { useData } from '../context/DataContext';
import { useAsync } from '../hooks/useAsync';
import { insightsService } from '../services/insightsService';
import { evaluateBusinessSignals } from '../services/aiEngine';
import { formatDate, formatKwacha, formatPercent } from '../utils/format';

export default function DashboardPage() {
  const { openAddEntry } = useOutletContext();
  const { businessId, business, transactions, version, pendingCount } = useData();
  const confirmed = useMemo(() => transactions.filter((entry) => entry.status === 'confirmed'), [transactions]);
  const signals = useMemo(() => evaluateBusinessSignals({ confirmed, pendingCount }), [confirmed, pendingCount]);
  const [period, setPeriod] = useState('30d');
  const { data, loading, error, reload } = useAsync(() => insightsService.getDashboard({ businessId, period, confirmed }), [businessId, period, version, confirmed]);

  return (
    <div>
      <header className="relative isolate flex min-h-48 flex-wrap items-end justify-between gap-4 overflow-hidden rounded-2xl border border-line px-5 py-5 shadow-card sm:min-h-56 sm:px-7 sm:py-7">
        <div className="absolute inset-0 -z-10"><BusinessPhoto type={businessPhotoFor(business?.profile || {})} className="h-full w-full" shade loading="eager" alt="Representative small business photography" /></div>
        <div className="max-w-2xl text-white drop-shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-white/85">YOUR BUSINESS WORKSPACE</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Welcome to {business?.name || 'your business'}</h1>
          <p className="mt-1.5 text-sm text-white/90">{business ? `${business.kind} · ` : ''}{data ? `${formatDate(data.period.start)} to ${formatDate(data.period.end)}` : 'Your business, made easier to understand.'}</p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/95 p-1.5 shadow-card backdrop-blur"><PeriodFilter value={period} onChange={setPeriod} /></div>
      </header>

      {pendingCount > 0 && (
        <Notification tone="warning" className="mt-5" title={`${pendingCount} ${pendingCount === 1 ? 'entry is' : 'entries are'} waiting for review`}>
          Pending entries are not counted yet. <Link to="/app/transactions" className="font-bold text-brand-700 underline">Review them now</Link>.
        </Notification>
      )}

      <section className="mt-6" aria-label="AI business manager">
        <BusinessManager />
      </section>

      <section className="mt-6" aria-labelledby="signals-title">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><p className="eyebrow">SYSTEM IN CHECK</p><h2 id="signals-title" className="mt-1 text-lg font-extrabold">Signals from your records</h2></div><span className="text-xs text-ink-muted">Rule-assisted · confirmed data · no automatic changes</span></div>
        <div className="grid gap-3 lg:grid-cols-3">{signals.map((signal) => <Card key={signal.id} className="flex flex-col p-4"><div className="flex items-start gap-2"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${signal.tone === 'amber' ? 'bg-accent' : 'bg-brand'}`} /><div><h3 className="text-sm font-bold">{signal.title}</h3><p className="mt-1 text-xs leading-5 text-ink-muted">{signal.body}</p></div></div><details className="mt-3 text-[11px] text-ink-muted"><summary className="cursor-pointer font-semibold">Why this appeared</summary><p className="mt-1">{signal.why}</p></details><div className="mt-auto pt-3">{signal.href ? <Button size="sm" variant="ghost" to={signal.href}>{signal.action}</Button> : <Button size="sm" variant="ghost" onClick={openAddEntry}>{signal.action}</Button>}</div></Card>)}</div>
      </section>

      {!data && loading ? (
        <LoadingState label="Loading dashboard" />
      ) : error ? (
        <Card className="mt-6"><ErrorState title="We could not load the dashboard" description={error.message} onRetry={reload} /></Card>
      ) : data.transactionCount === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={BarChart3} title="No confirmed transactions in this period" description="Add an entry and confirm it, or choose a longer time period." action={<Button icon={Plus} onClick={openAddEntry}>Add an entry</Button>} />
        </Card>
      ) : (
        <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <Card className="mt-6 overflow-hidden">
            <div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-5">
              <StatCard label="Total sales" value={formatKwacha(data.summary.sales)} delta={data.deltas?.sales} />
              <StatCard label="Total expenses" value={formatKwacha(data.summary.expenses)} delta={data.deltas?.expenses} goodWhenUp={false} />
              <StatCard label="Gross profit" value={formatKwacha(data.summary.grossProfit)} delta={data.deltas?.grossProfit} />
              <StatCard label="Net profit" value={formatKwacha(data.summary.netProfit)} delta={data.deltas?.netProfit} emphasis />
              <StatCard label="Profit margin" value={formatPercent(data.summary.margin)} delta={data.deltas?.margin} deltaUnit="pp" className="col-span-2 lg:col-span-1" />
            </div>
          </Card>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Revenue and expenses" description={`Grouped ${data.series.length > 31 || data.period.days > 31 ? 'by week' : 'by day'}. Tap or hover for exact figures.`} />
              <div className="p-4 sm:p-5"><RevenueExpenseChart series={data.series} /></div>
            </Card>
            <Card>
              <CardHeader title="Where the money goes" description="Expenses by category" />
              <div className="p-4 sm:p-5"><CategoryBreakdown items={data.expenseBreakdown} /></div>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <PerformanceSummary data={data} />
            <RecentTransactions transactions={data.recent} />
          </div>
        </div>
      )}
    </div>
  );
}

