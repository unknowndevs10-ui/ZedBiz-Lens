# ZedBiz Lens — UNKNOWNDEVS

ZedBiz Lens is a mobile-first business records and financial-readiness workspace for Zambian small businesses, market traders, and shops. It turns everyday notes into owner-reviewed ledger drafts, then uses confirmed records for financial summaries and illustrative tax-readiness estimates.

## Product workflow

1. Create an account or sign in.
2. Complete the guided owner and business profile before entering the workspace.
3. Add a text or voice note in the words you use in your business.
4. Review, edit, and explicitly confirm each extracted record.
5. Confirmed records update the dashboard, stock-spend and credit view, and deterministic tax estimates.

Pending AI-assisted drafts never change confirmed totals. Owners can correct or reject any draft.

## Technology

- React 18, Vite, Tailwind CSS, Recharts, Lucide, and Manrope.
- Supabase Auth and Postgres for account profiles and an owner-scoped ledger protected by Row Level Security.
- `tax_rules.json` plus `src/utils/taxEngine.js` for deterministic tax and accounting calculations. AI does not compute tax.
- A small offline rule fallback in `src/services/aiEngine.js` for explainable text-to-draft capture. It is not a trained model.
- An authenticated Gemini receipt extraction endpoint at `api/receipt.js`. It extracts reviewable purchase details only; it does not validate Smart Invoice status or compute tax. Images are not written to the ledger or object storage.
- An on-demand Gemini business review that receives only 90-day aggregates after explicit consent and returns read-only, evidence-linked suggestions. It does not change records or compute tax.
- A device-level Settings page with light/dark themes, reduced motion, larger text, and a local JSON business backup.
- A PWA manifest and a service worker that caches the static app shell. The service worker does not cache authentication or ledger API responses.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
npm run build
npm run preview
```

Copy `.env.example` to `.env.local` and add the Supabase project URL and publishable key to use authenticated storage. Never put a Supabase service-role key in a browser environment file.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
VITE_USE_MOCK_DATA=false
```

When those values are absent, the app starts in clearly labelled synthetic demo mode and saves demo changes in this browser. Supabase OAuth providers and redirect URLs must also be configured in the Supabase dashboard before Google sign-in will work.

## Main views

| Route | Purpose |
| --- | --- |
| `/` | Product landing page |
| `/auth` | Sign in, account creation, Google OAuth, and password reset |
| `/setup` | Required guided owner and business profile |
| `/app/dashboard` | Daily financial overview from confirmed entries |
| `/app/transactions` | Review, edit, confirm, reject, and inspect ledger entries |
| `/app/stock-credit` | Stock-spend and recorded customer-credit overview |
| `/app/tax` | Deterministic illustrative tax-readiness view and printable conversation brief |
| `/app/reports` | Financial and tax report previews and PDF downloads |
| `/app/account` | Account email, saved business profile, verification status, and profile editing |

## Visual assets

- Market photography: [Unsplash market collection](https://unsplash.com/s/photos/nigerian-market), served as a resized image from the Unsplash CDN.
- Neighborhood shop photography: [Unsplash shop photo](https://unsplash.com/photos/a-woman-sitting-at-a-counter-in-a-store-EOkN2pRjFsg), served as a resized image from the Unsplash CDN.
- Photos are representative imagery, not ZedBiz customers or evidence of a Zambian deployment. Cards load images lazily and fall back to a local branded surface when unavailable. See the [Unsplash License](https://unsplash.com/license).

## Calculation boundaries

The calculator reads confirmed entries only. It separates stock costs from operating expenses, excludes owner personal withdrawals from deductible costs, annualizes the selected record window, shows both requested Turnover Tax scenarios, tracks VAT threshold progress, and estimates VAT only when marked registered or the configured threshold is reached. Supplier input VAT requires a confirmed purchase flagged with a Smart Invoice status, reference, and supplier TPIN. Individual bands, company rates, and the minimum alternative tax floor are read from `tax_rules.json`.

These are **illustrative estimates, not tax advice or a tax return**. Finance must review the mirrored rules and eligibility assumptions before relying on them. ZedBiz Lens does not file returns or connect to ZRA systems.

## AI, connectivity, and current limits

- Text parsing supports a small set of English and Zambian-market phrase cues. Its confidence and explanations are heuristic. Browser speech recognition depends on browser support and may use an external browser speech service.
- Donut receipt extraction, locally validated Zambian XGBoost forecasting, and live Zamtel/ZRA integrations are not connected. The app does not claim those models are trained or validated.
- Gemini receipt extraction and the on-demand business review are separate services, not Donut. They require `GEMINI_API_KEY`, Supabase server-side URL/publishable-key variables, and the receipt quota migrations. Receipt images are sent to Google Gemini only after explicit scan consent. The business review sends only 90-day aggregates after explicit review consent; names, contact details, notes and receipt photos are not sent. Both features share a limit of five Gemini requests per authenticated user and 100 requests total per Zambia-local day. Receipt extraction remains a pending draft for owner review; business recommendations are read-only suggestions. Bemba and Nyanja response options are experimental and need review by fluent local speakers.
- In Supabase mode, new unconfirmed text/voice/receipt-derived drafts can be saved in this account-scoped browser's IndexedDB while disconnected and synced with stable IDs after reconnecting. They stay pending until the owner reviews and confirms them. Offline drafts are stored on the device (not encrypted by ZedBiz); protect shared devices and browser profiles. Workspace/profile and cloud-ledger reads still require connectivity. Only the static app shell is cached for offline reopening.
- The stock view reports categorized stock spending, not quantities or inventory on hand. Credit sales are visible, but repayments and partial settlements are not reconciled yet.
- The current XGBoost pilot was trained on UK retail data and failed to beat its seasonal-naive baseline. It is research-only and is not used for ZMW tax or financial calculations.

## Security notes

- All browser database access uses the Supabase publishable key and the user's authenticated session.
- `business_profiles` and `business_entries` use Row Level Security; ledger policies scope read/write access to `auth.uid()`.
- Profile fields and ledger notes are user-provided data. Do not include sensitive data that is not needed for the demo.
- Never use editable user metadata for authorization. Do not add a service-role key to frontend code or deploy-time `VITE_` variables.
- Receipt requests require a verified Supabase access token. Gemini credentials are read only by the Vercel function from server environment variables. Apply all SQL migrations before enabling the receipt endpoint.

## Deployment

This is a Vite single-page app. Hosting must rewrite workspace routes to `index.html`. Configure the three public Supabase environment values in the hosting provider, then deploy a preview first and verify sign-up, sign-in, profile completion, ledger isolation, entry confirmation, tax calculation, and PDF generation before promoting it.

For authenticated Gemini receipt extraction, configure `GEMINI_API_KEY` as a **server-only** Vercel environment variable. The function also reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or the existing `VITE_` equivalents). Do not prefix the Gemini key with `VITE_`. `npm run dev` does not run Vercel Functions; use `vercel dev` for local end-to-end receipt API work.

