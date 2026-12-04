import { formatKwacha } from '../../utils/format';

export default function ReceiptSummary({ receiptData }) {
  if (!receiptData) return null;
  const items = Array.isArray(receiptData.items) ? receiptData.items : [];
  return (
    <details className="mt-2 rounded-md border border-line bg-surface/60 px-3 py-2 text-xs">
      <summary className="cursor-pointer font-semibold text-brand-700">
        Receipt details · {items.length} {items.length === 1 ? 'item' : 'items'}
      </summary>
      <div className="mt-2 space-y-1.5 text-ink-muted">
        <p>Supplier: <span className="font-medium text-ink">{receiptData.merchant || 'Not identified'}</span></p>
        {items.length > 0 && <ul className="list-inside list-disc space-y-1">
          {items.slice(0, 40).map((item, index) => (
            <li key={`${item.label || 'item'}-${index}`}>
              {item.label || 'Unlabelled item'}
              {item.quantity != null ? ` · Qty ${item.quantity}` : ''}
              {item.lineTotal != null ? ` · ${formatKwacha(item.lineTotal)}` : item.unitPrice != null ? ` · ${formatKwacha(item.unitPrice)} each` : ''}
            </li>
          ))}
        </ul>}
        {receiptData.uncertainFields?.length > 0 && <p className="text-amber-800">Please verify: {receiptData.uncertainFields.join(', ')}</p>}
        <p className="pt-1">AI extraction only. Check the paper receipt before confirming this expense. ZedBiz does not validate Smart Invoice status.</p>
      </div>
    </details>
  );
}
