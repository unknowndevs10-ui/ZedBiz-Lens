import { useMemo } from 'react';
import { Boxes, CircleDollarSign, Plus, ReceiptText } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Card, { CardHeader } from '../components/common/Card';
import { useData } from '../context/DataContext';
import { formatDate, formatKwacha } from '../utils/format';

export default function StockCreditPage() {
  const { business, transactions, pendingCount } = useData();
  const { openAddEntry } = useOutletContext();
  const { stock, credit, pendingStock, pendingCredit } = useMemo(() => {
    const stockRows = transactions.filter((t) => t.category === 'Stock purchases' && t.type === 'expense');
    const creditRows = transactions.filter((t) => t.entryKind === 'customer_credit' || t.paymentStatus === 'credit');
    return {
      stock: stockRows.filter((t) => t.status === 'confirmed'),
      credit: creditRows.filter((t) => t.status === 'confirmed'),
      pendingStock: stockRows.filter((t) => t.status === 'pending').length,
      pendingCredit: creditRows.filter((t) => t.status === 'pending').length,
    };
  }, [transactions]);
  const stockSpend = stock.reduce((sum, row) => sum + row.amount, 0);
  const creditRecorded = credit.reduce((sum, row) => sum + row.amount, 0);
  const latest = [...stock, ...credit].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">OPERATIONS</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight">Stock & credit</h1><p className="mt-1 text-sm text-ink-muted">A view of stock spending and sales recorded on customer tabs.</p></div><Button icon={Plus} onClick={openAddEntry}>Add a record</Button></header>
    <section className="grid gap-4 md:grid-cols-2">
      <Card className="p-4 sm:p-5"><CardHeader title="Stock purchases" description="Confirmed costs categorized as stock purchases" action={<Boxes className="h-5 w-5 text-brand-700" />} /><p className="mt-5 text-2xl font-extrabold tabular-nums">{formatKwacha(stockSpend)}</p><p className="mt-1 text-xs text-ink-muted">{stock.length} confirmed purchases · {pendingStock} drafts awaiting review</p><p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-ink-muted">This is stock-spend tracking. Quantities, on-hand balances, spoilage and reorder forecasts are not yet recorded.</p></Card>
      <Card className="p-4 sm:p-5"><CardHeader title="Customer credit recorded" description="Confirmed sales marked as credit or tab" action={<CircleDollarSign className="h-5 w-5 text-brand-700" />} /><p className="mt-5 text-2xl font-extrabold tabular-nums">{formatKwacha(creditRecorded)}</p><p className="mt-1 text-xs text-ink-muted">{credit.length} confirmed entries · {pendingCredit} drafts awaiting review</p><p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-ink-muted">This is credit sales recorded, not a reconciled amount owed. Repayments and partial settlements are not tracked yet.</p></Card>
    </section>
    <Card className="overflow-hidden"><CardHeader title="Recent stock and credit entries" description={`${business?.name || 'Your business'} · draft entries are excluded from totals`} action={<Badge>{pendingCount} pending reviews</Badge>} />
      {latest.length ? <div className="mt-3 divide-y divide-line">{latest.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.description}</p><p className="mt-0.5 text-xs text-ink-muted">{formatDate(item.date)} · {item.category}</p></div><div className="flex items-center gap-3"><Badge tone={item.entryKind === 'customer_credit' || item.paymentStatus === 'credit' ? 'amber' : 'brand'}>{item.entryKind === 'customer_credit' || item.paymentStatus === 'credit' ? 'Credit sale' : 'Stock purchase'}</Badge><strong className="text-sm tabular-nums">{formatKwacha(item.amount)}</strong></div></div>)}</div> : <div className="px-5 py-10 text-center"><ReceiptText className="mx-auto h-7 w-7 text-ink-muted" /><p className="mt-3 font-semibold">No stock or credit entries yet</p><p className="mt-1 text-sm text-ink-muted">Add a record in your own words; ZedBiz will prepare drafts for review.</p><Button className="mt-4" onClick={openAddEntry}>Add first record</Button></div>}
    </Card>
    <p className="text-xs text-ink-muted"><Link className="font-semibold text-brand-700 underline" to="/app/transactions">Review all records</Link> before they affect business totals.</p>
  </div>;
}
