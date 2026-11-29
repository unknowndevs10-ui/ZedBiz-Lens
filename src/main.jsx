import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/manrope';
import './styles/index.css';
import App from './App';
import { DataProvider } from './context/DataContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { applyPreferences, PreferencesProvider, readPreferences } from './context/PreferencesContext';

applyPreferences(readPreferences());

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The app remains usable when browser storage or service workers are unavailable.
    });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PreferencesProvider>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <DataProvider>
              <Suspense fallback={null}>
                <App />
              </Suspense>
            </DataProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </PreferencesProvider>
  </StrictMode>,
);
