# Telegram Founder Assistant

Telegram is optional. No worker runs inside the web service. Without credentials, Founder Setup reports that Telegram is unavailable and other features remain usable.

## Configure a bot

1. Create a dedicated bot with @BotFather. Disable group joins. Keep its token private.
2. Set the following in the backend environment or an ignored local `backend/.env`. When running locally from the repository root use `backend/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir backend --env-file backend/.env --host 127.0.0.1 --port 8000`. The app itself reads the process environment.
3. Use separate secrets for each environment. Store them in a secret manager and exclude request URLs, headers, message bodies and linking codes from tracing. Restrict access to the SQLite file and backups.

| Variable | Purpose |
| --- | --- |
| TELEGRAM_BOT_TOKEN | BotFather credential for the server only |
| TELEGRAM_BOT_USERNAME | Public username without @ for the chat link. If omitted, tell founders the official bot name directly. |
| TELEGRAM_WEBHOOK_SECRET | Independent random value of 32-256 characters using letters, digits, underscore and hyphen |
| SCHEDULER_SECRET | Different random bearer secret of at least 32 characters. Required for notifications only. |

Generate each secret independently with a cryptographic password manager. Never put credentials into frontend configuration or query strings.

## Register the webhook after deployment approval

Use one stable public HTTPS origin per bot. Telegram cannot reach localhost. Register only against an authorized instance running this version. The following optional Python example reads secrets from the process environment, with `PUBLIC_ORIGIN` set to the HTTPS app origin. Run it only when ready to change the bot's webhook. It does not print the request URL or response body.

```python
import os
import httpx

origin = os.environ["PUBLIC_ORIGIN"].rstrip("/")
if not origin.startswith("https://"):
    raise SystemExit("HTTPS required")
token = os.environ["TELEGRAM_BOT_TOKEN"]
try:
    result = httpx.post(
        "https://api.telegram.org/bot" + token + "/setWebhook",
        json={"url": origin + "/api/telegram/webhook",
              "secret_token": os.environ["TELEGRAM_WEBHOOK_SECRET"],
              "allowed_updates": ["message"], "max_connections": 1},
        timeout=15,
    )
    ok = result.is_success and result.json().get("ok") is True
except (httpx.HTTPError, httpx.InvalidURL, ValueError):
    ok = False
print("Webhook registered" if ok else "Registration failed")
```

Telegram sends the configured secret in `X-Telegram-Bot-Api-Secret-Token`. Preserve that header at the proxy. See the [official setWebhook reference](https://core.telegram.org/bots/api#setwebhook).

## Link a profile

Sign in, choose **Active workspace**, open **Founder Setup**, and choose **Connect Telegram**. Click **Open Telegram to connect** — the `t.me/<bot>?start=CODE` deep link opens your bot and sends the single-use code automatically (it expires after five minutes and is stored as a SHA-256 digest; generating another replaces it). You can also send `/start CODE` manually in a private chat with the bot. Treat the code as a credential. Select **Refresh status** to confirm. Each workspace has one private chat and each chat has one workspace. Changing the web selector does not move a chat. Disconnect before linking another workspace. Resetting a demo also removes its connection.

The bot replies in formatted HTML with a short description of what each command does:

- `/help` lists all commands with explanations.
- `/today` prioritizes active items in an approved plan, falling back to pending tasks.
- `/tasks` lists pending tasks with IDs and deadlines. Follow the page prompt for more.
- `/plan` shows the latest approved plan. Approval and workflow execution remain in the web app.
- `/done ID` and `/blocked ID` immediately change an owned task. Refresh the web app to see changes.
- `/unlink` disconnects. The web disconnect button works even if the bot is offline.

## Schedule notifications

Save an IANA timezone such as `Africa/Addis_Ababa` and local times in Founder Setup. Empty times disable notifications. Install backend requirements for Windows timezone data.

Configure a trusted external scheduler to POST to `/api/telegram/schedule` over HTTPS every five minutes, with `Authorization: Bearer <SCHEDULER_SECRET>` in a protected header. Never include the secret in the URL. Use a timeout allowing for cold starts. No scheduler is provisioned by this code.

Each enabled notification is due on the first call at or after its local time that day. A plan reminder requires an approved plan. No backfill occurs for previous days. Each workspace, local date and notification type has a unique delivery claim. Rescheduling or reconnecting does not reset a sent claim for that day. Check the returned sent, retry and failed counts. Connection failures and HTTP 429 can retry on the next invocation. Other errors and unknown outcomes remain claimed to avoid duplicates. A crash after claiming can therefore skip delivery. Bot command changes commit once, even if the reply fails. Check status in the web app before repeating a command.

Use durable SQLite storage before relying on unattended delivery. Losing an ephemeral disk also loses accounts, links and duplicate protection. The synchronous scheduler is intended for small deployments.

## Verification

Run `cd backend` then `.venv/Scripts/python.exe -m pytest -q`. Automated Telegram tests intercept HTTPX locally. To verify live, link a private test workspace, exercise the commands, confirm a second workspace stays unchanged, schedule both notifications for upcoming times, check actual chat delivery over repeated scheduler calls, then unlink and verify access stops.
