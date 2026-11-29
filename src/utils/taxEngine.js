import RULES from '../../tax_rules.json';
import { addDays, todayISO } from './format';

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const PERSONAL_WITHDRAWAL = /owner.?s?\s*(personal\s*)?(withdrawal|draw)|personal\s*(transfer|withdrawal)/i;
export const isOwnerWithdrawal = (tx) => tx.entryKind === 'personal_transfer' || PERSONAL_WITHDRAWAL.test(`${tx.category || ''} ${tx.description || ''}`);

export function calculateProgressiveIncomeTax(taxableProfit) {
  const income = Math.max(0, Number(taxableProfit) || 0);
  let tax = 0;
  let previousLimit = 0;
  for (const band of RULES.income_tax.individual_annual_bands) {
    const upper = band.to == null ? income : Math.min(income, band.to);
    const taxableInBand = Math.max(0, upper - Math.max(previousLimit, band.from));
    tax += taxableInBand * band.rate;
    if (band.to == null || income <= band.to) break;
    previousLimit = band.to;
  }
  return round2(tax);
}

export function buildTaxReadiness(confirmed, profile = null, basisDays = 90) {
  const end = todayISO();
  const start = addDays(end, -(basisDays - 1));
  const inWindow = confirmed.filter((tx) => tx.date >= start && tx.date <= end && tx.type !== 'cash_count');
  const incomeEntries = inWindow.filter((tx) => tx.type === 'income' && !isOwnerWithdrawal(tx));
  const expenses = inWindow.filter((tx) => tx.type === 'expense' && !isOwnerWithdrawal(tx));
  const excludedWithdrawals = inWindow.filter(isOwnerWithdrawal);
  const taxableIncome = incomeEntries.filter((tx) => tx.taxable !== 'not_taxable');
  const uncertainIncomeCount = taxableIncome.filter((tx) => tx.taxable === 'unsure' || tx.taxable == null).length;
  const sales = round2(taxableIncome.reduce((sum, tx) => sum + Number(tx.amount || 0), 0));
  const grossSales = round2(incomeEntries.reduce((sum, tx) => sum + Number(tx.amount || 0), 0));
  const cogs = round2(expenses.filter((tx) => tx.category === 'Stock purchases').reduce((sum, tx) => sum + Number(tx.amount || 0), 0));
  const deductibleExpenses = round2(expenses.reduce((sum, tx) => sum + Number(tx.amount || 0), 0));
  const operatingExpenses = round2(Math.max(0, deductibleExpenses - cogs));
  const grossProfit = round2(sales - cogs);
  const netProfit = round2(sales - deductibleExpenses);
  const annualizationFactor = 365 / basisDays;
  const annualizedTurnover = round2(sales * annualizationFactor);
  const annualizedTaxableProfit = round2(Math.max(0, netProfit) * annualizationFactor);

  const legalForm = profile?.legalForm || '';
  const activity = profile?.activity || '';
  const vatRegistered = profile?.vatRegistered === true;
  const businessProfileComplete = Boolean(legalForm && activity && typeof profile?.vatRegistered === 'boolean');
  const allowedForms = RULES.turnover_tax.eligible_legal_forms;
  const excludedActivities = RULES.turnover_tax.excluded_activities;
  const positiveCheckActivities = RULES.turnover_tax.eligible_activities_for_demo_check;
  const turnoverEligibilityReasons = [];
  if (!businessProfileComplete) turnoverEligibilityReasons.push('Complete the legal form, activity and VAT status to check eligibility.');
  if (businessProfileComplete && !allowedForms.includes(legalForm)) turnoverEligibilityReasons.push('This legal form is not included in the current illustrative Turnover Tax eligibility set.');
  if (businessProfileComplete && excludedActivities.includes(activity)) turnoverEligibilityReasons.push('This activity may be excluded from Turnover Tax.');
  if (businessProfileComplete && !excludedActivities.includes(activity) && !positiveCheckActivities.includes(activity)) turnoverEligibilityReasons.push(RULES.turnover_tax.activity_review_note);
  if (vatRegistered) turnoverEligibilityReasons.push('VAT-registered status requires a Finance/ZRA eligibility review.');
  if (annualizedTurnover > RULES.turnover_tax.annual_ceiling) turnoverEligibilityReasons.push('Annualized turnover is above the K5,000,000 reference ceiling.');
  const turnoverEligible = businessProfileComplete
    && allowedForms.includes(legalForm)
    && positiveCheckActivities.includes(activity)
    && !excludedActivities.includes(activity)
    && !vatRegistered
    && annualizedTurnover <= RULES.turnover_tax.annual_ceiling;

  const aboveTurnoverFloor = annualizedTurnover > RULES.turnover_tax.nil_band_upper;
  const turnoverScenarios = turnoverEligible && aboveTurnoverFloor ? {
    excessOnly: round2(Math.max(0, annualizedTurnover - RULES.turnover_tax.nil_band_upper) * RULES.turnover_tax.rate),
    totalTurnover: round2(annualizedTurnover * RULES.turnover_tax.rate),
  } : turnoverEligible ? { excessOnly: 0, totalTurnover: 0 } : null;

  const standardRatedSales = round2(taxableIncome.filter((tx) => tx.standardRated).reduce((sum, tx) => sum + Number(tx.amount || 0), 0));
  const annualizedStandardRatedSales = round2(standardRatedSales * annualizationFactor);
  const vatThreshold = RULES.vat.registration_threshold_annual;
  const vatProgress = vatThreshold ? (annualizedStandardRatedSales / vatThreshold) * 100 : 0;
  const vatTriggered = vatRegistered || annualizedStandardRatedSales >= vatThreshold;
  const smartInvoicePurchases = expenses.filter((tx) => tx.inputVatEligible
    && tx.smartInvoiceStatus === 'detected'
    && Boolean(tx.supplierTpin)
    && Boolean(tx.smartInvoiceRef));
  const inputVat = round2(smartInvoicePurchases.reduce((sum, tx) => sum + Number(tx.amount || 0) * RULES.vat.inclusive_vat_fraction, 0));
  const periodOutputVat = round2(taxableIncome.filter((tx) => tx.standardRated).reduce((sum, tx) => sum + Number(tx.amount || 0) * RULES.vat.inclusive_vat_fraction, 0));
  const periodVatPayable = round2(Math.max(0, periodOutputVat - inputVat));

  let incomeTax = null;
  if (businessProfileComplete && ['sole-trader', 'registered-business-name', 'limited-company'].includes(legalForm)) {
    if (legalForm === 'limited-company') {
      const rate = activity === 'agriculture' ? RULES.income_tax.corporate_agriculture_rate : RULES.income_tax.corporate_standard_rate;
      const profitTax = round2(annualizedTaxableProfit * rate);
      const matApplies = RULES.income_tax.minimum_alternative_tax_applies_to.includes(legalForm) && !turnoverEligible;
      const minimumAlternativeTax = matApplies ? round2(annualizedTurnover * RULES.income_tax.minimum_alternative_tax_rate) : 0;
      incomeTax = {
        schedule: activity === 'agriculture' ? 'Agriculture company rate · illustrative' : 'Standard company rate · illustrative',
        rate,
        profitTax,
        minimumAlternativeTax,
        estimate: Math.max(profitTax, minimumAlternativeTax),
        matApplies,
      };
    } else {
      const profitTax = calculateProgressiveIncomeTax(annualizedTaxableProfit);
      incomeTax = {
        schedule: 'Individual progressive annual bands · illustrative',
        rate: null,
        profitTax,
        minimumAlternativeTax: 0,
        estimate: profitTax,
        matApplies: false,
      };
    }
  }

  const basis = { start, end, days: basisDays, transactionCount: inWindow.length };
  const reasons = turnoverEligibilityReasons.length ? turnoverEligibilityReasons : ['Profile meets the current illustrative checks; confirm legal eligibility with Finance/ZRA.'];
  return {
    basis,
    accounting: {
      totalSales: grossSales,
      taxableSales: sales,
      cogs,
      allowableOperatingExpenses: operatingExpenses,
      totalAllowableDeductions: deductibleExpenses,
      grossProfit,
      netProfit,
      ownerWithdrawalsExcluded: round2(excludedWithdrawals.reduce((sum, tx) => sum + Number(tx.amount || 0), 0)),
    },
    turnover: { period: sales, annualised: annualizedTurnover },
    turnoverTax: {
      eligible: turnoverEligible,
      eligibilityReasons: reasons,
      annualCeiling: RULES.turnover_tax.annual_ceiling,
      annualFloor: RULES.turnover_tax.nil_band_upper,
      rate: RULES.turnover_tax.rate,
      scenarios: turnoverScenarios,
      aboveCeiling: annualizedTurnover > RULES.turnover_tax.annual_ceiling,
    },
    turnoverEstimate: {
      excessOnly: turnoverScenarios?.excessOnly ?? null,
      totalTurnover: turnoverScenarios?.totalTurnover ?? null,
      aboveCeiling: annualizedTurnover > RULES.turnover_tax.annual_ceiling,
    },
    vat: {
      threshold: vatThreshold,
      annualisedTurnover: annualizedStandardRatedSales,
      percent: vatProgress,
      remaining: round2(Math.max(0, vatThreshold - annualizedStandardRatedSales)),
      status: vatProgress >= 100 ? 'above' : vatProgress >= 80 ? 'approaching' : 'below',
      registered: vatRegistered,
      payableTriggered: vatTriggered,
      periodOutputVat,
      eligibleInputVat: inputVat,
      smartInvoiceInputCount: smartInvoicePurchases.length,
      payable: vatTriggered ? periodVatPayable : null,
      standardRate: RULES.vat.standard_rate,
    },
    incomeTax: {
    unlocked: Boolean(incomeTax),
      annualizedTaxableProfit,
      allowableDeductions: deductibleExpenses,
      schedule: incomeTax?.schedule || null,
      estimate: incomeTax?.estimate ?? null,
      profitTax: incomeTax?.profitTax ?? null,
      minimumAlternativeTax: incomeTax?.minimumAlternativeTax ?? null,
      matApplies: incomeTax?.matApplies ?? false,
      rate: incomeTax?.rate ?? null,
    },
    uncertainIncomeCount,
    disclaimer: RULES.meta.disclaimer,
    rules: { taxYear: RULES.meta.tax_year, lastVerified: RULES.meta.last_verified, sourceUrl: RULES.meta.source_url },
  };
}
