import { useEffect, useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import Logo from '../components/common/Logo';
import { config } from '../config';
import { useAuth } from '../context/AuthContext';

const TASKS = ['Business profile saved', 'Choosing tools for your business', 'Preparing your first workspace view'];

export default function WorkspacePreparingPage() {
  const { configured, user, authLoading, profile, profileLoading } = useAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!configured || !user || !profile?.setupComplete) return undefined;
    const timers = [
      window.setTimeout(() => setActive(1), 480),
      window.setTimeout(() => setActive(2), 1050),
      window.setTimeout(() => navigate('/app/dashboard', { replace: true }), 2100),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [configured, user, profile, navigate]);

  if (authLoading || profileLoading) return <main className="prepare-page"><div className="prepare-shell"><span className="status-pulse" /> Loading saved setup…</div></main>;
  if (!configured) return config.useMockData ? <Navigate to="/app/dashboard" replace /> : <Navigate to="/auth" replace />;
  if (!user) return <Navigate to="/auth" replace />;
  if (!profile?.setupComplete) return <Navigate to="/setup" replace />;

  return (
    <main className="prepare-page min-h-screen px-4 py-8 sm:px-6">
      <div className="prepare-shell">
        <Logo to="/" />
        <div className="prepare-orbit" aria-hidden="true"><span /><i /><b /><em /></div>
        <p className="eyebrow mt-8">YOUR BUSINESS, YOUR WORKSPACE</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Setting up {profile.businessName || 'your workspace'}</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-ink-muted">We’re using the details you provided to prepare the right business tools. Confirmed records will drive your financial summaries; AI suggestions remain reviewable.</p>
        <div className="prepare-task-list" aria-live="polite">
          {TASKS.map((task, index) => <div className={`prepare-task ${active >= index ? 'is-active' : ''}`} key={task}><span className="prepare-check">{active > index ? <Check size={14} /> : active === index ? <span className="status-pulse" /> : String(index + 1)}</span><span>{task}</span></div>)}
        </div>
        <div className="prepare-bottom"><span><span className="status-pulse mr-2" /> Preparing a {profile.businessType?.replaceAll('-', ' ') || 'business'} workspace</span><span className="prepare-link">Continue automatically <ArrowUpRight size={14} /></span></div>
        <p className="prepare-note">Business verification with ZRA or Zamtel is not connected in this demo. Your profile is saved to your account.</p>
      </div>
    </main>
  );
}
