> **Historical research draft.** For the interview submission, follow [Finalized features](features.md) and the [three-phase implementation plan](implementation-plan.md).

# Pauly JR production coordination MVP

Status: proposed product scope, for discussion; not an approved implementation specification.
Prepared: 15 December 2026.

## Product direction

An internal production coordination workspace for Pauly Jr. Pictures, initially focused on preparing, publishing, and updating the next day's shoot plan. Use StudioBinder's call sheet workflow as a functional reference, with an original interface and implementation.

The core job: production staff prepare the day, assign reporting times, circulate the approved sheet, and identify who still needs a follow-up.

This prioritization is product judgment. We have not interviewed Pauly JR staff, inspected their current call sheets, or verified their actual communication channels, approval hierarchy, department names, or most frequent tasks. Kerala-specific defaults below are recommendations, not claims about every Malayalam production. Future extra features remain open for discussion.

## Proposed first-release features

| Priority | Capability | Minimum useful scope | Why retain it |
| --- | --- | --- | --- |
| P0 | Film projects and shoot days | Project name/code, shoot date, day number, location, current call sheet, active/archive states | Keeps plans and people separated by production |
| P0 | Cast and crew directory | Name, role, department, phone, optional email; reusable project roster; bulk CSV import | Avoids typing the same people every day; does not make email mandatory |
| P0 | Daily call sheet builder | General reporting time, first shot, breaks, expected wrap, scene rows, notes, recipients | Main daily planning workflow |
| P0 | Personal and department call times | Individual reporting time; apply one time to a department or selected people | Different teams and artists may need different arrival times |
| P0 | Simple scene schedule | Scene number including suffixes, interior/exterior, day/night, location, short description, required cast, estimated time; meal and company-move rows | Provides an actionable daily plan without building a full script/stripboard system |
| P0 | Locations and logistics | Map link, address, landmark, reporting point, parking, location contact, hospital/emergency contact | Helps recipients reach the right place and get support |
| P0 | Shared and private notes | Production notice, department instructions, private recipient note | Separates general instructions from individual details |
| P0 | Files | Upload existing sides, schedule PDFs, reference images, maps, and other relevant documents | Supports current documents without rebuilding authoring tools |
| P0 | Mobile recipient page | Lightweight call sheet, prominent personal time and location, tap-to-call and map actions; no account creation for recipients | Reduces friction for cast and crew |
| P0 | PDF and shareable links | One readable Pauly JR branded PDF layout; controlled recipient links; manual sharing through WhatsApp or another channel; optional email copy | Allows distribution through a team's existing channel without a messaging API dependency |
| P0 | Explicit acknowledgments | Awaiting confirmation / confirmed, timestamp; selected follow-ups; manual confirmation with who recorded it and why | Turns the plan into a coordination workflow |
| P0 | Publication and revisions | Draft/published/revised states, version number, published timestamp; retain previous published snapshot; flag revised information; reconfirm when material details change | Reduces confusion when the day's plan changes |
| P0 | Simple access control | Project editors/publishers and recipients; restrict personal/private details; disable recipient links when access is revoked | Supports a house tool containing phone numbers, private notes, and unreleased production information |
| P0 | Reuse | Duplicate yesterday's sheet, reuse roster and locations, archive finished days | Saves time without a template-design system |

P0 means part of the proposed minimum product, not a confirmed build commitment. Revision snapshots and explicit permissions are proposed supporting features; they are not claims about StudioBinder functionality established by the earlier research.

## Kerala / Indian workflow defaults

- Support English and Malayalam text in all user-entered fields and exported PDFs, including mixed-language names and notes. Start with one clear interface language; a full interface translation can follow.
- Use Asia/Kolkata dates and times by default, explicit AM/PM in the recipient view, and Celsius for weather if added. Support overnight shoots across calendar dates; do not assume wrap occurs before midnight.
- Default phone entry to +91 while allowing international numbers. Treat phone as the primary contact method and email as optional.
- Provide editable departments and positions. Candidate starting roles include production controller, production executive/manager, direction/AD team, camera, art, costumes, makeup, sound, lighting, transport, and catering. Confirm names and responsibilities with Pauly JR before fixing labels.
- Include reporting/assembly point, local landmark, location contact, parking, and transport instructions. Start with notes rather than a vehicle-routing or hotel-management module.
- Make mobile pages light and PDFs compact. Downloaded PDFs are the initial fallback for weak connectivity; full offline editing is deferred.
- Make private call times and instructions available through recipient-specific links; a general share link/PDF must not disclose recipient-private notes. Do not expose the complete private roster to every link holder by default.
- Prioritize a manually shareable WhatsApp-friendly message and PDF/link. This is a channel-design recommendation, not a verified statement that Pauly JR currently uses WhatsApp. Manual sharing cannot establish message delivery/read status; record explicit link acknowledgments separately.

