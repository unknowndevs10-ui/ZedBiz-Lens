import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { Field, Input, Select } from '../common/FormControls';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../../data/mockData';
import { todayISO } from '../../utils/format';
import { TAX_OPTIONS } from './TaxLabel';

export default function EditTransactionModal({ transaction, onClose, onSave }) {
  const [form, setForm] = useState(null);
  const [typeChanged, setTypeChanged] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (transaction) {
      setForm({
        description: transaction.description,
        type: transaction.type,
        category: transaction.category,
        amount: String(transaction.amount),
        date: transaction.date,
        taxable: transaction.taxable || 'taxable',
        entryKind: transaction.entryKind || 'sale',
        paymentStatus: transaction.paymentStatus || 'cash',
        standardRated: Boolean(transaction.standardRated),
        inputVatEligible: Boolean(transaction.inputVatEligible),
        smartInvoiceStatus: transaction.smartInvoiceStatus || 'unknown',
        smartInvoiceRef: transaction.smartInvoiceRef || '',
        supplierTpin: transaction.supplierTpin || '',
      });
      setErrors({});
      setTypeChanged(false);
      setSubmitError('');
    }
  }, [transaction]);

  if (!transaction || !form) return null;
  const baseCategories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const categories = baseCategories.includes(form.category) ? baseCategories : [...baseCategories, form.category];
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  function changeType(type) {
    const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    setTypeChanged(true);
    setForm((f) => ({ ...f, type, category: list.includes(f.category) ? f.category : list[0] }));
  }

  function validate() {
    const next = {};
    if (!form.description.trim()) next.description = 'Add a short description.';
    if (!(Number(form.amount) > 0)) next.amount = 'Enter an amount greater than zero.';
    if (!form.date) next.date = 'Choose a date.';
    else if (form.date > todayISO()) next.date = 'The date cannot be in the future.';
    if (transaction.classificationNeedsReview && !typeChanged) next.type = 'Choose Income or Expense to classify this note.';
    if (form.inputVatEligible && (!form.supplierTpin.trim() || !form.smartInvoiceRef.trim() || form.smartInvoiceStatus !== 'detected')) next.invoice = 'Confirm the invoice status and add the supplier TPIN and invoice reference.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setSubmitError('');
    try {
      const patch = { ...form, description: form.description.trim(), amount: Number(form.amount) };
      if (transaction.classificationNeedsReview) patch.taxReason = null;
      if (form.type !== 'income') { patch.taxable = null; patch.standardRated = false; }
      if (form.type === 'income') {
        patch.entryKind = form.paymentStatus === 'credit' ? 'customer_credit' : 'sale';
        patch.inputVatEligible = false;
      } else if (form.entryKind === 'personal_transfer') {
        patch.category = 'Owner personal withdrawal';
        patch.paymentStatus = 'unknown';
      }
      if (!patch.inputVatEligible) { patch.smartInvoiceStatus = 'unknown'; patch.smartInvoiceRef = ''; patch.supplierTpin = ''; }
      await onSave(patch);
      onClose();
    } catch (err) {
      setSubmitError(err.message || 'Could not save your changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title="Edit entry"
      description={transaction.status === 'pending' ? 'Fix anything that looks wrong, then confirm it from the review list.' : 'Changes update your dashboard straight away.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="edit-transaction-form" loading={saving}>Save changes</Button>
        </>
      }
    >
      <form id="edit-transaction-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Description" error={errors.description}>
          {(a) => <Input {...a} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={120} />}
        </Field>

        <div>
          <span className="mb-1.5 block text-[13px] font-semibold">Type</span>
          <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-1 rounded-md border border-line bg-surface p-1">
            {[['income', 'Income'], ['expense', 'Expense']].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={form.type === value}
                onClick={() => changeType(value)}
                className={`h-9 rounded text-sm font-semibold focus-ring ${form.type === value ? 'bg-white text-brand-700 shadow-card' : 'text-ink-muted'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {errors.type && <p role="alert" className="text-xs text-danger">{errors.type}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            {(a) => (
              <Select {...a} value={form.category} onChange={(e) => set('category', e.target.value)}>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Amount (ZMW)" error={errors.amount}>
            {(a) => <Input {...a} type="number" inputMode="decimal" min="0" step="0.01" value={form.amount} onChange={(e) => set('amount', e.target.value)} />}
          </Field>
        </div>

        {form.type === 'income' && (
          <Field label="Tax label" hint="Demo label only. You decide, and Finance rules will replace it.">
            {(a) => (
              <Select {...a} value={form.taxable} onChange={(e) => set('taxable', e.target.value)}>
                {TAX_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            )}
          </Field>
        )}

        {form.type === 'income' && <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sale payment status"><Select value={form.paymentStatus} onChange={(e) => set('paymentStatus', e.target.value)}><option value="cash">Paid now</option><option value="credit">Customer credit / tab</option><option value="mixed">Part paid</option><option value="unknown">Not sure</option></Select></Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={form.standardRated} onChange={(e) => set('standardRated', e.target.checked)} /> Standard-rated supply (16%)</label>
        </div>}

        {form.type === 'expense' && <div className="space-y-3 rounded-md border border-line p-3">
          <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={form.entryKind === 'personal_transfer'} onChange={(e) => setForm((f) => ({ ...f, entryKind: e.target.checked ? 'personal_transfer' : 'expense', category: e.target.checked ? 'Owner personal withdrawal' : (f.category === 'Owner personal withdrawal' ? 'Other expenses' : f.category) }))} /><span><strong>Owner personal withdrawal</strong><small className="mt-0.5 block text-xs text-ink-muted">Excluded from deductible costs and profit calculation.</small></span></label>
          <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={form.inputVatEligible} onChange={(e) => set('inputVatEligible', e.target.checked)} /><span><strong>Supplier purchase has a verified Smart Invoice</strong><small className="mt-0.5 block text-xs text-ink-muted">Input VAT uses this only after you confirm the invoice and supplier TPIN.</small></span></label>
          {form.inputVatEligible && <div className="grid gap-3 sm:grid-cols-2"><Field label="Supplier TPIN"><Input value={form.supplierTpin} maxLength={30} onChange={(e) => set('supplierTpin', e.target.value)} required /></Field><Field label="Smart Invoice reference"><Input value={form.smartInvoiceRef} maxLength={80} onChange={(e) => set('smartInvoiceRef', e.target.value)} required /></Field><div className="sm:col-span-2"><Field label="Invoice check"><Select value={form.smartInvoiceStatus} onChange={(e) => set('smartInvoiceStatus', e.target.value)}><option value="unknown">Not checked</option><option value="detected">Verified by owner</option><option value="needs_review">Needs review</option><option value="not_detected">Not present</option></Select></Field></div></div>}
          {errors.invoice && <p role="alert" className="text-xs text-danger">{errors.invoice}</p>}
        </div>}

        <Field label="Date" error={errors.date}>
          {(a) => <Input {...a} type="date" max={todayISO()} value={form.date} onChange={(e) => set('date', e.target.value)} />}
        </Field>

        {submitError && <p role="alert" className="text-[13px] font-medium text-danger">{submitError}</p>}
      </form>
    </Modal>
  );
}
