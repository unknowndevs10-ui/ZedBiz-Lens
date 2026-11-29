// Single place for runtime configuration. Components never read import.meta.env directly.
const toBool = (value, fallback) =>
  value === undefined || value === '' ? fallback : String(value).toLowerCase() === 'true';

export const config = {
  // Demo mode is the safe local default. A configured Supabase deployment uses
  // authenticated profile and ledger storage unless demo mode is explicitly set.
  supabaseEnabled: Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY),
  useMockData: toBool(import.meta.env.VITE_USE_MOCK_DATA, !(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)),
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, ''),
  currencyCode: 'ZMW',
  mockLatencyMs: 350,
};
