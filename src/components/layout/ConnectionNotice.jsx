import { useEffect, useState } from 'react';
import { CloudOff } from 'lucide-react';
import { useData } from '../../context/DataContext';

/** Connectivity and device-only draft feedback; never implies full cloud access offline. */
export default function ConnectionNotice() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const { pendingSyncCount = 0 } = useData();

  useEffect(() => {
    const markOnline = () => setOnline(true);
    const markOffline = () => setOnline(false);
    window.addEventListener('online', markOnline);
    window.addEventListener('offline', markOffline);
    return () => {
      window.removeEventListener('online', markOnline);
      window.removeEventListener('offline', markOffline);
    };
  }, []);

  if (online && !pendingSyncCount) return null;

  const message = pendingSyncCount
    ? `${pendingSyncCount} draft${pendingSyncCount === 1 ? ' is' : 's are'} saved on this device and waiting to sync. They will count only after sync and your confirmation.`
    : 'Cloud records may not load or save until you reconnect.';

  return (
    <div className="flex items-start gap-2 border-b border-amber-300/20 bg-amber-950/30 px-4 py-2 text-xs text-amber-100 sm:items-center sm:px-6" role="status" aria-live="polite">
      <CloudOff className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" aria-hidden="true" />
      <p><strong>{online ? 'Sync pending.' : 'Connection unavailable.'}</strong> {message}</p>
    </div>
  );
}

