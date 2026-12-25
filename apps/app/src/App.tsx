import { Suspense, lazy, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { MunshiLoader, MunshiStartupSplash } from './components/Logo';
import { AutoCapture } from './lib/autoCapture';
import { SyncProvider } from './lib/SyncProvider';
import { Add } from './pages/Add';
import { Accounts } from './pages/Accounts';
import { Connect } from './pages/Connect';
import { History } from './pages/History';
import { Goals } from './pages/Goals';
import { Onboarding } from './pages/Onboarding';
import { Settings } from './pages/Settings';
import { Tour } from './pages/Tour';
import { Landing } from './pages/Landing';
import { Privacy } from './pages/Privacy';
import { Terms } from './pages/Terms';

// Charts are the only heavy dependency; keep them out of the first paint so
// "open app, type amount, save" stays fast on a mid-range phone.
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));

function PageFallback() {
  return (
    <MunshiLoader
      compact
      title="Loading Dashboard…"
      subtitle="Preparing charts & limits"
    />
  );
}

function ConnectDeepLinkBridge() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let sub: { remove: () => Promise<void> } | null = null;

    const openUri = (uri?: string) => {
      if (uri && uri.startsWith('munshi://connect')) {
        navigate(`/connect?raw=${encodeURIComponent(uri)}`, { replace: true });
      }
    };

    void AutoCapture.consumeConnectTarget()
      .then((res) => openUri(res?.uri))
      .catch(() => {});

    void AutoCapture.addListener('connectRequested', (data) => openUri(data?.uri))
      .then((handle) => {
        sub = handle;
      })
      .catch(() => {});

    return () => {
      void sub?.remove();
    };
  }, [navigate]);

  return null;
}

export function App() {
  return (
    <HashRouter>
      <MunshiStartupSplash />
      <ConnectDeepLinkBridge />
      <SyncProvider>
        <Routes>
          <Route path="/landing" element={<Landing />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/connect" element={<Connect />} />
          <Route path="/welcome" element={<Onboarding />} />
          <Route path="/tour" element={<Tour />} />
          <Route element={<Layout />}>
            <Route index element={<Add />} />
            <Route path="history" element={<History />} />
            <Route
              path="dashboard"
              element={
                <Suspense fallback={<PageFallback />}>
                  <Dashboard />
                </Suspense>
              }
            />
            <Route path="accounts" element={<Accounts />} />
            <Route path="goals" element={<Goals />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SyncProvider>
    </HashRouter>
  );
}
