import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Landmark, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Card, { CardHeader } from '../components/common/Card';
import Modal from '../components/common/Modal';
import Notification from '../components/common/Notification';
import { ErrorState, LoadingState } from '../components/common/States';
import TaxProgress from '../components/tax/TaxProgress';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { insightsService } from '../services/insightsService';
import { formatDate, formatKwacha } from '../utils/format';

const money = (value) => value == null ? '—' : formatKwacha(value);

export default function TaxPage() {
  const { businessId, business, transactions, version } = useData();
  const { configured, user, profile, saveBusinessProfile } = useAuth();
  const { toast } = useToast();
  const [profileOpen, setProfileOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const confirmed = useMemo(() => transactions.filter((entry) => entry.status === 'confirmed'), [transactions]);
  const [taxProfile, setTaxProfile] = useState(() => ({
    legalForm: profile?.legalForm || business?.profile?.legalForm || '',
    activity: profile?.activity || business?.profile?.activity || '',
    vatRegistered: profile?.vatRegistered ?? business?.profile?.vatRegistered ?? null,
  }));
  useEffect(() => {
    if (!businessId) return;
    try {
      const saved = JSON.parse(localStorage.getItem(`zedbiz-tax-profile:${businessId}`) || 'null');
      setTaxProfile({
        legalForm: profile?.legalForm || business?.profile?.legalForm || saved?.legalForm || '',
        activity: profile?.activity || business?.profile?.activity || saved?.activity || '',
        vatRegistered: profile?.vatRegistered ?? business?.profile?.vatRegistered ?? saved?.vatRegistered ?? null,
      });
    } catch { /* ignore invalid local cache */ }
  }, [businessId, profile, business?.profile]);
  const profileForCalc = { ...(business?.profile || {}), ...(profile || {}), ...taxProfile };
  const { data, loading, error, reload } = useAsync(
    () => insightsService.getTaxPosition({ businessId, confirmed, profile: profileForCalc }),
    [businessId, version, confirmed, taxProfile.legalForm, taxProfile.activity, taxProfile.vatRegistered],
  );

  async function saveTaxProfile() {
    if (!taxProfile.legalForm || !taxProfile.activity || typeof taxProfile.vatRegistered !== 'boolean') {
      toast('Complete legal form, activity and VAT status.', { title: 'Tax profile incomplete', tone: 'danger' });
      return;
    }
    setSaving(true);
    try {
      const next = { ...(profile || business?.profile || {}), ...taxProfile };
      if (configured && user && profile?.setupComplete) await saveBusinessProfile(next);
      else localStorage.setItem(`zedbiz-tax-profile:${businessId}`, JSON.stringify(taxProfile));
      setProfileOpen(false);
      reload();
      toast('Tax profile saved. Estimates have been refreshed.', { title: 'Tax profile updated' });
    } catch (err) {
      toast(err.message || 'Could not save the profile.', { title: 'Save failed', tone: 'danger' });
    } finally { setSaving(false); }
  }

  function printBrief() { window.print(); }

  if (!data && loading) return <LoadingState label="Calculating from confirmed records" />;
  if (error) return <Card className="mt-6"><ErrorState title="We could not calculate tax readiness" description={error.message} onRetry={reload} /></Card>;
  if (!data) return null;
  const accounting = data.accounting || {};
  const missingProfile = !taxProfile.legalForm || !taxProfile.activity || typeof taxProfile.vatRegistered !== 'boolean';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="eyebrow">FINANCIAL READINESS</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight">Tax readiness</h1><p className="mt-1 text-sm text-ink-muted">{business?.name} · confirmed ledger only</p></div>
        <div className="flex gap-2"><Button variant="secondary" icon={Download} onClick={printBrief}>Generate tax conversation brief</Button><Button variant="ghost" icon={FileText} onClick={() => setProfileOpen(true)}>Tax profile</Button></div>
      </header>

      <Notification tone="warning" title="Illustrative estimate · deterministic rules">
        {data.disclaimer} Tax rules reference: {data.rules?.taxYear || '2026'}, last reviewed {data.rules?.lastVerified || 'not recorded'}. AI does not calculate or change these figures.
      </Notification>

      {missingProfile && <Card className="flex flex-wrap items-center justify-between gap-4 border-accent/60 bg-accent/10 p-4 sm:p-5"><div><p className="font-bold">Complete your 30-second tax profile</p><p className="mt-1 text-sm text-ink-muted">Add legal form, activity and VAT registration status to unlock relevant estimates.</p></div><Button onClick={() => setProfileOpen(true)}>Complete tax profile</Button></Card>}

      <section className="grid gap-4 xl:grid-cols-3" aria-label="Tax estimates">
        <Card className="min-w-0 p-4 sm:p-5"><CardHeader title="Turnover tax" description="Annualized gross turnover; expenses are not deducted" action={<Badge tone="amber">Illustrative</Badge>} />
          <p className="mt-5 text-xs text-ink-muted">Eligibility</p><p className="mt-1 font-bold">{data.turnoverTax?.eligible ? 'Profile checks passed' : 'Review required'}</p>
          <p className="mt-1 text-xs leading-5 text-ink-muted">{data.turnoverTax?.eligibilityReasons?.join(' ')}</p>
          <p className="mt-4 text-xs text-ink-muted">Annual turnover</p><p className="mt-1 text-xl font-extrabold tabular-nums">{money(data.turnover.annualised)}</p>
          <div className="mt-4 space-y-2 border-t border-line pt-3 text-sm">{[
            ['5% above K30,000 floor', data.turnoverEstimate.excessOnly],
            ['5% on full turnover after floor', data.turnoverEstimate.totalTurnover],
          ].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><span className="text-ink-muted">{label}</span><strong className="tabular-nums">{money(value)}</strong></div>)}</div>
          <p className="mt-3 text-xs leading-5 text-ink-muted">Two reference scenarios are shown until Finance confirms the calculation basis. Eligibility is subject to ZRA rules.</p>
        </Card>

        <Card className="min-w-0 p-4 sm:p-5"><CardHeader title="VAT threshold & payable" description="Standard-rated turnover tracking" action={<Badge tone="amber">Illustrative</Badge>} />
          <div className="mt-4"><TaxProgress vat={data.vat} /></div>
          <div className="mt-4 space-y-2 border-t border-line pt-3 text-sm"><div className="flex justify-between"><span className="text-ink-muted">Standard-rated annualized sales</span><strong className="tabular-nums">{money(data.vat.annualisedTurnover)}</strong></div><div className="flex justify-between"><span className="text-ink-muted">Smart Invoice purchases accepted</span><strong>{data.vat.smartInvoiceInputCount || 0}</strong></div><div className="flex justify-between"><span className="text-ink-muted">Period VAT payable</span><strong className="tabular-nums">{data.vat.payable == null ? 'Threshold tracking only' : money(data.vat.payable)}</strong></div></div>
          <p className="mt-3 text-xs leading-5 text-ink-muted">Input VAT requires confirmed supplier purchase evidence, Smart Invoice reference and supplier TPIN.</p>
        </Card>

        <Card className="min-w-0 p-4 sm:p-5"><CardHeader title="Income tax" description={data.incomeTax.schedule || 'Tax profile needed'} action={<Badge tone="amber">Illustrative</Badge>} />
          <p className="mt-5 text-xs text-ink-muted">Annualized taxable profit</p><p className="mt-1 text-xl font-extrabold tabular-nums">{money(data.incomeTax.annualizedTaxableProfit)}</p>
          <p className="mt-4 text-xs text-ink-muted">Annual estimate</p><p className="mt-1 text-xl font-extrabold tabular-nums">{money(data.incomeTax.estimate)}</p>
          <div className="mt-4 border-t border-line pt-3 text-sm"><div className="flex justify-between gap-3"><span className="text-ink-muted">Allowable business costs</span><strong className="tabular-nums">{money(accounting.totalAllowableDeductions)}</strong></div><div className="mt-2 flex justify-between gap-3"><span className="text-ink-muted">Owner withdrawals excluded</span><strong className="tabular-nums">{money(accounting.ownerWithdrawalsExcluded)}</strong></div></div>
          {!data.incomeTax.unlocked && <Button className="mt-4 w-full" onClick={() => setProfileOpen(true)}>Complete tax profile</Button>}
        </Card>
      </section>

      <Card className="p-4 sm:p-5"><CardHeader title="How the totals are built" description={`Confirmed entries, ${formatDate(data.basis.start)} to ${formatDate(data.basis.end)}. Pending drafts do not affect tax totals.`} action={<Badge>{data.basis.transactionCount} records</Badge>} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[
          ['Sales', accounting.totalSales], ['Stock costs (COGS)', accounting.cogs], ['Gross profit', accounting.grossProfit], ['Operating expenses', accounting.allowableOperatingExpenses], ['Net profit', accounting.netProfit],
        ].map(([label, value]) => <div key={label} className="border-t border-line pt-3"><p className="text-xs text-ink-muted">{label}</p><p className="mt-1 font-extrabold tabular-nums">{money(value)}</p></div>)}</div>
      </Card>

      <Card className="p-4 sm:p-5"><CardHeader title="Tax readiness signals" description="Every figure comes from the configured deterministic rule mirror." />
        <div className="mt-4 space-y-3">{data.notifications.map((item) => <Notification key={item.id} tone={item.tone} title={item.title}>{item.body}</Notification>)}</div>
      </Card>

      <footer className="flex items-start gap-2 text-xs leading-5 text-ink-muted"><Landmark size={16} className="mt-0.5 shrink-0" /><p>ZedBiz Lens does not file returns or connect to ZRA systems. This is an estimate for discussion with an accountant or ZRA. See <Link className="font-semibold underline" to="/app/scope">system scope</Link>, <Link className="font-semibold underline" to="/app/reports">reports</Link>, and review the confirmed <Link className="font-semibold underline" to="/app/transactions">records</Link>.</p></footer>

      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="Complete your tax profile" description="Three details unlock the tax estimates. You can edit this profile later." footer={<><Button variant="secondary" onClick={() => setProfileOpen(false)}>Cancel</Button><Button loading={saving} onClick={saveTaxProfile}>Save and recalculate</Button></>}>
        <div className="space-y-4"><label className="block text-sm font-semibold">Legal form<select className="field mt-1.5 h-11" value={taxProfile.legalForm || ''} onChange={(event) => setTaxProfile((p) => ({ ...p, legalForm: event.target.value }))}><option value="">Choose one</option><option value="sole-trader">Sole trader</option><option value="registered-business-name">Registered business name</option><option value="limited-company">Limited company</option><option value="not-sure">Not sure</option></select></label>
          <label className="block text-sm font-semibold">Main activity<select className="field mt-1.5 h-11" value={taxProfile.activity || ''} onChange={(event) => setTaxProfile((p) => ({ ...p, activity: event.target.value }))}><option value="">Choose one</option><option value="retail-trading">Retail / trading</option><option value="agriculture">Agriculture</option><option value="services">Services</option><option value="consultancy">Consultancy</option><option value="other">Other</option></select></label>
          <label className="block text-sm font-semibold">VAT registration status<select className="field mt-1.5 h-11" value={typeof taxProfile.vatRegistered === 'boolean' ? String(taxProfile.vatRegistered) : ''} onChange={(event) => setTaxProfile((p) => ({ ...p, vatRegistered: event.target.value === '' ? null : event.target.value === 'true' }))}><option value="">Choose one</option><option value="true">VAT registered</option><option value="false">Not VAT registered</option></select></label>
          <p className="flex gap-2 text-xs leading-5 text-ink-muted"><ShieldCheck size={15} className="mt-0.5 shrink-0" /> AI may organize records, but it cannot alter calculations. Your confirmation is required before a draft changes the ledger.</p>
        </div>
      </Modal>
    </div>
  );
}
