import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const PreferencesContext = createContext(null);
const STORAGE_KEY = 'zedbiz-lens:preferences:v1';
const DEFAULTS = { theme: 'light', reduceMotion: false, textSize: 'normal' };

export function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      theme: saved?.theme === 'dark' ? 'dark' : 'light',
      reduceMotion: saved?.reduceMotion === true,
      textSize: saved?.textSize === 'large' ? 'large' : 'normal',
    };
  } catch {
    return DEFAULTS;
  }
}

export function applyPreferences(preferences) {
  const root = document.documentElement;
  root.dataset.theme = preferences.theme === 'dark' ? 'dark' : 'light';
  root.dataset.motion = preferences.reduceMotion ? 'reduced' : 'full';
  root.dataset.textSize = preferences.textSize === 'large' ? 'large' : 'normal';
}

export function PreferencesProvider({ children }) {
  const [preferences, setPreferencesState] = useState(readPreferences);

  useEffect(() => {
    applyPreferences(preferences);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)); } catch { /* preferences still work for this session */ }
  }, [preferences]);

  const setPreference = useCallback((key, value) => {
    setPreferencesState((current) => ({ ...current, [key]: value }));
  }, []);
  const value = useMemo(() => ({ preferences, setPreference }), [preferences, setPreference]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences must be used inside <PreferencesProvider>');
  return value;
}
