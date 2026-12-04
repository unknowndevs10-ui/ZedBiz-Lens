import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Logo from '../components/common/Logo';
import { config } from '../config';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { configured, user, profile, profileLoading, signIn, signUp, signInWithGoogle, requestPasswordReset, updatePassword } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('reset') === '1') return 'new-password';
    return params.get('mode') === 'signup' ? 'signup' : 'signin';
  });
  const [values, setValues] = useState({ fullName: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'new-password' || !user || profileLoading) return;
    navigate(profile?.setupComplete ? '/app/dashboard' : '/setup', { replace: true });
  }, [mode, user, profile, profileLoading, navigate]);

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
    setError('');
    setMessage('');
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const result = await signUp(values);
        if (!result.session) setMessage('Check your email for a verification link, then sign in to finish setting up your business.');
        else navigate('/setup', { replace: true });
      } else if (mode === 'reset') {
        await requestPasswordReset(values.email);
        setMessage('If an account exists for that email, a password reset link is on its way.');
      } else if (mode === 'new-password') {
        await updatePassword(values.password);
        setValues((current) => ({ ...current, password: '' }));
        setMode('signin');
        setMessage('Your password was updated. Sign in with the new password.');
      } else {
        await signIn(values.email, values.password);
      }
    } catch (err) {
      setError(err.message || 'We could not complete that request. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError('');
    try { await signInWithGoogle(); } catch (err) { setError(err.message || 'Google sign-in is not available.'); }
  }

  if (configured && user && profileLoading) return <AuthLoading />;
  if (!configured && config.useMockData) {
    return (
      <AuthFrame>
        <Card className="auth-card p-6 sm:p-8">
          <span className="eyebrow">LOCAL DEMO</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Explore the workspace</h1>
          <p className="mt-2 text-sm leading-6 text-ink-muted">This build is using synthetic demo data. Secure account access appears when Supabase is configured for the deployment.</p>
          <Button className="mt-6 w-full" icon={ArrowRight} onClick={() => navigate('/app/dashboard')}>Open demo workspace</Button>
          <p className="mt-4 text-xs leading-5 text-ink-muted">Demo data stays in this browser and is not a secure account or real business record system.</p>
        </Card>
      </AuthFrame>
    );
  }
  if (!configured) return <AuthFrame><Card className="auth-card p-6 sm:p-8"><h1 className="text-xl font-bold">Sign-in is not configured</h1><p className="mt-2 text-sm text-ink-muted">This deployment needs its Supabase URL and publishable key before accounts can be used.</p><Link className="mt-5 inline-block text-sm font-bold text-brand-700" to="/">Back to home</Link></Card></AuthFrame>;

  const title = mode === 'signup' ? 'Set up your account' : mode === 'reset' ? 'Reset your password' : mode === 'new-password' ? 'Choose a new password' : 'Welcome back';
  const subtitle = mode === 'signup' ? 'Start with a secure account. We’ll guide you through your business profile next.' : mode === 'reset' ? 'We’ll send a secure reset link if this email is registered.' : mode === 'new-password' ? 'Use at least 12 characters for your new password.' : 'Sign in to continue to your business workspace.';

  return (
    <AuthFrame>
      <Card className="auth-card p-6 sm:p-8">
        <span className="eyebrow">SECURE WORKSPACE</span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">{subtitle}</p>

        {(mode === 'signin' || mode === 'signup') && <>
          <button type="button" onClick={google} className="google-auth focus-ring mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line text-sm font-bold transition-colors hover:border-brand/60">
            <GoogleMark /> Continue with Google
          </button>
          <div className="auth-divider my-5"><span>or use email</span></div>
        </>}

        <form onSubmit={submit} className="space-y-4">
          {mode === 'signup' && <label className="block text-sm font-semibold">Full name<input className="field mt-1.5 h-11" autoComplete="name" required value={values.fullName} onChange={(e) => update('fullName', e.target.value)} /></label>}
          <label className="block text-sm font-semibold">Email address<div className="relative mt-1.5"><Mail className="field-icon" aria-hidden="true" /><input className="field h-11 pl-10" type="email" autoComplete="email" required value={values.email} onChange={(e) => update('email', e.target.value)} /></div></label>
          {mode !== 'reset' && <label className="block text-sm font-semibold">{mode === 'new-password' ? 'New password' : 'Password'}<div className="relative mt-1.5"><LockKeyhole className="field-icon" aria-hidden="true" /><input className="field h-11 pl-10 pr-11" type={showPassword ? 'text' : 'password'} minLength={mode === 'signin' ? undefined : 12} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required value={values.password} onChange={(e) => update('password', e.target.value)} /><button type="button" onClick={() => setShowPassword((v) => !v)} className="password-toggle focus-ring" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{(mode === 'signup' || mode === 'new-password') && <span className="mt-1 block text-xs font-normal text-ink-muted">Use at least 12 characters. Never share your password.</span>}</label>}
          {error && <p role="alert" className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
          {message && <p role="status" className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">{message}</p>}
          <Button type="submit" className="w-full" loading={busy}>{mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'new-password' ? 'Save new password' : 'Sign in'}</Button>
        </form>

        <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
          {mode === 'signin' ? <><button type="button" className="auth-link" onClick={() => setMode('reset')}>Forgot password?</button><button type="button" className="auth-link" onClick={() => setMode('signup')}>Create account</button></> : mode !== 'new-password' ? <button type="button" className="auth-link" onClick={() => setMode('signin')}>Back to sign in</button> : null}
        </div>
        <div className="auth-trust mt-6 flex gap-2 border-t border-line pt-4 text-xs leading-5 text-ink-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" /> Your business information is kept behind your account and access controls.</div>
      </Card>
    </AuthFrame>
  );
}

function AuthFrame({ children }) {
  return <main className="auth-page min-h-screen px-4 py-8 sm:px-6"><div className="mx-auto flex w-full max-w-md flex-col"><Logo to="/" className="mb-8" />{children}<p className="mt-6 text-center text-xs text-ink-muted">UNKNOWNDEVS · ZedBiz Lens</p></div></main>;
}

function AuthLoading() {
  return <main className="auth-page flex min-h-screen items-center justify-center text-sm text-ink-muted"><span className="status-pulse mr-3" /> Checking your workspace…</main>;
}

function GoogleMark() {
  return <span aria-hidden="true" className="google-mark">G</span>;
}

