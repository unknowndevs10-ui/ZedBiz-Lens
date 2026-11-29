import api from './api';
import { config } from '../config';
import { supabase } from './supabaseClient';
import { extractTransactions } from '../utils/mockExtraction';
import { getQueuedEntryDrafts, isConnectivityFailure, queueEntryDrafts, removeQueuedEntryDrafts } from './offlineQueue';

/**
 * Adapter between whatever the backend returns and the shape the UI uses.
 * Accepts both camelCase and snake_case so a FastAPI default does not break us.
 * Update this one function once the official response schema is agreed.
 */
export function normalizeTransaction(raw) {
  return {
    id: String(raw.id),
    businessId: raw.businessId ?? raw.business_id ?? raw.user_id ?? null,
    status: raw.status ?? 'pending', // 'pending' | 'confirmed' | 'rejected'
    type: raw.type, // 'income' | 'expense'
    category: raw.category,
    description: raw.description,
    amount: Number(raw.amount),
    date: raw.date ?? raw.transaction_date,
    confidence: raw.confidence ?? null, // 0..1 or null
    entryId: raw.entryId ?? raw.entry_id ?? null,
    entryKind: raw.entryKind ?? raw.entry_kind ?? 'sale',
    sourceType: raw.sourceType ?? raw.source_type ?? 'manual',
    paymentStatus: raw.paymentStatus ?? raw.payment_status ?? 'cash',
    standardRated: Boolean(raw.standardRated ?? raw.standard_rated),
    inputVatEligible: Boolean(raw.inputVatEligible ?? raw.input_vat_eligible),
    smartInvoiceStatus: raw.smartInvoiceStatus ?? raw.smart_invoice_status ?? 'unknown',
    smartInvoiceRef: raw.smartInvoiceRef ?? raw.smart_invoice_ref ?? null,
    supplierTpin: raw.supplierTpin ?? raw.supplier_tpin ?? null,
    source: raw.source ?? raw.original_text ?? null,
    sourceText: raw.sourceText ?? raw.source_text ?? raw.source ?? raw.original_text ?? null,
    receiptData: raw.receiptData ?? raw.receipt_data ?? null,
    explanation: raw.explanation ?? raw.rationale ?? null,
    classificationNeedsReview: Boolean(raw.classificationNeedsReview || /classification pending:/i.test(raw.taxReason ?? raw.tax_reason ?? '')),
    taxable: raw.taxable ?? null, // 'taxable' | 'not_taxable' | 'unsure' | null (not classified)
    taxReason: raw.taxReason ?? raw.tax_reason ?? null,
    synthetic: Boolean(raw.synthetic),
    localOnly: Boolean(raw.localOnly),
    syncState: raw.syncState ?? (raw.localOnly ? 'waiting' : 'synced'),
    createdAt: raw.createdAt ?? raw.created_at ?? null,
  };
}

async function ownerId() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user?.id) throw new Error('Your secure session expired. Sign in again.');
  return data.user.id;
}

async function resolve(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message || 'Could not save this record.');
  return data;
}

