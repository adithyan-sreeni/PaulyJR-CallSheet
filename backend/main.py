import hashlib
import os
import secrets
from collections import deque
from pathlib import Path
from threading import Lock
from time import monotonic
from uuid import UUID

import psycopg
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, ValidationError
from starlette.concurrency import run_in_threadpool

from .assistant import EditorQuestion, Question, answer, require_key
from .models import DraftSheet, Sheet

# Load backend/.env regardless of the launch directory. Hosting variables take precedence.
load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI(title="Pauly JR call sheets")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "FRONTEND_ORIGIN",
        "http://localhost:5173,http://localhost:5174,https://paulyjr.vercel.app",
    ).split(","),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
requests_by_ip = {}
limit_lock = Lock()


@app.middleware("http")
async def limits(request: Request, next_handler):
    if request.method in {"PUT", "POST"}:
        ip = request.client.host if request.client else "unknown"
        asking = request.url.path.rstrip("/").endswith("/ask")
        bucket = (ip, asking)
        now = monotonic()
        with limit_lock:
            if len(requests_by_ip) >= 1024:
                for key in list(requests_by_ip):
                    if requests_by_ip[key][-1] < now - 60:
                        del requests_by_ip[key]
            if bucket not in requests_by_ip and len(requests_by_ip) >= 1024:
                return JSONResponse({"detail": "Server busy"}, 429)
            times = requests_by_ip.setdefault(bucket, deque())
            while times and times[0] < now - 60:
                times.popleft()
            if len(times) >= (10 if asking else 60):
                return JSONResponse({"detail": "Try again in a minute"}, 429)
            times.append(now)
        buf = bytearray()
        async for chunk in request.stream():
            if len(buf) + len(chunk) > 512_000:
                return JSONResponse({"detail": "Sheet exceeds 500 KB"}, 413)
            buf.extend(chunk)
        # Replay the bounded body for FastAPI's normal validation.
        request._body = bytes(buf)
    response = await next_handler(request)
    response.headers["Cache-Control"] = "no-store"
    return response


def connect():
    return psycopg.connect(
        os.environ["DATABASE_URL"],
        row_factory=dict_row,
        prepare_threshold=None,
        connect_timeout=5,
    )


class Version(BaseModel):
    version: int = Field(ge=1)


class Update(Version):
    body: DraftSheet


def draft(db, sheet_id, auth, lock=False, *, allow_public=False):
    query = "select id, movie_id, version, body from pjr.sheets where id=%s"
    params = [sheet_id]
    if auth or not allow_public:
        scheme, _, token = (auth or "").partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise HTTPException(401, "Editor key required")
        query += " and edit_key_hash=%s"
        params.append(hashlib.sha256(token.encode()).digest())
    row = db.execute(query + (" for update" if lock else ""), params).fetchone()
    if not row:
        raise HTTPException(404, "Sheet unavailable")
    return row


def expected(row, version):
    if row["version"] != version:
        raise HTTPException(
            409,
            "Another tab saved a newer version. Your local draft is kept. Reopen the server copy to continue.",
        )


def movie_access(auth):
    # A visitor adding a day receives a key for that day only.
    return bool(auth and not auth.partition(" ")[2].startswith("day."))


def public_edit(original, incoming):
    """Merge editable fields by stable IDs so a browser never has to fetch secrets."""
    body = incoming.public()
    body["rain_note"] = original.get("rain_note", "")
    contacts = {c["id"] for c in body["contacts"]}
    for section in ("cast", "locations", "schedule"):
        previous = {entry["id"]: entry for entry in original[section]}
        for item in body[section]:
            before = previous.pop(item["id"], {})
            if section == "cast":
                for key in ("phone", "email"):
                    item[key] = before.get(key, "")
            elif section == "locations":
                for key in ("parking", "parking_url"):
                    item[key] = before.get(key, "")
                for key in ("contact_id", "emergency_id"):
                    if before.get(key) in contacts:
                        item[key] = before[key]
            elif before.get("script") and not before.get("share_script"):
                item["script"] = before["script"]
                item["share_script"] = False
        # A visitor cannot discard private data by removing its parent row.
        for removed in previous.values():
            if (
                removed.get("phone")
                or removed.get("email")
                or (removed.get("script") and not removed.get("share_script"))
            ):
                raise HTTPException(
                    403,
                    "Only the sheet creator can remove entries with private details.",
                )
    return DraftSheet.model_validate(body).model_dump(mode="json")


def public_body(body):
    return DraftSheet.model_validate(body).public()


@app.get("/movies")
def movies():
    # Return only the same allowlisted fields that can appear on a published link.
    with connect() as db:
        rows = db.execute(
            "select id, movie_id, version, body from pjr.sheets order by updated_at, id"
        ).fetchall()
    return [{**row, "body": public_body(row["body"])} for row in rows]

@app.get("/health")
def health_check():
    return {"stataus":"OK"}


