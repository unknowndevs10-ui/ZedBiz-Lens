import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, Loader2, Mic, MicOff } from 'lucide-react';
import Button from '../common/Button';
import Notification from '../common/Notification';
import { Textarea } from '../common/FormControls';
import { supabase } from '../../services/supabaseClient';

const EXAMPLES = [
  { label: 'Retail shop', text: 'Bought stock for K500, sold goods worth K1200 and paid K100 for transport.' },
  { label: 'Hair salon', text: 'Braided hair for a client K250, another client K180, bought hair products K300.' },
  { label: 'Market trader', text: 'Sold tomatoes K850 at the market, paid market levy K40, bus fare K60 yesterday.' },
  { label: 'Nyanja market note', text: 'Ndagulitsa tomato pa K600, ndagula katundu pa K400, ndalipira transport K50, Madam Phiri watenga tomato pa ngongole K150.' },
  { label: 'Bemba market note', text: 'Nashitisha tomato pa K600, nashita katundu K400, nafuta transport K50.' },
];

/** Free-text entry composer. `onSubmit(text)` must return a promise; rejections show inline. */
export default function EntryBox({ onSubmit, id = 'entry-text', autoFocus = false, allowReceiptCapture = true }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceLanguage, setVoiceLanguage] = useState('en-ZA');
  const [receipt, setReceipt] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [receiptConsent, setReceiptConsent] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [receiptResult, setReceiptResult] = useState(null);
  const recognizer = useRef(null);
  const receiptInput = useRef(null);

  useEffect(() => () => recognizer.current?.abort?.(), []);
  useEffect(() => () => { if (receiptPreview) URL.revokeObjectURL(receiptPreview); }, [receiptPreview]);

  function toggleVoice() {
    setVoiceError('');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Voice capture is not available in this browser. Type the note or try Chrome or Edge.');
      return;
    }
    if (listening) {
      recognizer.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let finalText = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      if (finalText) {
        setText((current) => `${current}${current ? ' ' : ''}${finalText.trim()}`);
        setVoiceError('');
      }
      if (interim) setVoiceError(`Listening: ${interim}`);
    };
    recognition.onerror = (event) => setVoiceError(event.error === 'not-allowed'
      ? 'Microphone access was blocked. Allow it in your browser settings.'
      : event.error === 'language-not-supported'
        ? 'This browser speech service does not support that language yet. Type your Bemba or Nyanja note; local draft rules still understand common phrases.'
        : `Voice capture ended: ${event.error}. You can still type your note.`);
    recognition.onend = () => { setListening(false); recognizer.current = null; };
    recognizer.current = recognition;
    try { recognition.start(); setListening(true); }
    catch { setVoiceError('Could not start voice capture. Check microphone permission and try again.'); setListening(false); }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!text.trim()) {
      setError('Write what happened in your business first, or try one of the examples.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const receiptData = receiptResult ? {
        merchant: receiptResult.merchant,
        date: receiptResult.date,
        totalAmount: receiptResult.totalAmount,
        currency: receiptResult.currency,
        items: receiptResult.items,
        uncertainFields: receiptResult.uncertainFields,
        confidence: receiptResult.confidence,
      } : undefined;
      await onSubmit(text, { sourceType: receiptResult ? 'receipt' : 'text', sourceDate: receiptResult?.date || undefined, receiptData });
      setText('');
      setReceipt(null);
      setReceiptPreview('');
      setReceiptResult(null);
      setReceiptConsent(false);
    } catch (err) {
      setError(err.message || 'We could not process that entry. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function analyzeReceipt(file) {
    setReceiptError('');
    setReceiptResult(null);
    if (!receiptConsent) { setReceiptError('Confirm that you want to send this image to the configured AI provider for extraction.'); return; }
    if (!file?.type?.startsWith('image/')) { setReceiptError('Choose a receipt image.'); return; }
    if (file.size > 15 * 1024 * 1024) { setReceiptError('This image is too large to process safely. Choose one smaller than 15 MB.'); return; }
    if (!supabase) { setReceiptError('Sign in with a configured account to analyze receipts. You can still enter the total manually.'); return; }

    setReceiptBusy(true);
    try {
      const image = await prepareReceiptImage(file);
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) throw new Error('Your secure session expired. Sign in again.');
      const response = await fetch('/api/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify(image),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Receipt extraction is unavailable. Enter the record manually.');
      if (result.currency !== 'ZMW') throw new Error('The receipt currency could not be confirmed as ZMW. Enter the amount manually and choose the correct currency yourself.');
      setReceiptResult(result);
      const dateText = result.date ? ` dated ${result.date}` : '';
      const merchantText = result.merchant ? ` from ${result.merchant}` : '';
      const amountText = result.totalAmount == null ? '' : ` total K${result.totalAmount}`;
      setText(`Bought stock${merchantText}${amountText}${dateText}`.trim());
    } catch (err) {
      setReceiptError(err.message || 'Could not analyze this receipt. Enter the details manually.');
    } finally {
      setReceiptBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold">
        Tell us what happened in your business
      </label>
      <Textarea
        id={id}
        rows={4}
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError('');
        }}
        placeholder="Bought stock for K500, sold goods worth K1200 and paid K100 for transport, or write a Bemba/Nyanja note."
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        aria-invalid={error ? true : undefined}
        disabled={busy}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={toggleVoice} disabled={busy} aria-pressed={listening} className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-bold focus-ring ${listening ? 'border-brand bg-brand-50 text-brand-700' : 'border-line text-ink-muted hover:bg-surface'}`}>
          {listening ? <MicOff size={15} /> : <Mic size={15} />}{listening ? 'Stop voice note' : 'Speak a business note'}
        </button>
        <label className="flex items-center gap-1.5 text-[11px] text-ink-muted">Voice language
          <select className="rounded border border-line bg-white px-2 py-1 text-xs text-ink" value={voiceLanguage} onChange={(event) => setVoiceLanguage(event.target.value)} disabled={listening || busy}>
            <option value="en-ZA">English</option><option value="ny-ZM">Nyanja (browser support varies)</option><option value="bem-ZM">Bemba (browser support varies)</option>
          </select>
        </label>
      </div>
      {allowReceiptCapture && <div className="mt-4 rounded-lg border border-line bg-surface/70 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-sm font-bold">Capture a supplier receipt</p><p className="mt-0.5 text-xs text-ink-muted">Gemini reads a photo into an editable purchase draft. It never confirms the record. Five shared Gemini requests per account daily; a demo-wide limit also applies.</p></div>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-md border border-line bg-white px-3 text-xs font-bold text-brand-700 focus-ring hover:bg-brand-50 disabled:opacity-50" onClick={() => receiptInput.current?.click()} disabled={receiptBusy}>
            <Camera className="h-4 w-4" aria-hidden="true" />{receipt ? 'Choose another photo' : 'Take photo / upload'}
          </button>
          <input ref={receiptInput} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" aria-label="Choose a receipt image" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setReceipt(file); setReceiptPreview(URL.createObjectURL(file)); setReceiptResult(null); setReceiptError(''); } event.target.value = ''; }} />
        </div>
        {receipt && <div className="mt-3 space-y-3 border-t border-line pt-3">
          {receiptPreview && <img src={receiptPreview} alt="Selected receipt preview" className="max-h-48 w-full rounded-md border border-line bg-white object-contain" />}
          <p className="break-all text-xs text-ink-muted">Selected: {receipt.name} · {(receipt.size / 1024).toFixed(0)} KB</p>
          <label className="flex items-start gap-2 text-xs leading-5 text-ink-muted"><input type="checkbox" className="mt-1 accent-brand" checked={receiptConsent} onChange={(event) => setReceiptConsent(event.target.checked)} /><span>I agree to send this image to Google Gemini for extraction. Don’t upload payment cards or identity documents. ZedBiz does not save the image.</span></label>
          <Button type="button" size="sm" loading={receiptBusy} disabled={!receiptConsent || receiptBusy} icon={receiptBusy ? undefined : Camera} onClick={() => analyzeReceipt(receipt)}>{receiptBusy ? 'Reading receipt…' : 'Extract draft details'}</Button>
        </div>}
        {receiptBusy && <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted" role="status"><Loader2 className="h-4 w-4 animate-spin" />Checking supplier and date, then reading totals and line items…</p>}
        {receiptResult && <div className="mt-3 rounded-md border border-brand/30 bg-brand/5 p-3 text-xs" role="status"><p className="font-bold text-ink">Draft extraction · review before saving</p><p className="mt-1 text-ink-muted">{receiptResult.merchant || 'Supplier unclear'} · {receiptResult.totalAmount == null ? 'Total unclear' : `${receiptResult.currency || 'ZMW'} ${receiptResult.totalAmount}`} · {receiptResult.date || 'Date unclear'}</p>{receiptResult.items?.length > 0 && <ul className="mt-2 list-inside list-disc text-ink-muted">{receiptResult.items.slice(0, 6).map((item, index) => <li key={`${item.label}-${index}`}>{item.label}{item.lineTotal != null ? ` · ${item.lineTotal}` : ''}</li>)}</ul>}{receiptResult.uncertainFields?.length > 0 && <p className="mt-1 text-amber-800">Please verify: {receiptResult.uncertainFields.join(', ')}</p>}<p className="mt-1 text-ink-muted">ZedBiz does not save the image. Verify the generated note and transaction draft yourself.</p></div>}
        {receiptError && <p className="mt-3 text-xs font-medium text-danger" role="alert">{receiptError}</p>}
      </div>}
      {voiceError && <p role="status" className="mt-2 text-xs text-ink-muted">{voiceError}</p>}
      {error ? (
        <div id={`${id}-error`} className="mt-3">
          <Notification tone="danger">{error}</Notification>
        </div>
      ) : (
        <p id={`${id}-hint`} className="mt-2 text-[13px] text-ink-muted">
          English, Bemba and Nyanja phrases are supported by local draft rules. Include amounts in digits, like K500, and review every draft.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-ink-muted">Try an example:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            disabled={busy}
            onClick={() => {
              setText(ex.text);
              setError('');
            }}
            className="rounded-md border border-line bg-white px-2.5 py-1 text-[13px] font-semibold text-brand-700 hover:bg-brand-50 focus-ring disabled:opacity-50"
          >
            {ex.label}
          </button>
        ))}
      </div>

      <Button type="submit" size="lg" className="mt-5 w-full sm:w-auto" icon={ArrowRight} loading={busy}>
        {busy ? 'Processing' : 'Process entry'}
      </Button>
      <p className="mt-3 text-xs text-ink-muted">Offline rule fallback creates editable drafts; it is not a trained model. Review every line before it changes your confirmed totals.</p>
    </form>
  );
}

async function prepareReceiptImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
  const data = dataUrl.split(',')[1];
  if (!data || data.length > 3_200_000) throw new Error('Could not compress that photo enough. Try a closer, lower-resolution picture.');
  return { mimeType: 'image/jpeg', data };
}
