# Final integration

## Team decision on design resources

The team intentionally tracks all 172 files under `.agents/` as shared design skills. Keep these resources in version control alongside the existing styling. Leave the files unchanged and keep `.agents/` out of ignore rules. Review scripts before running them.

**Licensing review remains open.** The `ui-styling` skill declares MIT in `SKILL.md` but includes Apache 2.0 in `LICENSE.txt`. The `brand`, `slides` and `ui-ux-pro-max` skill metadata lacks an explicit license field. Confirm the applicable licenses and attribution requirements with the original sources before redistributing these resources separately.

## Local demo

From the repository root in a fresh PowerShell window, use the existing dependencies and a new temporary database. This leaves any previous server on port 8000 alone.

```powershell
npm.cmd --prefix frontend run build
$env:NEXTSTEP_DB_PATH = Join-Path $env:TEMP ("nextstep-" + [guid]::NewGuid() + ".db")
.\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8001
```

Open http://127.0.0.1:8001 and choose **Try the demo**. Register a fictional account. Repeat in a private window with a different account and confirm that edits stay separate. Sign back in to revisit the same private demo.

Review pending proposals before replanning. Mark one task delayed, complete another and request a revision. Check the prior approved plan stays active until approval. A progress change invalidates a pending revision. Reject it and replan. Approve research into Knowledge Base, then approve a follow-up task separately and replan. AI generation needs a configured provider. Live search and Telegram require separate configuration. This isolated launch does not load the private environment file.

Task PATCH accepts optional `expected_updated_at` from the original task. The web editor sends it. A 409 requires refreshing and reviewing the latest state. Older clients omitting the field retain last-write behavior. Approving a proposal supersedes other proposals for that founder.

## Verification scope

The local integration run passed 121 backend tests, 16 frontend tests, six Edge browser tests and the production build. Migration tests used temporary SQLite databases. Automated tests used controlled provider responses for AI, Telegram and Tavily.

Before enabling external features, verify them separately in staging with fictional data. Confirm live AI generation and Tavily citations, Telegram linking and command delivery, and a scheduled notification with duplicate suppression. The local run did not verify these live services or the production database.

## Required before deployment

Treat the old shared credential as public, including in Git history, cached clients and prior builds. Removing it from the new bundle cannot revoke access. An authorized database operator should perform the following on each affected environment.

1. Take an encrypted backup and stop app workers, schedulers and webhook processing. Identify the legacy account by verified operator records and confirm its account ID and ownership rows. Never infer identity from a demo workspace name.
2. In a single SQLite `BEGIN IMMEDIATE` transaction, use bound parameters for the verified account ID. Replace its `accounts.password_hash` with an Argon2id hash of a fresh high-entropy random value and discard the value. Keep the email reserved. Delete all `auth_sessions` rows for that account ID. Remove `telegram_tokens` and `telegram_links` for founder IDs selected from `ownership` by that account ID. Verify scope and counts before committing. Roll back on a mismatch.
3. Audit all associated workspaces and possible disclosures. Quarantine records for review. Do not assign them to new visitors. Rotate any reused credentials. Purge stale frontend assets. Confirm old login and session cookies fail, new accounts remain isolated and the legacy account cannot receive notifications. Never restore an old backup into service without repeating retirement.
4. Use persistent storage for SQLite, one writer service and tested backups. Validate the migration on a copy first. Enable secure cookies over HTTPS. Do not use an ephemeral filesystem for production founder data.
