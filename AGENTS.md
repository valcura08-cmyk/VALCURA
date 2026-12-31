# VALCURA Workspace Pipeline & Engineering Rules

You are working on the **VALCURA** e-commerce storefront (`https://www.valcura.shop`, Next.js 14 App Router, TypeScript, Tailwind CSS, Razorpay Standard Checkout, Supabase REST persistence + `data/store.json`).

## Aesthetic & Brand Defaults
- Use VALCURA's quiet-luxury parchment palette: warm cream `#FAF7F2`, sand borders `#E8DFD3`, espresso ink `#110D09` / `#1C1611`, and bronze gold `#8C6D42` (`Cormorant Garamond` serif + `Plus Jakarta Sans`).
- Keep messaging concise, refined, and free of clichés or unrequested buzzwords.
- Do not modify checkout pricing, promo rules (`src/lib/promos.ts`), or delivery validation rules (`src/lib/smartValidator.ts`) unless explicitly requested.

## Security & Server Integrity Rules
- Never trust client-submitted product prices, discount totals, or payment status; compute totals strictly server-side from `getEffectiveProducts()` and `src/lib/promos.ts` inside `src/app/api/orders/create/route.ts`.
- Never add un-migrated SQL column names to `extendedPayload` in `src/lib/cloudDb.ts` (`syncOrderToCloud`), because `PGRST204` triggers fallback to `corePayload` and omits `razorpay_order_id` and tracking fields. Store extra order metadata inside `items`/`history` JSON fields unless a matching SQL column exists.
- Never commit `.env*`, credentials, or private scratch files.

## Standard Prompt-to-Deploy Execution Pipeline
Unless the user asks for research/review only or introduces a genuine irreversible ambiguity, execute tasks end-to-end autonomously:
1. Implement the requested code/UI/content updates cleanly across all affected files.
2. Remove any superseded assets or dead modules using `npm run clean:unused` (or targeted file removal) so no junk remains.
3. Run full local verification:
   - `npm run clean:check`
   - `npm run typecheck`
   - On Windows PowerShell: `Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue; npm run build`
4. Inspect `git status --short` to verify only intended workspace files are modified/added.
5. Stage, commit with a concise message, and push to `origin main` so `.github/workflows/ci-deploy.yml` and Vercel auto-deploy to `https://www.valcura.shop`.
6. Use `-m 8` timeouts on any `curl.exe` live endpoint check (avoid Node `fetch()` for external host checks on Windows if blocked).
