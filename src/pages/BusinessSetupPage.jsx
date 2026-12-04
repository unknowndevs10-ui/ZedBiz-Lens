import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleHelp, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Logo from '../components/common/Logo';
import { useAuth } from '../context/AuthContext';

const STEPS = [
  { title: 'You', hint: 'The business owner' },
  { title: 'Business', hint: 'What you do' },
  { title: 'Records', hint: 'How the business runs' },
  { title: 'Review', hint: 'Check before saving' },
];
const INITIAL = {
  ownerName: '', ownerPhone: '', businessName: '', businessType: '', activity: '',
  legalForm: '', isInformal: null, province: '', town: '', recordMethod: '',
  vatRegistered: null, consent: false,
};

export default function BusinessSetupPage() {
  const { configured, user, authLoading, profile, profileLoading, saveBusinessProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isEdit = new URLSearchParams(location.search).get('edit') === '1';
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(INITIAL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!configured || !user || profileLoading) return;
    if (profile?.setupComplete && !isEdit) navigate('/app/dashboard', { replace: true });
    if (profile && !form.businessName) {
      setForm({ ...INITIAL, ...profile, ownerName: profile.ownerName || user.user_metadata?.full_name || '' });
    } else if (!profile && user && !form.ownerName) {
      setForm((current) => ({ ...current, ownerName: user.user_metadata?.full_name || '' }));
    }
  }, [configured, user, profile, profileLoading, isEdit, navigate, form.businessName, form.ownerName]);

  const progress = useMemo(() => Math.round(((step + 1) / STEPS.length) * 100), [step]);

  if (authLoading || (configured && profileLoading)) return <SetupLoading label="Loading your saved profile" />;
  if (!configured || !user) return <NavigateToAuth />;

  function setValue(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setError('');
  }

  function validateCurrent() {
    if (step === 0 && (!form.ownerName.trim() || !form.ownerPhone.trim())) return 'Add your name and a phone number so the workspace can be set up for you.';
    if (step === 1 && (!form.businessName.trim() || !form.businessType || !form.activity || !form.legalForm || form.isInformal === null)) return 'Complete the required business details before continuing.';
    if (step === 2 && (!form.province.trim() || !form.town.trim() || !form.recordMethod || form.vatRegistered === null || !form.consent)) return 'Complete the required records details and confirm how your information will be used.';
    return '';
  }

  function next() {
    const issue = validateCurrent();
    if (issue) { setError(issue); return; }
    setStep((current) => Math.min(STEPS.length - 1, current + 1));
  }

  async function save() {
    setError('');
    setBusy(true);
    try {
      const { tpin: _legacyTpin, ...safeForm } = form;
      await saveBusinessProfile({
        ...safeForm,
        ownerName: form.ownerName.trim(),
        ownerPhone: form.ownerPhone.trim(),
        businessName: form.businessName.trim(),
        province: form.province.trim(),
        town: form.town.trim(),
        currency: 'ZMW',
        profileSavedAt: new Date().toISOString(),
        businessVerification: 'not_connected',
      });
      navigate(isEdit ? '/app/dashboard?profileUpdated=1' : '/preparing', { replace: true });
    } catch (err) {
      setError(err.message || 'We could not save your profile. Your entries remain here; try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="setup-page min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3"><Logo to="/" /><span className="setup-account">{user.email}</span></div>
        <div className="mt-8 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
          <aside className="setup-steps" aria-label="Business setup progress">
            <div className="setup-progress lg:hidden"><span style={{ width: `${progress}%` }} /></div>
            <p className="eyebrow hidden lg:block">BUSINESS SETUP</p>
            <nav className="setup-step-list">
              {STEPS.map((item, index) => (
                <button type="button" key={item.title} onClick={() => index < step && setStep(index)} disabled={index > step} className={`setup-step ${index === step ? 'is-current' : ''} ${index < step ? 'is-done' : ''}`} aria-current={index === step ? 'step' : undefined}>
                  <span className="setup-step-icon">{index < step ? <Check size={15} /> : String(index + 1).padStart(2, '0')}</span>
                  <span><strong>{item.title}</strong><small>{item.hint}</small></span>
                </button>
              ))}
            </nav>
            <div className="setup-privacy hidden lg:flex"><ShieldCheck size={17} /><p>Your details are saved to your account. ZedBiz does not verify with ZRA or Zamtel in this demo.</p></div>
          </aside>

          <Card className="setup-card p-5 sm:p-8">
            <div className="mb-6"><span className="eyebrow">STEP {String(step + 1).padStart(2, '0')} OF 04</span><h1 className="mt-2 text-2xl font-extrabold tracking-tight">{step === 0 ? 'Let’s get to know you' : step === 1 ? 'Tell us about the business' : step === 2 ? 'How do you keep records?' : 'Review your setup'}</h1><p className="mt-2 text-sm leading-6 text-ink-muted">{step === 0 ? 'A few details help us prepare a workspace that makes sense for you.' : step === 1 ? 'This helps ZedBiz organize your records and show relevant tax-readiness information.' : step === 2 ? 'Choose what matches how you work today. You can update your profile later.' : 'Check these details before saving your profile and preparing the workspace.'}</p></div>

            {step === 0 && <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your full name" required><input className="field h-11" autoComplete="name" value={form.ownerName} onChange={(e) => setValue('ownerName', e.target.value)} /></Field>
              <Field label="Phone number" required hint="Used only to prepare future SMS and low-connectivity features."><input className="field h-11" inputMode="tel" autoComplete="tel" placeholder="+260…" value={form.ownerPhone} onChange={(e) => setValue('ownerPhone', e.target.value)} /></Field>
              <div className="setup-readonly sm:col-span-2"><span className="field-label">Account email</span><p>{user.email}</p><small>Email changes are managed through your account provider.</small></div>
            </div>}

            {step === 1 && <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business or trading name" required><input className="field h-11" autoComplete="organization" value={form.businessName} onChange={(e) => setValue('businessName', e.target.value)} /></Field>
              <Field label="Business type" required><select className="field h-11" value={form.businessType} onChange={(e) => setValue('businessType', e.target.value)}><option value="">Choose one</option><option value="market-trader">Market trader</option><option value="retail-shop">Retail or grocery shop</option><option value="service-business">Service business</option><option value="private-sector">Other private-sector business</option></select></Field>
              <Field label="Main activity" required><select className="field h-11" value={form.activity} onChange={(e) => setValue('activity', e.target.value)}><option value="">Choose one</option><option value="retail-trading">Retail / trading</option><option value="agriculture">Agriculture</option><option value="services">Services</option><option value="consultancy">Consultancy</option><option value="other">Other</option></select></Field>
              <Field label="Legal form" required><select className="field h-11" value={form.legalForm} onChange={(e) => setValue('legalForm', e.target.value)}><option value="">Choose one</option><option value="sole-trader">Sole trader</option><option value="registered-business-name">Registered business name</option><option value="limited-company">Limited company</option><option value="not-sure">Not sure yet</option></select></Field>
              <Field label="Is the business informal or not yet registered?" required><select className="field h-11" value={form.isInformal === null ? '' : String(form.isInformal)} onChange={(e) => setValue('isInformal', e.target.value === '' ? null : e.target.value === 'true')}><option value="">Choose one</option><option value="true">Yes, informal / not registered</option><option value="false">No, formally registered</option></select></Field>
              <Field label="VAT registration status" required><select className="field h-11" value={form.vatRegistered === null ? '' : String(form.vatRegistered)} onChange={(e) => setValue('vatRegistered', e.target.value === '' ? null : e.target.value === 'true')}><option value="">Choose one</option><option value="true">VAT registered</option><option value="false">Not VAT registered</option></select></Field>
            </div>}

            {step === 2 && <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Province" required><input className="field h-11" autoComplete="address-level1" placeholder="e.g. Lusaka" value={form.province} onChange={(e) => setValue('province', e.target.value)} /></Field>
              <Field label="Town or market area" required><input className="field h-11" autoComplete="address-level2" placeholder="e.g. Kabwata" value={form.town} onChange={(e) => setValue('town', e.target.value)} /></Field>
              <Field label="How do you currently keep records?" required><select className="field h-11" value={form.recordMethod} onChange={(e) => setValue('recordMethod', e.target.value)}><option value="">Choose one</option><option value="paper">Paper book or receipts</option><option value="phone">Phone notes or messages</option><option value="spreadsheet">Spreadsheet</option><option value="accounting-app">Accounting app</option><option value="none">I do not have an organized method yet</option></select></Field>
              <label className="setup-consent sm:col-span-2"><input type="checkbox" checked={form.consent} onChange={(e) => setValue('consent', e.target.checked)} /><span>I agree to save these business details in my ZedBiz account so the workspace can be personalized. I can edit my profile later.</span></label>
              <p className="setup-note sm:col-span-2">For your privacy, don’t enter TPINs, NRC numbers, passwords, or payment account details here. ZedBiz does not need them to prepare this workspace.</p>
            </div>}

            {step === 3 && <div className="space-y-3">
              <ReviewRow label="Owner" value={`${form.ownerName || '—'} · ${form.ownerPhone || '—'}`} />
              <ReviewRow label="Business" value={`${form.businessName || '—'} · ${labelFor(form.businessType)}`} />
              <ReviewRow label="Activity & legal form" value={`${labelFor(form.activity)} · ${labelFor(form.legalForm)}`} />
              <ReviewRow label="Registration & VAT" value={`${form.isInformal ? 'Informal / not registered' : 'Formally registered'} · ${form.vatRegistered ? 'VAT registered' : 'Not VAT registered'}`} />
              <ReviewRow label="Location & records" value={`${form.town || '—'}, ${form.province || '—'} · ${labelFor(form.recordMethod)}`} />
              <div className="setup-note mt-5 flex gap-2"><CircleHelp size={16} className="mt-0.5 shrink-0" /><p>Saving prepares your workspace. It does not verify your business with ZRA or Zamtel, and this demo does not connect to either institution.</p></div>
            </div>}

            {error && <p role="alert" className="mt-5 rounded-md border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">{error}</p>}
            <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-5">
              {step > 0 ? <button type="button" className="setup-back" onClick={() => { setError(''); setStep((current) => current - 1); }}><ArrowLeft size={16} /> Back</button> : <button type="button" className="setup-back" onClick={async () => { await signOut(); navigate('/auth', { replace: true }); }}>Sign out</button>}
              {step < STEPS.length - 1 ? <Button icon={ArrowRight} onClick={next}>Continue</Button> : <Button icon={Check} loading={busy} onClick={save}>{isEdit ? 'Save profile' : 'Save & prepare workspace'}</Button>}
            </div>
          </Card>
        </div>
        <p className="setup-mobile-privacy mt-4 text-center text-xs leading-5 text-ink-muted lg:hidden"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> Your details are saved to your account. External business verification is not connected in this demo.</p>
      </div>
    </main>
  );
}

function Field({ label, required, hint, children }) {
  return <label className="block text-sm font-semibold"><span className="field-label">{label}{required && <span className="required-mark"> *</span>}</span>{children}{hint && <small className="field-hint">{hint}</small>}</label>;
}

function ReviewRow({ label, value }) {
  return <div className="setup-review-row"><span>{label}</span><strong>{value}</strong></div>;
}

function labelFor(value) {
  const labels = {
    'market-trader': 'Market trader', 'retail-shop': 'Retail / grocery shop', 'service-business': 'Service business', 'private-sector': 'Other business',
    'retail-trading': 'Retail / trading', 'sole-trader': 'Sole trader', 'registered-business-name': 'Registered business name', 'limited-company': 'Limited company', 'not-sure': 'Not sure yet',
    'paper': 'Paper book / receipts', 'phone': 'Phone notes / messages', 'spreadsheet': 'Spreadsheet', 'accounting-app': 'Accounting app', 'none': 'No organized method',
  };
  return labels[value] || value || '—';
}

function SetupLoading({ label }) {
  return <main className="setup-page flex min-h-screen items-center justify-center text-sm text-ink-muted"><span className="status-pulse mr-3" />{label}</main>;
}

function NavigateToAuth() {
  return <Navigate to="/auth" replace />;
}
