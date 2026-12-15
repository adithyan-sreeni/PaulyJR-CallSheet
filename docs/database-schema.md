# Supabase Postgres schema

Each sheet belongs to one movie and represents one shoot day. Store its nested records as a validated JSONB document. Two tables cover that access pattern and preserve the published version while the author edits the next one.

## Tables

| Table | Column | Type and constraints | Purpose |
| --- | --- | --- | --- |
| sheets | id | uuid primary key, randomly generated | Draft identifier |
| sheets | movie_id | uuid, required, randomly generated on the first save | Groups days independently of film titles |
| sheets | edit_key_hash | bytea, required | SHA-256 digest of a random 32-byte editor secret |
| sheets | version | integer, required, starts at 1, positive | Guard against a stale save from another tab |
| sheets | body | jsonb, required, must be an object | Validated shoot day |
| sheets | updated_at | timestamptz, required, initially now() | Set on every successful update |
| shares | share_id | uuid primary key, random UUIDv4 | Unguessable read-only link |
| shares | sheet_id | uuid, required, references sheets.id on delete cascade | Parent sheet |
| shares | sheet_version | integer, required, positive | Published draft version |
| shares | public_body | jsonb, required, must be an object | Copy of shareable fields at publication |
| shares | published_at | timestamptz, required, initially now() | Timestamp shown on the shared view |

Index sheets(movie_id, updated_at desc) for movie libraries and assistant lookups. Derive the movie library from its sheets and deduplicate by item ID. A reused item is copied into the new day so earlier sheets remain intact. Index shares.sheet_id for cascading deletion. Both primary keys already support lookups. Use a private schema with a least-privilege server connection. Grant the API database role the necessary sheet CRUD and snapshot insert/read permissions. Keep these tables inaccessible to anonymous browser database clients.

Lock the sheet and check its expected version before saving. Validate any supplied key. Without a key, merge public edits by entry ID and preserve private fields. Increment the version atomically. A stale edit returns 409 and preserves the browser draft. Publish by inserting a snapshot of the exact expected version in one transaction. Share rows have no update endpoint.

## Shoot-day document

Autosave accepts incomplete dates, times, names and scene details while checking record IDs, references, types and size limits. The public dashboard uses the same field allowlist as a share link. Publication additionally requires the completed fields below.

| Field | Shape and rules |
| --- | --- |
| title, shoot_date, general_call | Nonempty title, local ISO date, and 24-hour HH:MM. Display times in Asia/Kolkata. |
| primary_location_id, locations[] | Each location has a stable ID and an optional name. Optional address, landmark, reporting instructions, and a map selection with coordinates and an HTTPS navigation link. Primary location must exist. |
| contacts[] | Stable ID, name, role or responsibility, optional tap-to-call number. These are the designated production contacts listed on the sheet. |
| cast[] | Stable ID, name, character, call time and day offset, optional phone/email. IDs distinguish people with identical names. |
| schedule[] | Stable ID, kind (scene, break, meal, move, wrap), local time, day offset, short description, optional location ID. Scene rows also carry a string scene number, assigned cast IDs, optional script text, and a share-script flag defaulting to false. |

Use stable IDs for citations and assignments when rows are reordered. Validate that referenced IDs belong to the same document and that a dated event has day offset 0 or 1. When deleting a cast member, remove their assignments in the same save. Require a new primary location before deleting the current one. Resolve other removed location/contact references before saving.

The server builds public_body by selecting fields. Include logistics, designated production contacts, cast names/characters/call times, schedule and assignments, and only script text explicitly selected for sharing. Exclude cast phone/email and edit credentials. Weather is an external forecast with its own freshness timestamp.

[Architecture and API](architecture.md) · [Implementation phases](implementation-plan.md)
