begin;
-- Each existing sheet starts in its own production. A matching title is not proof of ownership.
alter table pjr.sheets add column movie_id uuid not null default gen_random_uuid();
create index sheets_movie_updated on pjr.sheets(movie_id, updated_at desc);
commit;
