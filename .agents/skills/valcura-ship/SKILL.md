---
name: valcura-ship
description: >-
  Standard VALCURA verification, cleanup, git commit, GitHub push, and Vercel
  production deployment workflow. Use whenever changes in the VALCURA repository
  are ready to verify, clean, commit, and ship to live production.
---

# VALCURA Ship & Verify Pipeline

Follow these steps whenever deploying VALCURA changes to GitHub (`origin main`) and Vercel (`https://www.valcura.shop`).

## 1. Clean Unused Assets & Verify Build
Run from the workspace root:

```powershell
npm run clean:check
npm run typecheck
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm run build
```

- If `clean:check` reports unused assets in `public/` or unused modules in `src/`, remove dead files with `npm run clean:unused` (only after verifying they are truly superseded).
- Clearing `.next` before `npm run build` avoids Windows OneDrive `EINVAL` `readlink` errors.

## 2. Hygiene & Secret Check
Run `git status --short` and verify:
- Zero `.env*`, credential files, `Thumbs.db`, `.tmp`, or `.bak` files are staged.
- Only intended source, data, and `public/` assets appear.

## 3. Commit & Push to Production
```powershell
git add -A
git commit -m "<concise type: summary>"
git push origin main
git log -1 --oneline
```

Pushing to `main` triggers [.github/workflows/ci-deploy.yml](../../../.github/workflows/ci-deploy.yml) and Vercel automatic production deployment.

## 4. Live Endpoint Sanity Check (When Applicable)
For live API, asset, or checkout checks against `https://www.valcura.shop`, use `curl.exe` with `-m 8`:

```powershell
curl.exe -s -I -m 8 https://www.valcura.shop/api/products
```

Never leave synthetic audit orders or test customer rows in Supabase after testing; delete test rows via Supabase REST API immediately after verifying.