@app.post("/sheets", status_code=201)
def create(
    body: DraftSheet,
    from_sheet: UUID | None = None,
    authorization: str | None = Header(None),
):
    token = secrets.token_urlsafe(32)
    with connect() as db:
        parent = (
            draft(db, from_sheet, authorization, allow_public=True)
            if from_sheet
            else None
        )
        if parent and not movie_access(authorization):
            token = "day." + token
        if parent and parent["body"]["title"] != body.title:
            raise HTTPException(422, "Use the movie's title for this shoot day.")
        row = db.execute(
            """insert into pjr.sheets(movie_id, edit_key_hash, body)
               values (coalesce(%s, gen_random_uuid()), %s, %s)
               returning id, movie_id, version""",
            (
                parent["movie_id"] if parent else None,
                hashlib.sha256(token.encode()).digest(),
                Jsonb(body.model_dump(mode="json")),
            ),
        ).fetchone()
        return {**row, "edit_key": token}


@app.get("/sheets/{sheet_id}/library")
def library(sheet_id: UUID, authorization: str | None = Header(None)):
    with connect() as db:
        movie = draft(db, sheet_id, authorization, allow_public=True)["movie_id"]
        if not movie_access(authorization):
            rows = db.execute(
                "select id, body from pjr.sheets where movie_id=%s order by updated_at desc",
                (movie,),
            ).fetchall()
            return [
                {
                    "id": row["id"],
                    **{
                        key: value
                        for key, value in public_body(row["body"]).items()
                        if key in ("cast", "locations", "contacts")
                    },
                }
                for row in rows
            ]
        return db.execute(
            """select id, body->'cast' as "cast", body->'locations' as locations,
                      body->'contacts' as contacts
               from pjr.sheets where movie_id=%s order by updated_at desc""",
            (movie,),
        ).fetchall()


@app.get("/sheets/{sheet_id}")
def read(sheet_id: UUID, authorization: str | None = Header(None)):
    with connect() as db:
        row = draft(db, sheet_id, authorization, allow_public=True)
        if not authorization:
            row["body"] = public_body(row["body"])
        return row


@app.put("/sheets/{sheet_id}")
def update(sheet_id: UUID, change: Update, authorization: str | None = Header(None)):
    with connect() as db:
        row = draft(db, sheet_id, authorization, lock=True, allow_public=True)
        expected(row, change.version)
        if row["body"]["title"] != change.body.title:
            raise HTTPException(422, "Use the movie's title for this shoot day.")
        body = (
            change.body.model_dump(mode="json")
            if authorization
            else public_edit(row["body"], change.body)
        )
        return db.execute(
            "update pjr.sheets set body=%s, version=version+1,updated_at=now() where id=%s returning id,movie_id,version",
            (Jsonb(body), sheet_id),
        ).fetchone()


@app.delete("/sheets/{sheet_id}", status_code=204)
def delete(sheet_id: UUID, authorization: str | None = Header(None)):
    with connect() as db:
        draft(db, sheet_id, authorization, lock=True)
        db.execute("delete from pjr.sheets where id=%s", (sheet_id,))


@app.post("/sheets/{sheet_id}/shares", status_code=201)
def publish(sheet_id: UUID, change: Version, authorization: str | None = Header(None)):
    with connect() as db:
        row = draft(db, sheet_id, authorization, lock=True, allow_public=True)
        expected(row, change.version)
        try:
            public = Sheet.model_validate(row["body"]).public()
        except ValidationError as exc:
            issue = exc.errors()[0]
            field = " ".join(str(part) for part in issue["loc"])
            raise HTTPException(
                422, f"Complete the sheet before sharing. {field} {issue['msg']}"
            ) from None
        return db.execute(
            "insert into pjr.shares(sheet_id,sheet_version,public_body) values(%s,%s,%s) returning share_id,sheet_version,published_at",
            (sheet_id, row["version"], Jsonb(public)),
        ).fetchone()


@app.get("/shares/{share_id}")
def shared(share_id: UUID):
    with connect() as db:
        row = db.execute(
            "select public_body as body,sheet_version,published_at from pjr.shares where share_id=%s",
            (share_id,),
        ).fetchone()
        if not row:
            raise HTTPException(404, "This shared sheet is unavailable.")
        return row


@app.post("/ask")
async def editor_ask(q: EditorQuestion, authorization: str | None = Header(None)):
    require_key()

    def saved_sheets():
        with connect() as db:
            movie = draft(db, q.anchor_id, authorization, allow_public=True)["movie_id"]
            rows = db.execute(
                "select id, version, body from pjr.sheets where movie_id=%s order by updated_at desc",
                (movie,),
            ).fetchall()
        return [
            (
                str(r["id"]),
                r["version"],
                r["body"]
                if movie_access(authorization)
                or (authorization and r["id"] == q.anchor_id)
                else public_body(r["body"]),
            )
            for r in rows
            if not q.current or r["id"] != q.saved_id
        ]

    sheets = []
    if q.scope == "movie":
        if not q.anchor_id:
            raise HTTPException(422, "Save a sheet in this movie first.")
        sheets = await run_in_threadpool(saved_sheets)
    if q.current:
        sheets.insert(0, ("current", None, q.current.model_dump(mode="json")))
    elif q.scope == "current":
        raise HTTPException(
            422,
            "The assistant couldn’t read this draft. Reopen the sheet and try again.",
        )
    return await answer(q, sheets)


@app.post("/shares/{share_id}/ask")
async def shared_ask(share_id: UUID, q: Question):
    record = await run_in_threadpool(shared, share_id)
    require_key()
    return await answer(q, [("current", record["sheet_version"], record["body"])])
