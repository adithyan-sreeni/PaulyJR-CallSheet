# Pauly Jr. Pictures · Call sheets

Open **Movies** to browse saved shoots without signing in. Choose **New movie** to start a production, enter the cast and schedule, then choose **Share sheet → Create share link**. Draft edits survive a refresh. Published links open the saved public version without an account. **Print / PDF** uses the browser print dialog.

## Run locally

Run these commands from the repository root. This workspace uses the PaulyJR Supabase database. FastAPI loads the Git-ignored `backend/.env` on startup. Variables supplied by the shell or hosting platform take precedence. Restart FastAPI after editing the file.

```sh
backend/.venv/bin/uvicorn backend.main:app --port 8000
```

For a fresh checkout using a local Docker database, install Docker Compose, Python 3.13, uv, and Node 22.12+, then run:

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

Open http://localhost:5174. Vite proxies API requests to port 8000. Compose applies all SQL migrations when it initializes its data volume. For an existing Phase 1 volume, apply the movie migration once with `docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1 < supabase/migrations/20261215020100_movie_groups.sql`. The local database password in these commands is for the loopback development service.

## Movies and shoot days

Choose **New movie** and enter a title and first shoot date. Use **New sheet** inside the movie to start another day. It defaults to the day after the latest shoot date. In Locations, Cast and Contacts, select entries from the movie or add new ones. Each day keeps its own call times, assignments, scripts and schedule. The library combines entries from the movie’s remaining sheets, including unsaved drafts on this device.

Anyone can browse saved movies, add shoot days, edit public sheet details and create share links, including in a private browser. Location names are optional. The date button opens a list of shoot days with call times and locations. The public dashboard includes production contacts and scripts marked public. Cast phone numbers, emails and other scripts stay private. A share link freezes a particular version. The dashboard refreshes on navigation and browser focus. Unsynced edits stay local until saved.

Creating a movie saves its first day. Closing the editor with **Done**, **×** or **Escape** saves changes to Supabase. If a save fails, keep the browser draft and use **Save** to retry. Changing private fields and deleting a sheet require its edit key. Public edits preserve hidden fields by entry ID. Clearing site data loses those keys. Deleting the last sheet removes the movie from the dashboard.

Run the integration checks against the migrated Docker database with `TEST_DATABASE_URL=postgresql://postgres:local-dev-only@127.0.0.1:55432/postgres backend/.venv/bin/python -m unittest backend.test_movies`. They roll back their changes and mock the model call.

## Google Maps picker

Copy `frontend/.env.example` to `frontend/.env.local`, set `VITE_GOOGLE_MAPS_API_KEY`, and restart Vite. Enable Maps JavaScript API and Places API (New) for that browser key and restrict it to the app’s web origins. The Locations tab accepts manual details without a key. With a key, search for a place or select a point directly on the inline map. The saved pin supplies directions and forecast coordinates. [Google Maps setup](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new)

## Storage and hosting

- Autosave writes to `pjr.sheets` in the database selected by the backend’s `DATABASE_URL`. This workspace points to the Mumbai project in PaulyJR. The Docker-only command above points to the local `pjr-data` volume. Publishing writes a read-only snapshot to `pjr.shares`.
- The editor keeps its secret and local drafts in this browser. Saving to the server checks the expected version. Reopening the server copy lets the editor resolve conflicting changes.
- Each publication inserts a new immutable snapshot. The recipient view contains designated production contacts and only the scripts explicitly approved for sharing. Anyone with the URL can open it. Deleting the draft invalidates its links.
- For hosted Supabase, run the migrations in `supabase/migrations` with a migration role. Give a dedicated login membership in the created `pjr_api` role. Set the backend's `DATABASE_URL` to that login’s Postgres connection URI with TLS. Keep the `pjr` schema private.
- For Render, install `backend/requirements.txt` and run `uvicorn backend.main:app --host 0.0.0.0 --port "$PORT"` from the repo root. Set `FRONTEND_ORIGIN` to the deployed frontend origin.
- For Vercel, build the Vite project in `frontend` with access to the repository's shared brand assets. Set `VITE_API_URL` to the backend HTTPS origin before building. Rewrites for direct shared links are in `frontend/vercel.json`.
- Weather uses Open-Meteo for the selected coordinates/date. If the forecast is unavailable, the timeline remains usable.
- Verify the production build with `npm --prefix frontend run build`.

Implementation assistance: Codex wrote the Phase 1 implementation and exercised it locally. Phase 2 adds the English call-sheet assistant.


## Call-sheet assistant

Set `OPENAI_API_KEY` in the backend environment and restart FastAPI. The optional `OPENAI_MODEL` defaults to `gpt-4.1-mini`. The Vercel frontend uses `VITE_API_URL` for the FastAPI HTTPS origin. Keep the OpenAI key on the backend.

The assistant stays at the bottom of the dashboard and sheet views. On the dashboard, choose a movie to search its saved days. **This sheet only** is the default on a sheet. Turn it off to search the open sheet and saved days from that movie. Public searches use only public fields. A valid movie editor key permits searches of private scripts. Each scope keeps its own in-memory conversation. On a shared URL the assistant reads only that published snapshot. Cast phone and email are excluded from lookup results. The open chat keeps the transcript in browser memory and sends up to eight recent exchanges for context. Reloading the page clears it.
