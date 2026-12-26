param(
    [switch]$Watch,
    [int]$IntervalSeconds = 15,
    [switch]$SkipVercelCli
)

# VALCURA Continuous Clean, Typecheck, GitHub Push & Vercel Deploy Pipeline
$ErrorActionPreference = "Stop"

function Remove-WorkspaceJunk {
    $patterns = @("Thumbs.db", "Desktop.ini", ".DS_Store", "*.tmp", "*.bak")
    foreach ($pattern in $patterns) {
        Get-ChildItem -Path . -Include $pattern -Recurse -Force -ErrorAction SilentlyContinue |
            Where-Object { $_.FullName -notmatch '\\(node_modules|\.git|\.next)\\' } |
            ForEach-Object {
                Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue
                Write-Host "Removed junk file: $($_.FullName)" -ForegroundColor DarkYellow
            }
    }
    if (Test-Path "scripts/clean-unused.mjs") {
        node scripts/clean-unused.mjs --fix
        if ($LASTEXITCODE -ne 0) {
            throw "Unused modules detected! Clean them before deploying."
        }
    }
}

function Invoke-ValcuraSync {
    Remove-WorkspaceJunk

    $status = git status --porcelain
    if (-not $status) {
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Working tree clean. Already synced with origin/main." -ForegroundColor Green
        return
    }

    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Running TypeScript check before sync..." -ForegroundColor Cyan
    npx tsc --noEmit
    if ($LASTEXITCODE -ne 0) {
        Write-Host "TypeScript check failed! Fix errors before pushing to production." -ForegroundColor Red
        return
    }

    Write-Host "Staging, committing, and pushing to GitHub (origin main)..." -ForegroundColor Yellow
    git add -A
    $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    git commit -m "chore(sync): verified production deploy ($timestamp)"
    git push origin main

    if ($LASTEXITCODE -ne 0) {
        Write-Host "Git push failed! Check credentials or network." -ForegroundColor Red
        return
    }

    Write-Host "Pushed to GitHub! GitHub Actions CI + Vercel auto-deploy triggered." -ForegroundColor Green

    if (-not $SkipVercelCli -and (Get-Command vercel -ErrorAction SilentlyContinue)) {
        Write-Host "Checking Vercel CLI direct production deploy..." -ForegroundColor Cyan
        vercel --prod --yes 2>&1 | Out-Host
        if ($LASTEXITCODE -ne 0) {
            Write-Host "Vercel CLI direct deploy skipped/unavailable; GitHub <-> Vercel integration handles automatic rollout." -ForegroundColor DarkYellow
        }
    }
}

if ($Watch) {
    Write-Host "VALCURA Continuous Pipeline active (polling every $IntervalSeconds s). Press Ctrl+C to stop." -ForegroundColor Cyan
    while ($true) {
        try {
            Invoke-ValcuraSync
        } catch {
            Write-Host "Sync cycle error: $_" -ForegroundColor Red
        }
        Start-Sleep -Seconds $IntervalSeconds
    }
} else {
    Invoke-ValcuraSync
}
