import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit, Check, LoaderCircle, Sparkles } from 'lucide-react';
import Badge from '../common/Badge';
import Button from '../common/Button';
import Card, { CardHeader } from '../common/Card';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabaseClient';

const AREA_LABELS = {
  records: 'Record keeping', stock: 'Stock', 'customer-credit': 'Customer credit',
  'cash-flow': 'Cash flow', 'tax-readiness': 'Tax readiness', access: 'Access',
};

export default function BusinessManager() {
  const { user, session, configured } = useAuth();
  const [language, setLanguage] = useState('en');
  const [consented, setConsented] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState(null);

  async function requestReview() {
    setError('');
    if (!user || !session?.access_token || !supabase) {
      setError('Sign in with a live business account to request a Gemini review.');
      return;
    }
    if (!consented) {
      setError('Give consent before sending a business summary to Gemini.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/business-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ consented: true, language }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The business manager could not complete the review.');
      setReview(result);
    } catch (requestError) {
      setError(requestError.message || 'The business manager is temporarily unavailable.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden border-brand/25">
      <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><BrainCircuit size={20} aria-hidden="true" /></span>
          <div><p className="eyebrow">ZEDBIZ BUSINESS MANAGER</p><h2 className="mt-1 text-lg font-extrabold">A useful next step for your business</h2><p className="mt-1 max-w-2xl text-sm leading-5 text-ink-muted">Gemini reviews a minimized summary of your confirmed records and suggests practical actions. It cannot edit records or calculate tax.</p></div>
        </div>
        <Badge tone="brand">Gemini · read-only</Badge>
      </div>

      {!configured || !user ? (
        <div className="border-t border-line bg-surface/70 px-4 py-3 text-sm text-ink-muted sm:px-5">
          <Link className="font-bold text-brand-700 underline" to="/login">Sign in</Link> with a live account to request a private business review. Synthetic demo data is never sent to Gemini.
        </div>
      ) : (
        <div className="border-t border-line bg-surface/70 p-4 sm:px-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-semibold text-ink-muted">Response language
              <select className="field mt-1 h-10 min-w-40 text-sm" value={language} onChange={(event) => setLanguage(event.target.value)} disabled={busy}>
                <option value="en">English</option><option value="bem">Bemba</option><option value="nya">Nyanja</option>
              </select>
            </label>
            <Button icon={busy ? LoaderCircle : Sparkles} loading={busy} onClick={requestReview} disabled={!consented || busy}>Review my business</Button>
          </div>
          <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-ink-muted">
            <input className="mt-1 accent-brand" type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} disabled={busy} />
            <span>I agree to send a 90-day aggregate summary (record counts and totals only; no names, contact details, notes or receipt photos) to Google Gemini for this review. Gemini suggestions are not tax advice or decisions.</span>
          </label>
          {error && <p className="mt-3 text-sm font-medium text-danger" role="alert">{error}</p>}
          {review && <div className="mt-4 space-y-3" aria-live="polite">
            <p className="flex items-center gap-2 text-xs font-semibold text-ink-muted"><Check size={15} className="text-success" />{review.message}</p>
            {review.recommendations?.length ? review.recommendations.map((item, index) => (
              <article key={`${item.area}-${index}`} className="rounded-lg border border-line bg-white p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">{item.headline}</h3><Badge>{AREA_LABELS[item.area] || 'Business'}</Badge></div>
                <p className="mt-2 text-sm leading-5 text-ink-muted">{item.observation}</p>
                <p className="mt-2 text-sm font-semibold text-ink">Next step: {item.nextStep}</p>
                <p className="mt-2 border-t border-line pt-2 text-xs text-ink-muted">Based on {item.evidence?.label?.toLowerCase()}: <strong className="text-ink">{item.evidence?.value}</strong></p>
              </article>
            )) : review.message && <p className="rounded-md border border-line bg-white p-3 text-sm text-ink-muted">{review.message}</p>}
          </div>}
        </div>
      )}
      <div className="border-t border-line px-4 py-3 text-xs leading-5 text-ink-muted sm:px-5">Your daily Gemini request allowance is shared between receipt scans and business reviews. Only you decide whether to act on a recommendation.</div>
    </Card>
  );
}
