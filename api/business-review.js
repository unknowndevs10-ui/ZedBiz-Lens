import { createClient } from '@supabase/supabase-js';

const CATEGORIES = new Set(['Stock purchases', 'Transport', 'Utilities', 'Rent', 'Wages', 'Marketing', 'Other']);
const LANGUAGE_NAMES = { en: 'English', bem: 'Bemba', nya: 'Nyanja' };
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function getGeminiModel() {
  const configured = process.env.GEMINI_MODEL?.trim();
  // Gemini 2.5 Flash is now legacy/restricted; keep old Vercel env values from
  // silently pinning the business manager to an unavailable model.
  return configured && !/^gemini-2\.5-/i.test(configured) ? configured : DEFAULT_GEMINI_MODEL;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST for a business review.' });

  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const modelKey = process.env.GEMINI_API_KEY;
  if (!supabaseUrl || !supabaseKey || !modelKey) return res.status(503).json({ error: 'The business review is not configured for this deployment.' });
  if (!token) return res.status(401).json({ error: 'Sign in before requesting a business review.' });
  const contentLength = Number(req.headers['content-length'] || 0);
  if (Number.isFinite(contentLength) && contentLength > 1024) return res.status(413).json({ error: 'This review request is too large.' });
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ error: 'A small JSON consent and language choice is required.' });
  if (req.body?.consented !== true) return res.status(400).json({ error: 'Confirm consent before sending a business summary to Gemini.' });

  const language = LANGUAGE_NAMES[req.body?.language] ? req.body.language : 'en';
  const db = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authError } = await db.auth.getUser(token);
  if (authError || !user) return res.status(401).json({ error: 'Your session could not be verified. Sign in again.' });

  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [profileResult, entriesResult] = await Promise.all([
    db.from('business_profiles').select('profile,completed').eq('user_id', user.id).maybeSingle(),
    db.from('business_entries').select('type,entry_kind,category,amount,transaction_date,status,source_type,payment_status')
      .eq('user_id', user.id).gte('transaction_date', since).order('transaction_date', { ascending: false }).limit(1000),
  ]);
  if (profileResult.error || entriesResult.error) return res.status(503).json({ error: 'Business records could not be loaded securely. Try again shortly.' });

  const rows = entriesResult.data || [];
  const confirmed = rows.filter((row) => row.status === 'confirmed' && row.type !== 'cash_count');
  if (!confirmed.length) return res.status(200).json({
    recommendations: [], evidence: {}, windowDays: 90, engine: 'gemini-business-review',
    message: 'Add and confirm a few business records first. Then the manager can review your actual activity.',
  });

  const { data: quotaAllowed, error: quotaError } = await db.rpc('consume_receipt_ai_quota');
  if (quotaError) return res.status(503).json({ error: 'The shared Gemini daily limit is not configured. Apply the receipt quota migrations first.' });
  if (!quotaAllowed) return res.status(429).json({ error: 'Today’s shared Gemini limit has been reached. Try again tomorrow.' });

  const income = confirmed.filter((row) => row.type === 'income' && row.entry_kind !== 'personal_transfer');
  const expense = confirmed.filter((row) => row.type === 'expense' && row.entry_kind !== 'personal_transfer');
  const credit = income.filter((row) => row.entry_kind === 'customer_credit' || row.payment_status === 'credit');
  const amount = (items) => items.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const totalSales = amount(income);
  const totalCosts = amount(expense);
  const stockCosts = amount(expense.filter((row) => row.category === 'Stock purchases'));
  const activeDays = new Set(confirmed.map((row) => row.transaction_date).filter(Boolean)).size;
  const pendingCount = rows.filter((row) => row.status === 'pending').length;
  const categorizedSpend = expense.reduce((result, row) => {
    const category = CATEGORIES.has(row.category) ? row.category : 'Other';
    result[category] = (result[category] || 0) + Number(row.amount || 0);
    return result;
  }, {});
  const evidence = {
    confirmedRecords: { label: 'Confirmed records', value: confirmed.length },
    activeDays: { label: 'Days with records', value: activeDays },
    salesAndCosts: { label: 'Income and expense entries', value: `${income.length} income · ${expense.length} expense` },
    stockPurchases: { label: 'Stock purchases', value: `K${stockCosts.toFixed(2)}` },
    costToSales: { label: 'Recorded costs vs sales', value: totalSales > 0 ? `${Math.min(999, Math.round(totalCosts / totalSales * 100))}%` : 'No confirmed sales yet' },
    customerCredit: { label: 'Credit sales recorded', value: `${credit.length} entries · K${amount(credit).toFixed(2)}` },
    pendingDrafts: { label: 'Drafts awaiting review', value: pendingCount },
    categorizedCosts: { label: 'Expense categories', value: Object.keys(categorizedSpend).length },
  };
  const profile = profileResult.data?.profile || {};
  const businessType = ['market-trader', 'retail-shop', 'service-business', 'private-sector'].includes(profile.businessType) ? profile.businessType : 'small-business';
  const activity = ['retail-trading', 'agriculture', 'services', 'consultancy', 'other'].includes(profile.activity) ? profile.activity : 'not specified';
  const aggregateContext = {
    business_type: businessType,
    activity,
    currency: 'ZMW',
    window_days: 90,
    confirmed_record_count: confirmed.length,
    active_days: activeDays,
    income_entry_count: income.length,
    income_total: Number(totalSales.toFixed(2)),
    expense_entry_count: expense.length,
    expense_total: Number(totalCosts.toFixed(2)),
    stock_purchase_total: Number(stockCosts.toFixed(2)),
    expense_categories: Object.fromEntries(Object.entries(categorizedSpend).map(([key, value]) => [key, Number(value.toFixed(2))])),
    credit_sales_count: credit.length,
    credit_sales_total: Number(amount(credit).toFixed(2)),
    pending_draft_count: pendingCount,
    evidence_keys: Object.keys(evidence),
  };
  const responseSchema = {
    type: 'OBJECT', properties: { recommendations: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      area: { type: 'STRING', enum: ['records', 'stock', 'customer-credit', 'cash-flow', 'tax-readiness', 'access'] },
      headline: { type: 'STRING' },
      observation: { type: 'STRING' },
      next_step: { type: 'STRING' },
      evidence_key: { type: 'STRING', enum: Object.keys(evidence) },
    }, required: ['area', 'headline', 'observation', 'next_step', 'evidence_key'] } } }, required: ['recommendations'],
  };

  const model = getGeminiModel();
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': modelKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `You are ZedBiz Lens's careful business manager. Give up to three practical recommendations for a small Zambian business. Respond in ${LANGUAGE_NAMES[language]}. Use only the supplied aggregate facts and choose an existing evidence_key for every card. Do not invent records, trends, dates, amounts, percentages, tax obligations, deadlines, laws, or integrations. Do not calculate or state any financial amount or percentage; the interface will show verified evidence separately. For tax-readiness, suggest organizing records or consulting Finance/ZRA only. Never claim to connect to ZRA or Zamtel. Keep language simple and respectful for a market trader or small business owner. Each recommendation must be an observation plus one doable next step. Never edit records, make decisions, or claim a suggestion was completed. Return only the requested JSON array. Facts: ${JSON.stringify(aggregateContext)}` }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema, temperature: 0.2, maxOutputTokens: 700 },
      }),
      signal: AbortSignal.timeout(20000),
    });
    const payload = await response.json();
    if (!response.ok) {
      const upstreamCode = String(payload.error?.status || 'unknown').slice(0, 40);
      console.error('Gemini business review request failed', { status: response.status, code: upstreamCode, model });
      if (response.status === 429) return res.status(503).json({ error: 'Gemini is temporarily rate-limited. Wait a minute and try again.' });
      if (response.status === 401 || response.status === 403) return res.status(503).json({ error: 'The Gemini connection needs an administrator update. Your records are safe; try again later.' });
      if (response.status === 400 || response.status === 404) return res.status(503).json({ error: 'The Gemini model configuration needs an administrator update. Your records are safe.' });
      return res.status(503).json({ error: 'Gemini is temporarily unavailable. Your records are safe; try again shortly.' });
    }
    const raw = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
    if (!raw) return res.status(502).json({ error: 'The business manager returned no recommendations. Try again later.' });
    const parsed = JSON.parse(raw);
    const recommendations = (Array.isArray(parsed.recommendations) ? parsed.recommendations : []).slice(0, 3).flatMap((item) => {
      const key = item?.evidence_key;
      if (!evidence[key]) return [];
      const fields = ['headline', 'observation', 'next_step'].map((field) => String(item[field] || '').trim());
      if (fields.some((value) => !value || value.length > 240 || /\d/.test(value))) return [];
      const area = ['records', 'stock', 'customer-credit', 'cash-flow', 'tax-readiness', 'access'].includes(item.area) ? item.area : 'records';
      return [{ area, headline: fields[0], observation: fields[1], nextStep: fields[2], evidence: evidence[key] }];
    });
    return res.status(200).json({
      recommendations,
      evidence,
      windowDays: 90,
      engine: 'gemini-business-review',
      message: recommendations.length ? 'Suggestions are based on confirmed records. Review them before acting.' : 'The manager could not produce a supported recommendation from these records. Add more detail or try later.',
    });
  } catch {
    return res.status(502).json({ error: 'The business manager timed out or returned unreadable advice. Try again later.' });
  }
}

