# Architecture

Use one repository with a Vite frontend and a Python API. React handles entry, sorting, and print layout. FastAPI owns persistence, share access, and all model calls. The sample editor and printable view should still work when AI or weather is unavailable.

| Part | Choice and responsibility |
| --- | --- |
| Browser | React, TypeScript, Vite, React Router, Tailwind CSS, selected shadcn/ui components. React Hook Form and Zod validate input. Keep sheet data in one draft and derive views from it. |
| API | Python, FastAPI, Pydantic. Validate size, field types, and links at the server boundary. Persist a whole shoot day per save. |
| Data | Supabase Postgres for working sheets and published snapshots. localStorage keeps this browser’s draft, sheet ID, version, and edit key. Supabase Storage is the chosen file service if uploads become necessary. Pasted scene text and the bundled logo need no bucket. |
| AI | One Python OpenAI Agents SDK agent with read-only functions. OpenAI API credentials live on the server. Claude Code is the implementation tool. |
| Integrations | Open-Meteo for forecasts, Google Maps links for navigation, WhatsApp click-to-chat and mailto for sharing, browser print for PDF. |
| Delivery | Vercel hosts the frontend, Render hosts FastAPI. Configure SPA fallback so opening a shared URL directly works. Restrict browser API origins to the deployed frontend and local development. |

## Data flow

1. Editing immediately saves the working copy locally. Save to server creates or updates the working sheet. If saving fails, retain the local draft and show a retry action. Only mark the draft saved remotely after a successful response.
2. FastAPI issues a random edit key when a sheet is created. The browser uses it as a bearer credential for that sheet. The server stores its hash. A sheet ID alone grants no draft access. If browser data is cleared, an unsigned-in editor can lose edit access.
3. Publish the saved version after a public preview. FastAPI builds an allowlisted snapshot and creates a fresh random share ID. Preview, public HTML, public PDF, and public AI use the same public fields. Previously shared links continue to show their original snapshots until the sheet is deleted.
4. Derive the visible timeline from cast calls and schedule rows. Sort by local day offset and time, using a stable tie-break for simultaneous entries. Print the existing sheet with print CSS that hides controls. Use the forecast displayed at print time and include its timestamp.
5. For weather, select the shoot locality (store its coordinates) and query the shoot date in Asia/Kolkata. Keep map pins for the venue and parking independent of the weather locality.

## Minimal API contract

| Route | Behavior |
| --- | --- |
| POST /sheets | Validate the draft and return its ID, version, and one-time edit key. |
| GET, PUT, DELETE /sheets/{id} | Require that sheet’s edit key. PUT replaces the validated draft and checks the expected version. DELETE removes draft and snapshots. |
| POST /sheets/{id}/shares | Require the edit key and expected version. Return the immutable snapshot URL. |
| GET /shares/{share_id} | Return only that published document. Unknown or deleted links yield 404. |
| POST /sheets/{id}/ask or /shares/{share_id}/ask | Resolve the authorized sheet server-side and answer a bounded question. For editor questions, save pending changes first. |

## Assistant contract

Load one authorized document per request and bind it to the tool context. Implement four plain functions for actor-day lookup, script lookup by scene, physical scene location, and responsibility/contact lookup. The agent can combine actor-day and script results to answer “What lines does Nivin have today?” Return the stored excerpt verbatim with the scene anchor. If the excerpt has multiple speakers, show it as scene text rather than attributing all lines to one actor.

Each result includes stable entry IDs. Build clickable sources in application code from those IDs and display the sheet date/version. Ask for clarification on duplicate names. If a scene, script, location, or owner is missing, say so. A shared view only supplies its own snapshot to the tools, even if the prompt asks about other sheets or private contact details.

Keep API and database secrets server-side. Limit anonymous create/publish/ask traffic, request sizes, agent turns, and output tokens. Keep keys, full scripts, and contact details out of logs and AI traces. Use the sample to prove the workflow with fictional data.

[Feature scope](features.md) · [Data contract](database-schema.md)
