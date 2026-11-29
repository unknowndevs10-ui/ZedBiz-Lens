import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CircleDashed, ShieldCheck } from 'lucide-react';
import Card, { CardHeader } from '../components/common/Card';

const statusItems = [
  { done: true, title: 'Owner-reviewed ledger drafts', detail: 'Text capture and browser speech produce editable records. Confirmed records alone feed totals.' },
  { done: true, title: 'Deterministic financial and tax calculations', detail: 'Calculations use the versioned tax_rules.json reference. No generative model supplies Kwacha amounts.' },
  { done: true, title: 'Owner-scoped account data', detail: 'Supabase Auth and Row Level Security protect each user’s business profile and ledger rows.' },
  { done: true, title: 'Gemini receipt photo extraction', detail: 'With consent, Gemini reads visible supplier, date, total and line-item facts into an editable purchase draft. It does not verify a ZRA Smart Invoice or calculate tax.' },
  { done: true, title: 'Gemini business review', detail: 'On demand, the manager sends only 90-day aggregate totals and counts for a private, read-only recommendation. It cannot edit records or calculate tax.' },
  { done: true, title: 'System-in-check business signals', detail: 'Dashboard signals use transparent rules over confirmed records and pending drafts. Gemini recommendations are separate and require owner consent.' },
  { done: true, title: 'Workspace preferences and backup', detail: 'Choose light or dark, reduce motion, increase text size, and export a local JSON copy of your profile and ledger.' },
  { done: false, title: 'Advanced receipt validation', detail: 'Donut-based receipt processing and ZRA Smart Invoice status verification are not connected.' },
  { done: false, title: 'Zambian forecasting model', detail: 'The UK retail XGBoost experiment is research-only and is not used for local financial decisions.' },
  { done: false, title: 'Zamtel and ZRA integrations', detail: 'USSD, SMS, Smart Invoice and institutional APIs are not connected in this build.' },
  { done: false, title: 'Stock counts and debt settlement reconciliation', detail: 'The current view shows categorized stock spend and credit sales, not on-hand quantities or reconciled repayments.' },
  { done: true, title: 'Offline draft capture', detail: 'Text, voice-transcribed and receipt-derived entries can queue on this device while disconnected, then sync with stable IDs when connectivity returns. They remain pending until you review and confirm them. Workspace and cloud ledger reads still require connectivity.' },
];

export default function ScopePage() {
  return <div className="mx-auto max-w-3xl space-y-5">
    <Link to="/app/tax" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700"><ArrowLeft size={16} /> Back to tax readiness</Link>
    <header><p className="eyebrow">CLEAR BOUNDARIES</p><h1 className="mt-1 text-2xl font-extrabold">What ZedBiz does today</h1><p className="mt-2 text-sm leading-6 text-ink-muted">A transparent view of implemented features and integrations that still need models, data, or partner access.</p></header>
    <Card className="divide-y divide-line"><div className="p-4 sm:p-5"><CardHeader title="Working in this build" description="Built and available now" /></div>{statusItems.map((item) => <div key={item.title} className="flex gap-3 p-4 sm:p-5"><span className="mt-0.5 shrink-0">{item.done ? <CheckCircle2 className="h-5 w-5 text-success" /> : <CircleDashed className="h-5 w-5 text-ink-muted" />}</span><div><h2 className="text-sm font-bold">{item.title}</h2><p className="mt-1 text-sm leading-5 text-ink-muted">{item.detail}</p></div></div>)}</Card>
    <Card className="flex gap-3 p-4 sm:p-5"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" /><p className="text-sm leading-6 text-ink-muted">ZedBiz Lens is not a tax filing service and does not claim to represent ZRA or Zamtel. Estimates are illustrative; review tax rules with Finance before relying on them.</p></Card>
  </div>;
}

