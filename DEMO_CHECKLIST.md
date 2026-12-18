# NextStep local demo

Use fictional data only. From the project root in PowerShell, with dependencies installed
as described in [SETUP.md](SETUP.md), run:

```powershell
npm.cmd --prefix frontend run build
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --env-file backend/.env --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000. Rebuild only after frontend changes. Keep the same working
directory for every process so they use the same database. Stop with Ctrl+C.
Do not copy over an existing private environment file or display codes on a recording.

## Rehearsal

1. Register a fresh fictional account such as hana@example.org using a unique password
   of at least 12 characters. Sign out, then sign back in.
2. In Founder Setup create Addis Cycle, a validation-stage courier for neighborhood shops.
   Allow 90 minutes and set the goal "Recruit three pilot shops". Add "Interview two grocers"
   in Tasks & Goals. Load Atelier Nord Demo and switch between profiles to show separate tasks.
   In a private browser window register a second account. It should have no profiles.
3. Return to Atelier Nord. Review today's approved tasks in Command Center. Mark one
   complete and another blocked. In Workflows inspect the pending writing-draft proposal,
   approve and execute it — the draft appears in Drafts. Generating a new plan requires
   working AI; the seeded approved plan needs none.
4. If Telegram is connected, show /today, /tasks and /plan in a private chat.
   Use /done ID and /blocked ID with actual demo IDs and refresh the web page.
   Without a webhook, show Founder Setup and explain that the chat is disconnected.
5. In AI Assistants > Research Assistant > Supplied material, use "Preorder risk" and
   the fictional note "Three testers asked for a size guide. None has paid a deposit."
   With AI available, propose a synthesis. Inspect it in Workflows, approve, execute,
   then search Knowledge Base for "Preorder risk". With AI offline, show the error and
   fall back to the seeded pending workflow proposal — approving and executing it
   creates a real draft with no model call. Label seeded data as fictional.
6. In Live market research try "Local courier", "Retailers", "Addis Ababa", "Logistics",
   "What delivery alternatives exist?". With no search key, demonstrate the unavailable
   message and return to supplied notes. The search key and AI are both required for a new
   live report. Once available, inspect quotes and original links, approve and save. Choose
   Propose task under a validation experiment. Verify the task is absent until approval
   and execution in Workflows. Confirm that the approved plan has not changed.

For offline evidence of the last step, run this controlled regression in a separate terminal.
It uses test responses and a temporary database, never a live report.

```powershell
backend\.venv\Scripts\python.exe -m pytest -q backend/tests/test_market.py -k "approval_sources_and_followups or existing_approved_plan_unchanged"
```

## Optional AI

After approval to download, install [Ollama for Windows](https://ollama.com/download/windows),
start it and run `ollama pull qwen2.5:3b`, then `ollama list`. If the service is stopped,
run `ollama serve` in another terminal. The default local model needs no hosted key.
The alternative hosted configuration uses NEXTSTEP_AI_PROVIDER, OPENAI_BASE_URL,
OPENAI_MODEL and OPENAI_API_KEY with a JSON-capable chat provider. A web search key (Brave or Tavily) remains optional.

## Optional Telegram rehearsal after explicit approval

Use a dedicated test bot. Keep the main app on loopback. The relay below exposes only
the webhook on a second port. Do not tunnel port 8000, Vite or the scheduler. A tunnel
operator handles HTTPS traffic, so use an authorized provider and fictional data.

With the app running, use this second PowerShell terminal at the project root.

```powershell
@'
from dotenv import load_dotenv
load_dotenv("backend/.env")
import sys, uvicorn
sys.path.insert(0, "backend")
from app.config import get_settings
from app.telegram import webhook, enabled
from fastapi import FastAPI
config = get_settings()
if not enabled(config):
    raise SystemExit("Telegram configuration incomplete")
relay = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
relay.add_api_route("/api/telegram/webhook", webhook, methods=["POST"])
relay.state.settings = config
uvicorn.run(relay, host="127.0.0.1", port=8011, access_log=False)
'@ | backend\.venv\Scripts\python.exe -
```

After installing [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/)
with approval, start a temporary tunnel in a third terminal.

```powershell
cloudflared tunnel --url http://127.0.0.1:8011
```

Only after webhook registration is approved, use the generated HTTPS origin in the
[registration example](TELEGRAM.md#register-the-webhook-after-deployment-approval).
Run the example with the project Python interpreter from the repository root.
Prepend these lines so the existing credentials load privately.

```python
from dotenv import load_dotenv
load_dotenv("backend/.env")
```

Set PUBLIC_ORIGIN in that terminal to the assigned HTTPS origin without a path.
Registration changes the bot's destination. In Founder Setup select the demo profile,
choose Connect Telegram, privately send the generated command to the confirmed bot and
refresh status. Use /unlink at the end. With approval remove the temporary webhook
using Telegram deleteWebhook before stopping the tunnel. Do not reuse an expired URL.
For scheduled notifications see [TELEGRAM.md](TELEGRAM.md). A temporary tunnel alone
does not invoke the scheduler.
