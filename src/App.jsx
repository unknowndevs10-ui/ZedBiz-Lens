import { lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import AppShell from './components/layout/AppShell';
import WorkspaceGate from './components/layout/WorkspaceGate';
import ErrorBoundary from './components/common/ErrorBoundary';
import AuthPage from './pages/AuthPage';
import BusinessSetupPage from './pages/BusinessSetupPage';
import WorkspacePreparingPage from './pages/WorkspacePreparingPage';
import { useAuth } from './context/AuthContext';
import Logo from './components/common/Logo';

// Heavy pages (charts) load on demand to keep the first paint light.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const TransactionsPage = lazy(() => import('./pages/TransactionsPage'));
const TaxPage = lazy(() => import('./pages/TaxPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const StockCreditPage = lazy(() => import('./pages/StockCreditPage'));
const ScopePage = lazy(() => import('./pages/ScopePage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { authLoading } = useAuth();
  const [startupReady, setStartupReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setStartupReady(true), 650);
    return () => window.clearTimeout(timer);
  }, []);

  if (authLoading || !startupReady) return <main className="startup-screen" role="status"><div className="startup-orbit" aria-hidden="true"><i /><i /><i /></div><Logo to="/" /><span className="startup-loader"><i /><i /><i /></span><p>Preparing your business workspace</p></main>;

  return (
    <ErrorBoundary>
      <ScrollToTop />
      <a className="skip-link" href="#main-content">Skip to workspace content</a>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/setup" element={<BusinessSetupPage />} />
        <Route path="/preparing" element={<WorkspacePreparingPage />} />
        <Route element={<WorkspaceGate />}>
          <Route path="/app" element={<AppShell />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="stock-credit" element={<StockCreditPage />} />
            <Route path="scope" element={<ScopePage />} />
            <Route path="tax" element={<TaxPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ErrorBoundary>
  );
}
