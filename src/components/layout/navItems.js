import { Boxes, FileText, Landmark, LayoutDashboard, ReceiptText } from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/app/dashboard', label: 'Today', icon: LayoutDashboard },
  { to: '/app/transactions', label: 'Records', icon: ReceiptText, badge: true },
  { to: '/app/stock-credit', label: 'Stock & credit', icon: Boxes },
  { to: '/app/tax', label: 'Tax', icon: Landmark },
  { to: '/app/reports', label: 'Insights', icon: FileText },
];
