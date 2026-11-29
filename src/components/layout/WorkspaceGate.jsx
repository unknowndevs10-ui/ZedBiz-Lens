import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { config } from '../../config';
import { useAuth } from '../../context/AuthContext';
import Button from '../common/Button';

export default function WorkspaceGate() {
  const { configured, user, authLoading, profile, profileLoading, profileError } = useAuth();
  const location = useLocation();

  if (!configured) return config.useMockData ? <Outlet /> : <Navigate to="/auth" replace state={{ from: location }} />;
  if (authLoading || (user && profileLoading)) return <GateState label="Checking your secure workspace" />;
  if (!user) return <Navigate to="/auth" replace state={{ from: location }} />;
  if (profileError) return <GateState label="We could not load your saved profile." error />;
  if (!profile?.setupComplete) return <Navigate to="/setup" replace />;
  return <Outlet />;
}

function GateState({ label, error = false }) {
  return <main className="auth-page flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-sm text-ink-muted" role={error ? 'alert' : 'status'}><div className="flex items-center"><span className={`status-pulse mr-3 ${error ? 'is-error' : ''}`} />{label}</div>{error && <Button variant="secondary" onClick={() => window.location.reload()}>Try again</Button>}</main>;
}
