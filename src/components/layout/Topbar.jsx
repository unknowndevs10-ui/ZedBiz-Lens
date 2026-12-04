import Logo from '../common/Logo';
import BusinessSwitcher from './BusinessSwitcher';
import { Link } from 'react-router-dom';
import { Settings2 } from 'lucide-react';

/** Phones and tablets: logo plus business switcher. Navigation lives in MobileNav. */
export default function Topbar() {
  return (
    <header className="sticky top-8 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-line bg-white px-4 py-2.5 pt-[max(.625rem,env(safe-area-inset-top))] lg:hidden">
      <Logo to="/app/dashboard" />
      <div className="min-w-0 flex-1 max-w-60">
        <BusinessSwitcher compact />
      </div>
      <Link to="/app/settings" aria-label="Workspace settings" className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-md text-ink-muted hover:bg-surface hover:text-ink">
        <Settings2 className="h-5 w-5" aria-hidden="true" />
      </Link>
    </header>
  );
}
