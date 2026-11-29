// Offline, explainable English/Bemba/Nyanja phrase parser. It creates drafts,
// never confirmed entries. It is a practical phrase lexicon, not a language model.
import { addDays, todayISO } from './format';

const AMOUNT = /(?:\bK|\bZMW\s?|\bZK\s?)\s?(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s?(?:kwacha|zmw)\b/i;
const HAS_CURRENCY_MARK = /\bK\s?\d|\bZMW|\bZK|kwacha/i;
const SPLITTER = /,(?!\d{3}\b)|;|\n|\.(?!\d)|\s+(?:and|then|na|ndipo|elyo|nangu)\s+/i;

const CUES = {
  sale: [
    /\b(sold|sale|sales|sell|selling|revenue|earned|customer bought|client paid)\b/i,
    /\b(?:nda|nd|na|wa|a|twa)?gulits(?:a|e|idwa|itsa)\b/i, // Nyanja / Town Nyanja: sell
    /\b(?:nda|na)?gulisa\b/i, // Common colloquial spelling used in mixed market notes
    /\b(?:na|n|twa|ba)?shitish(?:a|e|isha|ile)\b/i, // Bemba: sell
    /\b(?:ndalandira|nalandira|talandira|received cash|money received)\b/i,
  ],
  purchase: [
    /\b(bought|buy|purchase|purchased|restock|restocked|supplier purchase)\b/i,
    /\b(?:nda|nd|na|wa|a|twa)?gul(?:a|e|ira|idwa)\b/i, // Nyanja: buy
    /\b(?:na|n|twa|ba)?shit(?:a|e|ile)\b/i, // Bemba: buy
  ],
  paid: [
    /\b(paid|pay|spent|expense|cost|charged|fee)\b/i,
    /\b(?:nda|ndi|nd|na|twa|a)?lipir(?:a|e|idwa|itsa)\b/i, // Nyanja: pay
    /\b(?:na|n|twa|ba)?fut(?:a|ile|wa)\b/i, // Bemba: pay
  ],
  customerTook: [
    /\b(customer|client|took|collected|taken by|watenga|atenga|anatenga)\b/i,
    /\b(?:wa|a|ana)?teng(?:a|e|edwa)\b/i, // Nyanja: take/collect
  ],
  credit: [
    /\b(credit|on tab|customer tab|pay later|owed|loan|borrowed|ngongole)\b/i,
    /\bpa\s+ngongole\b/i,
  ],
  personalVerb: [
    /\b(sent|transfer(?:red)?|withdraw(?:al)?|took|gave|moved)\b/i,
    /\b(?:nda|na|n)?tum(?:a|iza|ile)\b/i, // send/remit
  ],
  personalRef: [
    /\b(personal|myself|wife|husband|family|home|owner|my money|banja|mkazi|mwamuna|kwanga|zanga)\b/i,
    /\b(?:ku|kwa)\s+(?:banja|mkazi|mwamuna|nyumba|ine)\b/i,
    /\bng'anda\b/i,
  ],
  nonTaxable: [
    /\b(gift|refund|capital|reimburse(?:ment)?|loan|borrowed)\b/i,
    /\b(?:ndalandira|nalandira|received|got|borrowed|ndatenga)\b.*\b(?:ngongole|loan|capital|refund)\b/i,
  ],
  service: [
    /\b(service|hair|braid|braided|weave|relaxer|plait|plaited|styled|wash|client|treatment|consultancy|repair|lesson)\b/i,
    /\b ntchito\b/i,
  ],
};

const EXPENSE_CATEGORY_RULES = [
  [/rent|lendi|renti/i, 'Rent'],
  [/electric|zesco|water|amanzi|madzi|magetsi|airtime|data bundle|bill|tokens|wifi/i, 'Utilities'],
  [/wage|salary|assistant|helper|staff|malipiro|amalipilo/i, 'Wages'],
  [/levy|market fee|council|ticket|msika|msonkho wa msika/i, 'Market fees'],
  [/transport|fuel|taxi|\bbus\b|minibus|fare|delivery|ride|ulendo|basi|ubusendo/i, 'Transport'],
  [/momo fee|transaction fee|service charge|withdrawal fee|transfer fee|airtel fee|mtn fee|zamtel fee/i, 'Mobile money fees'],
  [/stock|goods|inventory|wholesale|supplies|restock|bought|buy|purchase|products|extensions|katundu|zogulitsa|zogula|masamba|tomato|fish|maize|chimanga/i, 'Stock purchases'],
];

const hasCue = (text, cues) => cues.some((pattern) => pattern.test(text));
const detectLanguage = (text) => {
  const nyanja = /\b(?:ndagulits|ndagul|ndalipir|ndalandir|ngongole|watenga|ndatuma|ndipo|zogula|katundu|ndalama|banja|msika|magetsi|madzi)\w*\b/i.test(text);
  const bemba = /\b(?:nashit|twashit|shitish|nafuta|nalipe|ng'anda|ifintu|umulilo|ubusendo)\w*\b/i.test(text);
  if (nyanja && bemba) return 'mixed (Bemba/Nyanja/English)';
  if (nyanja) return 'Nyanja/English';
  if (bemba) return 'Bemba/English';
  return 'English or mixed';
};

function parseAmount(segment) {
  const match = segment.match(AMOUNT);
  if (!match) return null;
  const value = Number((match[1] || match[2]).replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
}

function tidy(segment) {
  const cleaned = segment.replace(/^\s*(i|we|also|plus|ndipo|elyo|na)\s+/i, '').replace(/\s+/g, ' ').trim();
  const text = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function classifySegment(segment, amount, today) {
  const personal = hasCue(segment, CUES.personalVerb) && hasCue(segment, CUES.personalRef);
  const sale = hasCue(segment, CUES.sale);
  const purchase = hasCue(segment, CUES.purchase);
  const paid = hasCue(segment, CUES.paid);
  const credit = hasCue(segment, CUES.credit);
  const customerTook = hasCue(segment, CUES.customerTook);
  const service = hasCue(segment, CUES.service);
  const nonTaxable = hasCue(segment, CUES.nonTaxable) && !sale;
  const ambiguous = !personal && !sale && !purchase && !paid && !(credit && customerTook) && !nonTaxable;
  const creditSale = !personal && credit && (sale || customerTook);
  const creditPurchase = !personal && credit && purchase;
  const income = !personal && (sale || creditSale || (nonTaxable && /received|got|ndalandira|nalandira/i.test(segment)));

  let category = 'Unclassified - review required';
  let categoryMatched = false;
  if (personal) {
    category = 'Owner personal withdrawal';
    categoryMatched = true;
  } else if (income) {
    category = service ? 'Services' : 'Sales';
    categoryMatched = true;
  } else if (!ambiguous) {
    const rule = EXPENSE_CATEGORY_RULES.find(([pattern]) => pattern.test(segment));
    categoryMatched = Boolean(rule);
    category = rule ? rule[1] : (purchase ? 'Stock purchases' : 'Other expenses');
  }

  let confidence = 0.54;
  if (income || purchase || paid || personal) confidence += 0.18;
  if (categoryMatched) confidence += 0.12;
  if (HAS_CURRENCY_MARK.test(segment)) confidence += 0.08;
  if (ambiguous) confidence = 0.5;
  confidence = Math.min(0.92, Math.max(0.5, Number(confidence.toFixed(2))));

  let explanation;
  if (ambiguous) explanation = 'The note contains an amount, but the Bemba/Nyanja/English cues do not clearly identify a sale, cost, or owner transfer. Edit the type before confirming.';
  else if (personal) explanation = 'Matched a personal-transfer cue and a personal recipient. Owner withdrawals are excluded from deductible expenses.';
  else if (creditSale) explanation = 'Matched sale/customer-took and credit cues. This remains a customer-credit draft until you confirm it.';
  else if (creditPurchase) explanation = 'Matched purchase and credit cues. This is a supplier purchase recorded as payable, not a cash payment.';
  else if (nonTaxable) explanation = 'Matched a loan, refund, gift, or capital cue. It is marked for tax review and excluded from taxable turnover.';
  else explanation = `Matched ${income ? 'sale/service' : 'expense'} cues${HAS_CURRENCY_MARK.test(segment) ? ' and a Kwacha amount' : ''}. Review this draft before it changes totals.`;

  const taxReason = ambiguous
    ? 'Classification pending: choose whether this record is income or expense before confirming.'
    : nonTaxable ? 'Possible loan, gift, refund, or capital receipt; owner review required.'
      : income ? 'Sale or service receipt; confirm its tax treatment.' : null;

  return {
    type: income ? 'income' : 'expense',
    entryKind: personal ? 'personal_transfer' : creditSale ? 'customer_credit' : category === 'Mobile money fees' ? 'momo_fee' : income ? 'sale' : 'expense',
    paymentStatus: creditSale || creditPurchase ? 'credit' : 'cash',
    category,
    description: tidy(segment),
    amount,
    date: /\b(yesterday|dzulo)\b/i.test(segment) ? addDays(today, -1) : today,
    confidence,
    taxable: income ? (nonTaxable ? 'not_taxable' : ambiguous ? 'unsure' : 'taxable') : null,
    taxReason,
    classificationNeedsReview: ambiguous,
    explanation,
    languageDetected: detectLanguage(segment),
  };
}

export function extractTransactions(text) {
  const today = todayISO();
  const transactions = [];
  const ignored = [];
  for (const raw of String(text).split(SPLITTER)) {
    const segment = raw.trim();
    if (!segment) continue;
    const amount = parseAmount(segment);
    if (!amount) {
      ignored.push(segment);
      continue;
    }
    transactions.push(classifySegment(segment, amount, today));
  }
  return { transactions, ignored, languageDetected: detectLanguage(String(text)) };
}
