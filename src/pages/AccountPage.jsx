import { useState } from 'react';
import { Building2, CheckCircle2, CircleHelp, Mail, MapPin, Pencil, Settings2, ShieldCheck } from 'lucide-react';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Card, { CardHeader } from '../components/common/Card';
import BusinessPhoto, { businessPhotoFor } from '../components/common/BusinessPhoto';
import RevealOnScroll from '../components/common/RevealOnScroll';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { config } from '../config';

const LABELS = {
  'market-trader': 'Market trader', 'retail-shop': 'Retail or grocery shop',
  'service-business': 'Service business', 'private-sector': 'Private-sector business',
  'retail-trading': 'Retail / trading', agriculture: 'Agriculture', services: 'Services',
  consultancy: 'Consultancy', 'sole-trader': 'Sole trader',
  'registered-business-name': 'Registered business name', 'limited-company': 'Limited company',
  paper: 'Paper book or receipts', phone: 'Phone notes or messages', spreadsheet: 'Spreadsheet',
  'accounting-app': 'Accounting app', none: 'No organized method yet',
};
const display = (value) => LABELS[value] || value || 'Not provided';

export default function AccountPage() {
  const { user, profile, requestPasswordReset } = useAuth();
  const { business } = useData();
  const { toast } = useToast();
  const [resetBusy, setResetBusy] = useState(false);
  const saved = profile || business?.profile || {};

  async function sendResetLink() {
    if (!user?.email || resetBusy) return;
    setResetBusy(true);
    try {
      await requestPasswordReset(user.email);
      toast('If password reset is enabled, a secure link will arrive in your email.');
    } catch (error) {
      toast(error.message || 'Could not request a password reset.', { tone: 'danger', title: 'Request failed' });
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">WORKSPACE SETTINGS</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight">Account & business</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-ink-muted">Review the business profile connected to this workspace. Your onboarding answers are shown here as saved details.</p></div>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" to="/app/settings" icon={Settings2}>Workspace settings</Button>{user && <Button to="/setup?edit=1" icon={Pencil}>Edit business details</Button>}</div>
      </header>

      {config.useMockData && <div role="status" className="flex gap-3 rounded-lg border border-line bg-white p-4 text-sm text-ink-muted"><CircleHelp className="mt-0.5 h-5 w-5 shrink-0 text-brand" /><p>This workspace is using local demo data. Profile and verification details below are not submitted to ZRA or Zamtel.</p></div>}

      <Card>
        <CardHeader title="Business profile" description="The information used to tailor your records and tax-readiness view." action={<Badge tone={saved.businessVerification === 'verified' ? 'success' : 'amber'}>{saved.businessVerification === 'verified' ? 'Verified' : 'Verification not connected'}</Badge>} />
        <RevealOnScroll className="mx-5 mt-3">
          <BusinessPhoto type={businessPhotoFor(saved)} className="h-36 rounded-lg sm:h-44" alt={`Representative photography for a business like ${saved.businessName || business?.name || 'yours'}`}>
            <span className="absolute bottom-3 left-3 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-ink">Representative business setting</span>
          </BusinessPhoto>
        </RevealOnScroll>
        <div className="grid gap-0 px-5 pb-5 pt-3 sm:grid-cols-2 sm:gap-x-8">
          <Detail icon={Building2} label="Business name" value={saved.businessName || business?.name} />
          <Detail icon={Building2} label="Business type" value={display(saved.businessType || business?.kind)} />
          <Detail icon={CheckCircle2} label="Main activity" value={display(saved.activity)} />
          <Detail icon={CheckCircle2} label="Legal form" value={display(saved.legalForm)} />
          <Detail icon={MapPin} label="Location" value={[saved.town, saved.province].filter(Boolean).join(', ') || business?.location || 'Not provided'} />
          <Detail icon={ShieldCheck} label="Registration status" value={saved.isInformal == null ? 'Not provided' : saved.isInformal ? 'Informal / not registered' : 'Formally registered'} />
          <Detail icon={ShieldCheck} label="VAT status" value={saved.vatRegistered == null ? 'Not provided' : saved.vatRegistered ? 'VAT registered' : 'Not VAT registered'} />
          <Detail icon={CheckCircle2} label="Record-keeping method" value={display(saved.recordMethod)} />
        </div>
        <div className="mx-5 mb-5 flex gap-2 rounded-md bg-surface p-3 text-xs leading-5 text-ink-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><p>Registration and VAT status are self-reported here. ZedBiz does not verify them against ZRA in this build.</p></div>
      </Card>

      <Card>
        <CardHeader title="Sign-in account" description="Your account identity and access settings." />
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 pb-5 pt-4">
          <div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700"><Mail className="h-5 w-5" /></span><div className="min-w-0"><p className="text-xs text-ink-muted">Email address</p><p className="break-all text-sm font-bold">{user?.email || 'Local demo account'}</p></div></div>
          <div className="flex flex-wrap items-center gap-3">
            {user && <Badge tone={user.email_confirmed_at ? 'success' : 'amber'}>{user.email_confirmed_at ? 'Email confirmed' : 'Confirmation status pending'}</Badge>}
            {user && <Button variant="secondary" size="sm" loading={resetBusy} onClick={sendResetLink}>Send password reset link</Button>}
          </div>
        </div>
      </Card>

      <p className="text-xs text-ink-muted">Business details can be updated without repeating onboarding. Password reset uses the secure email flow configured by your sign-in provider.</p>
    </div>
  );
}

function Detail({ icon: Icon, label, value }) {
  return <div className="flex min-w-0 gap-3 border-b border-line py-4"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" /><div className="min-w-0"><p className="text-xs font-medium text-ink-muted">{label}</p><p className="mt-1 break-words text-sm font-semibold text-ink">{value || 'Not provided'}</p></div></div>;
}

