# Pauly Jr. Pictures · Call sheets

Phase 1 of the interview app. Open the fictional Kerala shoot, edit the cast and schedule, then choose **Share sheet → Create share link**. Draft edits survive a refresh. Published links open the saved public version without an account. **Print / PDF** uses the browser print dialog.

## Run locally

From the repository root, with Docker Compose, Python 3.13, uv, and Node 22.12+ installed:

```sh
docker compose up -d db
uv venv --python 3.13 backend/.venv
uv pip sync --python backend/.venv/bin/python backend/requirements.txt
DATABASE_URL=postgresql://postgres:local-dev-only@127.0.0.1:55432/postgres backend/.venv/bin/uvicorn backend.main:app --port 8000
```

In a second terminal:

```sh
npm ci --prefix frontend
npm --prefix frontend run dev -- --port 5174
```

Open http://localhost:5174. Vite proxies API requests to port 8000. Compose applies the SQL migration when it initializes its data volume. The local database password in these commands is for the loopback development service.

## Storage and hosting

- The editor keeps its secret and local drafts in this browser. Saving to the server checks the expected version. Reopening the server copy lets the editor resolve conflicting changes.
- Each publication inserts a new immutable snapshot. The recipient view contains designated production contacts and only the scripts explicitly approved for sharing. Anyone with the URL can open it. Deleting the draft invalidates its links.
- For hosted Supabase, run the migration in `supabase/migrations` with a migration role. Give a dedicated login membership in the created `pjr_api` role. Set the backend's `DATABASE_URL` to that login’s Postgres connection URI with TLS. Keep the `pjr` schema private.
- For Render, install `backend/requirements.txt` and run `uvicorn backend.main:app --host 0.0.0.0 --port "$PORT"` from the repo root. Set `FRONTEND_ORIGIN` to the deployed frontend origin.
- For Vercel, build the Vite project in `frontend` with access to the repository's shared brand assets. Set `VITE_API_URL` to the backend HTTPS origin before building. Rewrites for direct shared links are in `frontend/vercel.json`.
- Weather uses Open-Meteo for the selected coordinates/date. If the forecast is unavailable, the timeline and rain plan remain usable.
- Verify the production build with `npm --prefix frontend run build`.

Implementation assistance: Codex wrote the Phase 1 implementation and exercised it locally. The read-only AI assistant and public deployment are later phases in [the plan](docs/implementation-plan.md).
