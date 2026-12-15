begin;
create schema pjr;
revoke all on schema pjr from public;
create table pjr.sheets (
 id uuid primary key default gen_random_uuid(),
 edit_key_hash bytea not null,
 version integer not null default 1 check (version > 0),
 body jsonb not null check (jsonb_typeof(body) = 'object'),
 updated_at timestamptz not null default now()
);
create table pjr.shares (
 share_id uuid primary key default gen_random_uuid(),
 sheet_id uuid not null references pjr.sheets(id) on delete cascade,
 sheet_version integer not null check (sheet_version > 0),
 public_body jsonb not null check (jsonb_typeof(public_body) = 'object'),
 published_at timestamptz not null default now()
);
create index shares_sheet_id on pjr.shares(sheet_id);
create role pjr_api nologin;
grant usage on schema pjr to pjr_api;
grant select, insert, update, delete on pjr.sheets to pjr_api;
grant select, insert on pjr.shares to pjr_api;
commit;
