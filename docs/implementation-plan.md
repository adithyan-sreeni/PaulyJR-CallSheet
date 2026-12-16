# Claude Code implementation plan

Read [finalized features](features.md), [architecture](architecture.md), and [database schema](database-schema.md) before coding. The three phases below define the interview submission. Track actual implementation time.

## Phase 1 · Core sheet and CRUD

1. Start the React/Vite editor and FastAPI app. Add one fictional Kerala shoot day and use the [saved production logo](../assets/brand/originals/pauly-jr-pictures-logo-youtube.jpg) in the sheet header.
2. Implement a complete vertical slice first. Enter a date, location, general call, one cast member, and one scene. Render a chronological sheet on a phone and restore it on refresh. This is the original brief’s first working milestone.
3. Add sheet create/read/update/delete through FastAPI and the two Supabase tables. Add edit/remove controls for cast, scenes, and breaks. Include actor assignments, script text, and date offsets. Make local and remote save status clear. Confirm destructive sheet deletion in the UI.
4. Finish the same sheet view with an inline location picker, production and emergency contact actions, forecast, Malayalam text, and A4 print CSS. Use browser preview to check the printed layout.
5. Publish the previewed public snapshot. Wire copy link, pre-filled WhatsApp, and pre-filled email to that snapshot. Open the copied URL in a second browser with no local draft. Editing the original should leave the published version intact.

**Done when** someone can create, revisit, change, share, print, and delete a shoot day. A recipient can open a published sheet without signing in, and the shared version contains only the previewed data.

## Phase 2 · Read-only AI assistant

1. Implement the seven read-only tools from the architecture guide. They should work as ordinary Python functions with a sample document before introducing a model.
2. Register the functions with one OpenAI Agents SDK agent. Resolve the current draft, the current movie’s saved sheets, or the specific public snapshot according to the requested scope. Add limits and a graceful unavailable state.
3. Add the bottom question bar and clickable sources. Start the demo with “Which scenes is Nivin shooting today?” and “Show the script for scene 12A.” Allow a follow-up within the same sheet. Reset context when the sheet or version changes.

**Done when** the assistant returns the correct actor call, scene, physical location, or contact with a working source link. It distinguishes absent data and ambiguous names, quotes supplied script text accurately, and respects each snapshot’s visibility. The sheet still opens and prints if the model is unavailable.

## Phase 3 · Testing and interview handoff

| Check | Evidence to collect |
| --- | --- |
| Vitest | Sort an evening scene, a cast call, a meal, and a next-day 01:00 scene. Verify local draft restoration. |
| Backend integration | Exercise editor CRUD from a new browser, stale saves, publication and deletion. Confirm a share stays unchanged after a draft edit. Check that published snapshots and their assistant exclude editor-only fields. |
| AI checks | Test lookup functions on deterministic fixtures, including duplicate names and a missing script. Run a small live smoke test against the fictional sheet to check tool selection and citations. |
| Playwright | Create and publish once. Open the shared link in a fresh mobile browser context, read the timeline, and verify the WhatsApp/email composer URLs target the correct snapshot. |
| Manual checks | Check A4 preview for Malayalam glyphs, page breaks, and hidden editor controls. Confirm weather failure does not block the sheet. Open the deployed deep link on a phone without signing in. |

Deploy the Vite frontend to Vercel and FastAPI to Render with Supabase as the persistent store. Verify the public URL from a signed-out browser. Deliver that URL, setup/test commands, and a short factual disclosure of Claude Code’s contributions, developer decisions, and verification performed.

## Code style throughout

- Apply YAGNI. Write the smallest readable implementation that satisfies the current phase. Prefer a function to a class hierarchy and reuse the same sheet component for mobile, sharing, and print.
- Minimize total code through reuse and direct control flow. Preserve descriptive names, validation, and error handling. Create abstractions only when a second real use justifies them.
- Put a short comment beside or immediately above a line whose intent is easy to miss. Explain the reason for the next-day offset, version predicate, or exclusion of private fields. Let clear names explain routine rendering and CRUD.