## Useful soon, after the core works

| Capability | Initial treatment | Expansion trigger |
| --- | --- | --- |
| Weather | Keep manual weather/rain contingency notes; automatic forecasts are P1 | Staff find forecasts useful during pilots; forecast source and update age can be shown clearly |
| Tomorrow's preview | One optional notes field | Repeated need for a structured advance schedule |
| Automated WhatsApp or SMS | Manual share and follow-up first | Confirm volume, consent, provider availability, template rules, and costs before implementing |
| Availability calendar | Capture known availability as notes | Repeated scheduling conflicts justify a dedicated calendar |
| Approval workflow | One named publisher, with a simple draft/publish step | Actual team requires multi-stage approvals |
| Bulk schedule import | Manual scene entry, duplication, uploaded schedules | Existing sheet formats justify CSV/Excel import or integration |
| Department exports | Shared sheet plus personalized times/notes | Frequent demand for genuinely different documents |

## Defer from the MVP

- Screenplay editor, AV script editor, revision-color system, and episodic script organization.
- Automatic script breakdown/tagging, automated script-side generation, and script parsing.
- Full stripboard scheduling, schedule optimization, multiple competing schedules, DOOD reports, and comprehensive breakdown reports.
- Storyboard editor, shot-list authoring, lookbooks, image editing, camera arrows, and visual preproduction tools. Existing outputs can be attached.
- General documents editor, kanban/task management, and complex calendar dependencies.
- Drag-and-drop call sheet layout design, arbitrary grids, fonts, border colors, column controls, reusable layout-template marketplace, and multiple branded template systems. Use one good house template.
- Detailed email-deliverability dashboard: spam/blocked/dropped/deferred statuses, view-count charts, and complex analytics. A simple send-failure indicator is still useful if email delivery exists.
- Native Android/iOS applications and full offline editing.
- Multi-tenant SaaS billing, public onboarding, enterprise administration, and white-label settings. Support multiple films within the single Pauly JR workspace.
- Complex call-sheet grouping; project + date + archive is sufficient initially.

These are deferred for focus, not judged unnecessary for all productions. Retain hospital details, personal reporting times, location instructions, and confirmations even though they look small: they directly support shoot-day coordination.

## Suggested initial screens

1. Projects and upcoming shoot days.
2. Project cast/crew directory.
3. Shoot-day editor with locations, scenes, times, notes, and attachments.
4. Preview and publish, including PDF export and manual sharing.
5. Confirmation list and follow-ups.
6. Recipient mobile call sheet.

Locations can initially be edited inside a shoot day and reused; they do not need a separate full module. A first pilot should exercise one real shoot day and a revision to that day.

## First-pilot acceptance criteria

- Staff can copy the previous day, update the plan, and publish a correctly branded call sheet without re-entering the whole roster.
- A recipient can open their link on a phone, identify their reporting time and meeting point, call the coordinator, and acknowledge without creating an account.
- Malayalam and English text render correctly in the mobile page and exported PDF.
- An overnight shoot keeps each event associated with the correct date/time.
- A location or call-time revision produces a new identifiable version; production can distinguish confirmation of an old version from confirmation of the current version.
- Manual sharing is never reported as proof of delivery or reading.
- Recipient-private notes are excluded from general PDFs and other recipients' pages.
- Editors can identify unconfirmed people and record a confirmation received by phone, with an audit note.

## Items to validate later

Obtain a redacted current call sheet, roster format, and shoot-day update example. Confirm who drafts, approves, publishes, and follows up; how recipients receive information; whether department heads acknowledge for groups; which languages the team wants; and how much scene scheduling belongs in the first version. No private internal data was used in this draft.

## Research references

- StudioBinder call sheet product: https://www.studiobinder.com/call-sheet-software/
- StudioBinder call sheet help index: https://support.studiobinder.com/en/collections/67646-call-sheets
- Personal reporting times: https://support.studiobinder.com/en/articles/6724187-how-to-set-individual-call-times
- Schedule import: https://support.studiobinder.com/en/articles/10440201-how-to-import-a-schedule-into-a-call-sheet
- Explicit/manual confirmations: https://support.studiobinder.com/en/articles/11759345-how-to-manually-confirm-a-call-sheet
- Resetting confirmations: https://support.studiobinder.com/en/articles/6742363-how-to-reset-call-sheet-confirmations
- Pauly JR public company profile: https://www.linkedin.com/company/paulyjrpictures
- Pauly JR public YouTube channel: https://www.youtube.com/channel/UCpYD3UJ6dedGW5n_3FZjA_g

The sources establish reference-product capabilities and public brand identity. They do not establish Pauly JR's internal operating procedures or validate this prioritization through user research.
