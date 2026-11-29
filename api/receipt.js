import { createClient } from '@supabase/supabase-js';

const MAX_BASE64_LENGTH = 3_200_000;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function getGeminiModel() {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && !/^gemini-2\.5-/i.test(configured) ? configured : DEFAULT_GEMINI_MODEL;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST for receipt analysis.' });

  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const modelKey = process.env.GEMINI_API_KEY;
  if (!supabaseUrl || !supabaseKey || !modelKey) return res.status(503).json({ error: 'Receipt analysis is not configured for this deployment.' });
  if (!token) return res.status(401).json({ error: 'Sign in before analyzing a receipt.' });

  const auth = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authError } = await auth.auth.getUser(token);
  if (authError || !user) return res.status(401).json({ error: 'Your session could not be verified. Sign in again.' });
  const { mimeType, data } = req.body || {};
  if (!ALLOWED_MIME.has(mimeType) || typeof data !== 'string' || data.length > MAX_BASE64_LENGTH || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    return res.status(400).json({ error: 'Choose a JPEG, PNG, or WebP receipt image smaller than 2.4 MB.' });
  }

  const { data: quotaAllowed, error: quotaError } = await auth.rpc('consume_receipt_ai_quota');
  if (quotaError) return res.status(503).json({ error: 'Receipt analysis quota is not configured. Apply the latest Supabase migration first.' });
  if (!quotaAllowed) return res.status(429).json({ error: 'Today’s shared Gemini limit has been reached. Try again tomorrow or enter the record manually.' });

  const schema = {
    type: 'OBJECT',
    properties: {
      merchant: { type: 'STRING', nullable: true },
      transaction_date: { type: 'STRING', nullable: true },
      total_amount: { type: 'NUMBER', nullable: true },
      currency: { type: 'STRING', nullable: true },
      items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
        label: { type: 'STRING' }, quantity: { type: 'NUMBER', nullable: true },
        unit_price: { type: 'NUMBER', nullable: true }, line_total: { type: 'NUMBER', nullable: true },
      }, required: ['label'] } },
      uncertain_fields: { type: 'ARRAY', items: { type: 'STRING' } },
      confidence: { type: 'NUMBER' },
    },
    required: ['merchant', 'transaction_date', 'total_amount', 'currency', 'items', 'uncertain_fields', 'confidence'],
  };

  const model = getGeminiModel();
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': modelKey },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: 'Read this supplier purchase receipt. Extract only visible facts. Do not guess unreadable values. Return total and line items in the printed currency. Confidence must be a number from 0 to 1. Do not transcribe TPINs, NRC numbers, card numbers, or other government/payment identifiers. Mark uncertainty in uncertain_fields. This is an unconfirmed draft for owner review, not a tax invoice validation.' },
          { inline_data: { mime_type: mimeType, data } },
        ] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 },
      }),
      signal: AbortSignal.timeout(25000),
    });
    const payload = await response.json();
    if (!response.ok) {
      const upstreamCode = String(payload.error?.status || 'unknown').slice(0, 40);
      console.error('Gemini receipt request failed', { status: response.status, code: upstreamCode, model });
      if (response.status === 429) return res.status(503).json({ error: 'Gemini is temporarily rate-limited. Wait a minute and try again, or enter the receipt manually.' });
      if (response.status === 401 || response.status === 403) return res.status(503).json({ error: 'The Gemini connection needs an administrator update. You can enter the receipt manually.' });
      if (response.status === 400 || response.status === 404) return res.status(503).json({ error: 'The Gemini model configuration needs an administrator update. You can enter the receipt manually.' });
      return res.status(503).json({ error: 'Gemini is temporarily unavailable. You can enter the receipt manually.' });
    }
    const raw = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
    if (!raw) return res.status(502).json({ error: 'No readable receipt fields were returned. Enter the record manually.' });
    const result = JSON.parse(raw);
    const amount = result.total_amount == null ? null : Number(result.total_amount);
    if (amount != null && (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000)) return res.status(502).json({ error: 'The extracted total did not pass validation. Enter it manually.' });
    const date = validIsoDate(result.transaction_date) ? result.transaction_date : null;
    return res.status(200).json({
      merchant: typeof result.merchant === 'string' ? result.merchant.slice(0, 120) : null,
      date,
      totalAmount: amount,
      currency: /^(ZMW|ZK|K|KWACHA|ZAMBIAN KWACHA)$/i.test(String(result.currency || '').trim()) ? 'ZMW' : null,
      items: Array.isArray(result.items) ? result.items.slice(0, 40).map((item) => ({ label: String(item.label || '').slice(0, 100), quantity: finiteOptional(item.quantity), unitPrice: finiteOptional(item.unit_price), lineTotal: finiteOptional(item.line_total) })) : [],
      uncertainFields: Array.isArray(result.uncertain_fields) ? result.uncertain_fields.slice(0, 12).map((field) => String(field).slice(0, 80)) : [],
      confidence: Math.min(1, Math.max(0, Number(result.confidence) || 0)),
    });
  } catch {
    return res.status(502).json({ error: 'Receipt analysis timed out or returned unreadable data. You can enter it manually.' });
  }
}

function validIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function finiteOptional(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 1_000_000_000 ? number : null;
}

