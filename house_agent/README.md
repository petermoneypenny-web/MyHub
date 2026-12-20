# House Hunt AI Agent

Automated daily UK property trawler for **MyHub**. It ingests new listings from email alerts (Rightmove / Zoopla / OnTheMarket) or Apify, scores each unseen property against `config.json` using your self-hosted **FreeLLMAPI** proxy (`http://192.168.0.217:3001/v1`), updates `data/houses.json`, optionally pushes updates to GitHub Pages, and optionally sends a Telegram morning summary.

## Folder Contents

- `config.json` — Editable search parameters (`locations`, price range, bedrooms, `must_haves`, `deal_breakers`). Read by both the Python agent and the Hub's read-only "Active Search Parameters" panel.
- `agent.py` — Full ingestion, deduplication, LLM scoring, JSON merge, auto-git-sync, Telegram hook, and daily scheduler script.
- `requirements.txt` — Python dependencies.
- `.env.example` — Template for all environment variables.
- `Dockerfile` & `docker-compose.yml` — Ready for QNAP NAS deployment (runs daily at `07:00` UTC/GMT).

## Environment Variables (`.env`)

Copy `.env.example` to `.env` and configure the values you need:

| Variable | Default | Purpose |
| --- | --- | --- |
| `LLM_BASE_URL` | `http://192.168.0.217:3001/v1` | OpenAI-compatible FreeLLMAPI endpoint |
| `LLM_API_KEY` | `not-needed` | API key for FreeLLMAPI (if enabled) |
| `LLM_MODEL` | `auto` | Model router name |
| `INGEST_MODE` | `imap` | `imap`, `apify`, or `both` |
| `IMAP_HOST` / `IMAP_PORT` | `imap.gmail.com` / `993` | IMAP server for portal alert emails |
| `IMAP_USER` / `IMAP_PASSWORD` | — | Account email & app password |
| `IMAP_FOLDER` | `INBOX` | Mailbox/label to scan |
| `IMAP_SEARCH_UNSEEN_ONLY` | `true` | Only scan unread alerts |
| `IMAP_MARK_SEEN` | `false` | Mark matched emails as read after processing |
| `APIFY_API_TOKEN` / `APIFY_ACTOR_ID` | — | Optional Apify API actor credentials |
| `SCHEDULE_TIME_UTC` | `07:00` | Daily UTC/GMT run time in `--daemon` mode |
| `RUN_ON_STARTUP` | `false` | Run one immediate scan when container starts |
| `AUTO_GIT_PUSH` | `false` | Auto-commit and push `data/houses.json` on change |
| `GIT_REMOTE` / `GIT_BRANCH` | `origin` / `main` | Git target for auto-push |
| `GITHUB_TOKEN` | — | Optional PAT (`repo` scope) for HTTPS auto-push |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | — | Optional Telegram morning alert hook |
| `TELEGRAM_MIN_SCORE` | `7` | Minimum AI score to include in Telegram alert |

## Quick Local Test (`--mock` Mode)

Test the entire AI scoring and `data/houses.json` merge pipeline immediately against your LAN FreeLLMAPI endpoint without needing IMAP or Apify credentials:

```bash
cd house_agent
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env

# Run once with mock listings against http://192.168.0.217:3001/v1
python agent.py --mock
```

Optional flags:
- `--once` — Run the configured live ingestion mode (`INGEST_MODE`) once and exit (default when `--daemon` is omitted).
- `--daemon` — Run continuously and execute daily at `SCHEDULE_TIME_UTC`.
- `--no-git-push` — Override `AUTO_GIT_PUSH=true` for a single test run.
- `--no-telegram` — Skip Telegram notification for a single test run.
- `--dry-run` — Score listings and print results without modifying `data/houses.json`.

## Deploy on QNAP NAS (Docker Compose)

1. Clone your `MyHub` repository onto the NAS (for example, `/share/Container/MyHub`).
2. Create and edit `house_agent/.env`:
   ```bash
   cd /share/Container/MyHub/house_agent
   cp .env.example .env
   nano .env
   ```
   Set at minimum:
   - `LLM_BASE_URL=http://192.168.0.217:3001/v1`
   - Your IMAP alert credentials (or `INGEST_MODE=apify` + Apify vars)
   - `AUTO_GIT_PUSH=true`
   - Either `GITHUB_TOKEN=<your_pat>` **or** mount your SSH deploy key in `docker-compose.yml`
3. Build and start the container in detached mode:
   ```bash
   docker compose up -d --build
   ```
4. Check logs or trigger a manual one-off check:
   ```bash
   docker compose logs -f
   docker compose exec house-hunt-agent python agent.py --once
   ```

The container stays idle between runs and executes automatically every morning at `07:00` GMT/UTC. Whenever new unseen properties are added, it updates `data/houses.json`, commits, and pushes to GitHub so `https://petermoneypenny-web.github.io/MyHub/` updates automatically.
