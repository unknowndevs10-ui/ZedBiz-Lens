import { extractTransactions } from '../utils/mockExtraction';

/**
 * Transparent edge capture pipeline. This is a lightweight heuristic fallback,
 * not a trained model: it produces editable drafts and never writes confirmed
 * financial state. A future Python model can implement the same response shape.
 */
export function createBusinessDrafts({ text, sourceType = 'text' }) {
  const source = String(text || '').trim();
  if (source.length > 4000) throw new Error('Keep an entry under 4,000 characters.');
  if (source.length < 3) throw new Error('Add a little more detail before processing.');
  const parsed = extractTransactions(source);
  if (!parsed.transactions.length) {
    return { drafts: [], ignored: parsed.ignored, engine: 'local-rules-fallback', message: 'No Kwacha amounts were found. Add an amount such as K120 and try again.' };
  }
  const drafts = parsed.transactions.map((draft, index) => ({
    ...draft,
    sourceType,
    draftIndex: index,
    reviewRequired: true,
    rationale: draft.explanation || 'Parsed as a draft from the provided business note.',
  }));
  return {
    drafts,
    ignored: parsed.ignored,
    engine: 'local-rules-fallback',
    message: `${drafts.length} reviewable draft${drafts.length === 1 ? '' : 's'} prepared. Nothing is confirmed yet.`,
  };
}

export function getAITransparency() {
  return {
    mode: 'offline-rule-fallback',
    trainedModelConnected: false,
    financialMath: 'deterministic-tax-rules',
    humanApprovalRequired: true,
    unsupportedModules: ['Donut-based receipt parsing and Smart Invoice verification', 'locally validated ZMW XGBoost forecasts', 'live Zamtel and ZRA APIs'],
  };
}

/** Plain-language dashboard signals. These are explicit business rules, not a trained prediction model. */
export function evaluateBusinessSignals({ confirmed = [], pendingCount = 0 } = {}) {
  const signals = [];
  const sales = confirmed.filter((row) => row.type === 'income').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const stock = confirmed.filter((row) => row.type === 'expense' && row.category === 'Stock purchases').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const creditRows = confirmed.filter((row) => row.type === 'income' && (row.entryKind === 'customer_credit' || row.paymentStatus === 'credit'));

  if (pendingCount) signals.push({
    id: 'review-drafts', tone: 'amber', title: `${pendingCount} record${pendingCount === 1 ? '' : 's'} need your review`,
    body: 'AI-prepared drafts stay out of your totals until you confirm them.', why: 'Confirmed-entry boundary', action: 'Review drafts', href: '/app/transactions',
  });
  if (creditRows.length) signals.push({
    id: 'credit-records', tone: 'brand', title: `${creditRows.length} sale${creditRows.length === 1 ? '' : 's'} recorded on credit`,
    body: 'This is the amount sold on account in your ledger; repayments are not reconciled yet.', why: 'Based on entries marked customer credit', action: 'View credit records', href: '/app/stock-credit',
  });
  if (sales > 0 && stock / sales >= 0.65) signals.push({
    id: 'stock-cost-share', tone: 'amber', title: 'Stock purchases are a large share of recorded sales',
    body: `Confirmed stock costs are ${Math.round((stock / sales) * 100)}% of recorded sales in the selected ledger. Check supplier prices and selling prices.`,
    why: 'Confirmed stock purchases divided by confirmed sales', action: 'Review stock records', href: '/app/stock-credit',
  });
  if (!signals.length) signals.push({
    id: 'steady-records', tone: 'info', title: confirmed.length ? 'Your confirmed records are up to date' : 'Start with today’s business activity',
    body: confirmed.length ? 'New sales and costs will make the margin and tax-readiness picture more useful.' : 'Add a sale or cost. ZedBiz will prepare a draft for you to review.',
    why: confirmed.length ? 'No current review or cost-share signals crossed the rules shown here' : 'No confirmed entries are available yet', action: confirmed.length ? 'Open records' : 'Add an entry', href: confirmed.length ? '/app/transactions' : null,
  });
  return signals.slice(0, 3);
}
