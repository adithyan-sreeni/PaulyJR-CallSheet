# Architecture

Use one repository with a Vite frontend and a Python API. React handles entry, sorting, and print layout. FastAPI owns persistence, share access, and all model calls. The sample editor and printable view should still work when AI or weather is unavailable.

| Part | Choice and responsibility |
| --- | --- |
| Browser | React, TypeScript, Vite, React Router, Tailwind CSS, selected shadcn/ui components. React Hook Form and Zod validate input. Keep sheet data in one draft and derive views from it. |
| API | Python, FastAPI, Pydantic. Validate size, field types, and links at the server boundary. Persist a whole shoot day per save. |
| Data | Supabase Postgres for working sheets and published snapshots. localStorage keeps this browser’s draft, sheet ID, version, and edit key. Supabase Storage is the chosen file service if uploads become necessary. Pasted scene text and the bundled logo need no bucket. |
| AI | One Python OpenAI Agents SDK agent with read-only functions. OpenAI API credentials live on the server. Claude Code is the implementation tool. |
| Integrations | Open-Meteo for forecasts, Google Maps Places search, inline pin selection, and directions, WhatsApp click-to-chat and mailto for sharing, browser print for PDF. |
| Delivery | Vercel hosts the frontend, Render hosts FastAPI. Configure SPA fallback so opening a shared URL directly works. Restrict browser API origins to the deployed frontend and local development. |

## Data flow

1. Editing immediately saves the working copy locally. Creating a movie or closing the editor saves the working sheet to Supabase, including incomplete entries. Location names are optional, including for share links. If saving fails, retain the local draft and show a retry action. Only mark the draft saved remotely after a successful response.
2. FastAPI issues a random edit key when a sheet is created. The browser uses it as a bearer credential for that sheet. Public fields are editable from any browser. Private fields and deletion require the matching key. A visitor adding a day receives a key scoped to that day. It cannot grant access to other days’ private library or script data. The server stores a hash of the entire key, including the scope prefix.
3. Publish the saved version after a public preview. FastAPI builds an allowlisted snapshot and creates a fresh random share ID. Preview, public HTML, public PDF, and public AI use the same public fields. Previously shared links continue to show their original snapshots until the sheet is deleted.
4. Derive the visible timeline from cast calls and schedule rows. Sort by local day offset and time, using a stable tie-break for simultaneous entries. Print the existing sheet with print CSS that hides controls. Use the forecast displayed at print time and include its timestamp.
5. Use the selected map pin for directions and the shoot-date forecast in Asia/Kolkata.

## Minimal API contract

| Route | Behavior |
| --- | --- |
| GET /movies | Return saved days with their movie IDs and public fields. The client groups by movie ID, matching local edits by sheet ID. Refresh on navigation and browser focus. |
| POST /sheets | Start a movie or use `?from_sheet={id}` to add a day. Return the movie ID, sheet ID, version, and one-time edit key. |
| GET /sheets/{id}/library | Return cast, locations and contacts, newest save first. Public requests and day-only keys receive public fields. |
| GET, PUT, DELETE /sheets/{id} | GET and PUT allow public fields without a key. PUT checks the version and preserves private fields by entry ID. DELETE requires the sheet key and removes its snapshots. |
| POST /sheets/{id}/shares | Check the expected version and publish an immutable public snapshot. |
| GET /shares/{share_id} | Return only that published document. Unknown or deleted links yield 404. |
| POST /ask | Movie scope requires an anchor sheet ID. Anonymous questions use the public fields. The corresponding edit key permits private script lookups. The server looks up the movie ID before querying its sheets. The current draft replaces its saved copy for that request. The default current-sheet mode skips the database search. |
| POST /shares/{share_id}/ask | Load only the immutable public snapshot identified by the URL. |

## Assistant contract

FastAPI selects the current draft, the selected movie’s saved sheets, or the published snapshot before each run. The agent has seven read-only tools. It can combine their results across up to five turns and use earlier chat messages to resolve follow-up questions.

| Tool | Available information |
| --- | --- |
| `get_sheet_details` | Film, date, general call and primary venue |
| `get_schedule` | Chronological events, assigned cast, locations and overnight times |
| `get_cast` | Actor names, characters, call times and assigned scenes |
| `get_contacts` | Production roles and listed contact numbers |
| `get_locations` | Venue names, addresses, landmarks and reporting instructions |
| `get_script` | Available scene text, subject to the selected sheet's visibility |
| `get_weather` | Open-Meteo daily forecast for one matching venue pin and shoot date |

Each result includes stable entry IDs. Build clickable sources in application code from those IDs and display the sheet date/version. Ask for clarification on duplicate names. If a scene, script, location, or owner is missing, say so. A shared view only supplies its own snapshot to the tools, even if the prompt asks about other sheets or private contact details.

Keep API and database secrets server-side. Limit anonymous create/publish/ask traffic, request sizes, agent turns, and output tokens. Keep keys, full scripts, and contact details out of logs and AI traces. Use the sample to prove the workflow with fictional data.

[Feature scope](features.md) · [Data contract](database-schema.md)
