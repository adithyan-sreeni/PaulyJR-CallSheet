# Pauly JR call sheet · Finalized features

Build a public interview demo where a coordinator can enter a shoot day and someone else can open the finished sheet on a phone. Use fictional cast, contact details, and script excerpts for the sample. The original exercise targets 2–4 hours. Get the core flow working first and report actual effort for the expanded submission.

| Feature | What someone can do |
| --- | --- |
| Movies | Browse all saved movies without signing in. Create a movie or open an existing one. Reuse cast, locations and contacts across its call sheets. |
| Shoot day | Create, reopen, edit, or delete a sheet within the movie. Set the shoot date and general call. Switch dates using the shoot-day dialog. |
| Cast | Add, change, or remove an actor’s name, character, call time, and optional phone/email. Assign actors to scenes. |
| Daily timeline | Enter a scene number such as 12A, short description, shooting time, and optional script text. Add lunch, dinner, other breaks, location moves, and wrap. Show scenes, events, and cast calls in time order, including entries after midnight. |
| Locations and contacts | Enter the location name, address, landmark, and reporting instructions. Pick a place on the inline Google map or enter details manually. The first location is primary by default. List emergency and production numbers in Contacts. |
| Weather | Display the selected location’s forecast for the shoot date, temperature in °C, rain probability, and update time. Show an unavailable state when the date or place has no forecast. |
| Mobile and print | Use one Pauly JR branded sheet with an immediately visible date, general call, and reporting point. Support Malayalam and English text, IST, and a clean A4 Print / Save as PDF view. |
| Save and share | Save locally while typing and sync to Supabase when the editor closes. Publish a read-only snapshot that opens across devices without sign-in. Copy its link, open WhatsApp with a prepared message, or open a prepared email. The sender chooses when to press Send. |
| Ask the sheet | The fixed assistant bar answers from the displayed sheet by default. Visitors can also search a selected movie’s saved days from the dashboard or a sheet. Ask about an actor’s day, scenes and exact script, a scene’s physical location, or the person responsible for a task. Answers link to the supporting entries. |

**Visibility.** All saved sheets are publicly readable, including unfinished days. Any browser can edit public details and create read-only links even if location names are blank. The sheet key protects private fields and sheet deletion. Anyone with the link can see that snapshot, including its schedule and any script text marked for sharing. Actor phone numbers, emails, and unpublished script text stay in the editor. Production contact numbers explicitly entered for the sheet are shareable. Share links preserve a specific version. Identity-verified actor roles belong to a future production release.

**Submission.** Provide a working public app URL, an immediately usable fictional sheet, and a brief account of how Claude Code was used and what the developer verified. The AI assistant is read-only. Automatic messaging, MCP, full screenplay parsing, and delivery tracking are outside the agreed build.

[Architecture](architecture.md) · [Database schema](database-schema.md) · [Implementation phases](implementation-plan.md)
