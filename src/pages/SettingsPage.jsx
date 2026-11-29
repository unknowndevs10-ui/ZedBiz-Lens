import { useState } from 'react';
import { Download, Monitor, Moon, Sun, VolumeX } from 'lucide-react';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Card, { CardHeader } from '../components/common/Card';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { preferences, setPreference } = usePreferences();
  const { user, profile } = useAuth();
  const { business, transactions } = useData();
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);

  function downloadBackup() {
    setExporting(true);
    try {
      const backup = {
        product: 'ZedBiz Lens',
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        currency: 'ZMW',
        account: user?.email || 'Local demo workspace',
        business: profile || business?.profile || business || null,
        records: transactions,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `zedbiz-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Your business profile and ledger records were exported to this device.');
    } catch {
      toast('The backup could not be created. Check device storage and try again.', { tone: 'danger', title: 'Export failed' });
    } finally {
      setExporting(false);
    }
  }

  return <div className="mx-auto max-w-4xl space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">WORKSPACE PREFERENCES</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight">Settings</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-ink-muted">Make ZedBiz comfortable to use on this device and keep a copy of your business records.</p></div><Button variant="secondary" to="/app/account">Account & business</Button></header>

    <Card>
      <CardHeader title="Appearance" description="Your choice applies right away and is saved on this device." action={<Badge tone="brand">Device preference</Badge>} />
      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        <ThemeOption selected={preferences.theme === 'light'} onSelect={() => setPreference('theme', 'light')} icon={Sun} title="Calm whitesmoke" description="The clean light palette selected for ZedBiz." />
        <ThemeOption selected={preferences.theme === 'dark'} onSelect={() => setPreference('theme', 'dark')} icon={Moon} title="Calm dark" description="A low-glare workspace using the same ZedBiz teal and gold." />
      </div>
      <div className="grid gap-5 border-t border-line p-4 sm:grid-cols-2 sm:p-5">
        <label className="flex items-start gap-3 text-sm"><input className="mt-1 accent-brand" type="checkbox" checked={preferences.reduceMotion} onChange={(event) => setPreference('reduceMotion', event.target.checked)} /><span><strong className="flex items-center gap-2"><VolumeX size={16} /> Reduce motion</strong><span className="mt-1 block text-xs leading-5 text-ink-muted">Limit loading and transition animation for a calmer, more accessible experience.</span></span></label>
        <label className="block text-sm font-semibold">Text size<select className="field mt-1.5 h-11" value={preferences.textSize} onChange={(event) => setPreference('textSize', event.target.value)}><option value="normal">Standard</option><option value="large">Larger text</option></select><span className="mt-1 block text-xs font-normal leading-5 text-ink-muted">The larger setting can help on small screens.</span></label>
      </div>
    </Card>

    <Card>
      <CardHeader title="Business data backup" description="Download a portable copy of your saved business profile and ledger records." action={<Download size={18} className="text-brand-700" />} />
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <p className="max-w-2xl text-sm leading-6 text-ink-muted">The JSON backup is created in your browser and saved to this device. Keep it somewhere private. It includes pending drafts and receipt extraction details, but no receipt images or sign-in credentials.</p>
        <Button icon={Download} loading={exporting} onClick={downloadBackup} className="shrink-0">Download backup</Button>
      </div>
    </Card>

    <Card className="flex gap-3 p-4 sm:p-5"><Monitor size={18} className="mt-0.5 shrink-0 text-brand-700" /><p className="text-xs leading-5 text-ink-muted">Theme, motion and text-size choices stay in this browser. Business records remain in your signed-in Supabase account when connected; the downloaded backup is a separate local copy.</p></Card>
  </div>;
}

function ThemeOption({ selected, onSelect, icon: Icon, title, description }) {
  return <label className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors focus-within:ring-2 focus-within:ring-brand ${selected ? 'border-brand bg-brand-50' : 'border-line bg-white hover:bg-surface'}`}>
    <input className="mt-1 accent-brand" type="radio" name="zedbiz-theme" value={title} checked={selected} onChange={onSelect} />
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-surface text-brand-700"><Icon size={18} aria-hidden="true" /></span>
    <span><strong className="block text-sm">{title}</strong><span className="mt-1 block text-xs leading-5 text-ink-muted">{description}</span></span>
  </label>;
}