const liveLedger = {
  async listBusinesses() {
    const id = await ownerId();
    const row = await resolve(supabase.from('business_profiles').select('profile,completed').eq('user_id', id).maybeSingle());
    return row?.completed && row.profile ? [{ id, name: row.profile.businessName || 'My business', kind: row.profile.businessType || 'business', profile: row.profile }] : [];
  },
  async getTransactions({ businessId }) {
    const rows = await resolve(supabase.from('business_entries').select('*').eq('user_id', businessId).order('transaction_date', { ascending: false }).limit(2000));
    return rows.map((row) => normalizeTransaction({ ...row, date: row.transaction_date, business_id: row.user_id }));
  },
  async submitEntry({ businessId, text, sourceType = 'text', sourceDate, receiptData }) {
    const parsed = extractTransactions(String(text));
    if (!parsed.transactions.length) throw new Error('No amount found. Include a Kwacha amount, for example “sold tomatoes K120”.');
    const groupId = crypto.randomUUID();
    const rows = parsed.transactions.map((item) => ({
      id: crypto.randomUUID(), user_id: businessId, entry_group_id: groupId, type: item.type, entry_kind: item.entryKind || (item.type === 'income' ? 'sale' : 'expense'),
      category: item.category, description: item.description, amount: item.amount, transaction_date: sourceDate || item.date,
      status: 'pending', confidence: item.confidence, source_type: sourceType, source_text: String(text).slice(0, 4000), payment_status: item.paymentStatus || 'cash',
      receipt_data: sourceType === 'receipt' ? receiptData ?? null : null,
      taxable: item.taxable ?? null, tax_reason: item.taxReason ?? null,
    }));
    const saveLocally = async () => {
      await queueEntryDrafts(businessId, rows);
      return { entryId: groupId, text, queuedOffline: true, transactions: rows.map((row, index) => normalizeTransaction({ ...row, date: row.transaction_date, business_id: row.user_id, explanation: parsed.transactions[index]?.explanation, localOnly: true, syncState: 'waiting' })) };
    };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return saveLocally();
    try {
      // Stable row IDs make retries after a lost response idempotent.
      const saved = await resolve(supabase.from('business_entries').upsert(rows, { onConflict: 'id' }).select('*'));
      return { entryId: groupId, text, queuedOffline: false, transactions: saved.map((row, index) => normalizeTransaction({ ...row, date: row.transaction_date, business_id: row.user_id, explanation: parsed.transactions[index]?.explanation })) };
    } catch (error) {
      if (!isConnectivityFailure(error)) throw error;
      return saveLocally();
    }
  },
  queuedEntryDrafts(userId) { return getQueuedEntryDrafts(userId); },
  async syncQueuedEntryDrafts(expectedUserId) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return { synced: 0 };
    const id = expectedUserId || await ownerId();
    const drafts = await getQueuedEntryDrafts(id);
    if (!drafts.length) return { synced: 0 };
    const authenticatedId = await ownerId();
    if (authenticatedId !== id) throw new Error('Sign in to the account that created these offline drafts before syncing them.');
    const rows = drafts.map(({ localOnly, syncState, ...row }) => row);
    const saved = await resolve(supabase.from('business_entries').upsert(rows, { onConflict: 'id' }).select('id'));
    await removeQueuedEntryDrafts(id, saved.map((row) => row.id));
    return { synced: saved.length };
  },
  async updateTransaction(id, patch) {
    const uid = await ownerId();
    const names = { date: 'transaction_date', entryKind: 'entry_kind', sourceType: 'source_type', paymentStatus: 'payment_status', smartInvoiceStatus: 'smart_invoice_status', smartInvoiceRef: 'smart_invoice_ref', supplierTpin: 'supplier_tpin', standardRated: 'standard_rated', inputVatEligible: 'input_vat_eligible', taxReason: 'tax_reason', confirmedAt: 'confirmed_at' };
    const row = Object.fromEntries(Object.entries(patch).map(([key, value]) => [names[key] || key, value]));
    const saved = await resolve(supabase.from('business_entries').update(row).eq('id', id).eq('user_id', uid).select('*').single());
    return normalizeTransaction({ ...saved, date: saved.transaction_date, business_id: saved.user_id });
  },
  async confirmTransaction(id, patch = {}) { return this.updateTransaction(id, { ...patch, status: 'confirmed', confirmedAt: new Date().toISOString() }); },
  async rejectTransaction(id) { return this.updateTransaction(id, { status: 'rejected' }); },
};

export const transactionService = {
  listBusinesses: () => config.useMockData ? api.listBusinesses() : liveLedger.listBusinesses(),

  async list(businessId) {
    const rows = config.useMockData ? await api.getTransactions({ businessId }) : await liveLedger.getTransactions({ businessId });
    const normalized = rows.map(normalizeTransaction);
    if (config.useMockData) return normalized;
    let queued = [];
    try {
      queued = (await liveLedger.queuedEntryDrafts(businessId)).map(normalizeTransaction);
    } catch {
      // IndexedDB may be unavailable in private browsing or a restricted browser.
      // Cloud records remain usable; a new offline capture will report the storage error.
    }
    const knownIds = new Set(normalized.map((row) => row.id));
    return [...normalized, ...queued.filter((row) => !knownIds.has(row.id))]
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  },

  /** Submit a free-text business entry; resolves with extracted, still-pending transactions. */
  async submitEntry({ businessId, text, sourceType = 'text', sourceDate, receiptData }) {
    const res = config.useMockData ? await api.submitEntry({ businessId, text, sourceType, sourceDate, receiptData }) : await liveLedger.submitEntry({ businessId, text, sourceType, sourceDate, receiptData });
    return { entryId: res.entryId ?? res.entry_id, text: res.text ?? text, queuedOffline: Boolean(res.queuedOffline), transactions: (res.transactions || []).map(normalizeTransaction) };
  },

  async update(id, patch) {
    return normalizeTransaction(config.useMockData ? await api.updateTransaction(id, patch) : await liveLedger.updateTransaction(id, patch));
  },

  async confirm(id, patch) {
    return normalizeTransaction(config.useMockData ? await api.confirmTransaction(id, patch) : await liveLedger.confirmTransaction(id, patch));
  },

  async reject(id) {
    return normalizeTransaction(config.useMockData ? await api.rejectTransaction(id) : await liveLedger.rejectTransaction(id));
  },

  syncQueued(userId) {
    if (config.useMockData) return Promise.resolve({ synced: 0 });
    return liveLedger.syncQueuedEntryDrafts(userId);
  },

  resetDemo() {
    if (!config.useMockData) return Promise.reject(new Error('Resetting demo data is only available in mock mode.'));
    return api.resetDemoData();
  },
};

