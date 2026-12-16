"""Movie integration checks using a migrated test database and no model calls."""

import os
import unittest
from contextlib import nullcontext
from unittest.mock import patch

import psycopg
from fastapi import HTTPException
from psycopg.rows import dict_row

from . import main
from .assistant import EditorQuestion, Question
from .models import Sheet
from .sheet_tools import SheetTools


@unittest.skipUnless(os.getenv("TEST_DATABASE_URL"), "Set TEST_DATABASE_URL to run")
class Movies(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        db = psycopg.connect(os.environ["TEST_DATABASE_URL"], row_factory=dict_row)
        self.addCleanup(db.close)  # Closing rolls back every test's inserts.
        self.enterContext(patch.object(main, "connect", return_value=nullcontext(db)))
        self.enterContext(patch.object(main, "require_key"))
        self.answer = self.enterContext(patch.object(main, "answer"))
        self.sheet = Sheet(
            title="Ferry",
            shoot_date="2026-12-15",
            general_call="06:00",
            primary_location_id="jetty",
            locations=[{"id": "jetty", "name": "Jetty"}],
            contacts=[],
            cast=[
                {
                    "id": "lead",
                    "name": "Anu",
                    "character": "Riya",
                    "time": "07:00",
                    "phone": "private",
                }
            ],
            schedule=[],
        )
        self.first = main.create(self.sheet)
        self.second = main.create(self.sheet, self.first["id"])
        self.other = main.create(self.sheet)

    def test_creation_and_library_without_credentials(self):
        self.assertEqual(set(self.first), {"id", "movie_id", "version"})
        self.assertEqual(self.first["movie_id"], self.second["movie_id"])
        self.assertNotEqual(self.first["movie_id"], self.other["movie_id"])
        rows = main.library(self.first["id"])
        self.assertEqual({r["id"] for r in rows}, {self.first["id"], self.second["id"]})
        self.assertEqual(rows[0]["cast"][0]["character"], "Riya")
        self.assertEqual(rows[0]["cast"][0]["phone"], "private")
        other_rows = main.library(self.other["id"])
        self.assertEqual([r["id"] for r in other_rows], [self.other["id"]])

    async def test_movie_and_share_scopes(self):
        data = self.sheet.model_dump(mode="json")
        data["general_call"] = "08:15"
        q = EditorQuestion(
            question="When is call?",
            scope="movie",
            current=data,
            saved_id=self.first["id"],
            anchor_id=self.first["id"],
        )
        await main.editor_ask(q)
        records = self.answer.await_args.args[1]
        self.assertEqual([r[0] for r in records], ["current", str(self.second["id"])])
        tools = SheetTools(records)
        self.assertIn("8:15 AM IST", tools.get_sheet_details()[0]["excerpt"])
        self.assertNotIn("private", str(tools.get_cast()))
        link = main.publish(self.first["id"], main.Version(version=1))
        await main.shared_ask(link["share_id"], Question(question="Who is due?"))
        records = self.answer.await_args.args[1]
        self.assertEqual(len(records), 1)
        self.assertNotIn("phone", records[0][2]["cast"][0])

    async def test_editor_directory_and_movie_search_without_credentials(self):
        data = self.sheet.model_dump(mode="json")
        data["schedule"] = [
            {
                "id": "scene",
                "kind": "scene",
                "time": "10:00",
                "number": "7",
                "description": "Arrival",
                "script": "Off the record",
            }
        ]
        change = main.Update(version=1, body=data)
        main.update(self.first["id"], change)
        rows = [r for r in main.movies() if r["movie_id"] == self.first["movie_id"]]
        self.assertEqual(len(rows), 2)
        self.assertEqual(set(rows[0]), {"id", "movie_id", "version", "body"})
        self.assertIn("private", str(rows))
        self.assertIn("Off the record", str(rows))
        q = EditorQuestion(
            question="Show scenes",
            current=None,
            scope="movie",
            anchor_id=self.first["id"],
        )
        await main.editor_ask(q)
        records = self.answer.await_args.args[1]
        self.assertEqual(len(records), 2)
        self.assertIn("Off the record", str(records))
        self.assertNotIn("private", str(SheetTools(records).get_cast()))

    async def test_movie_schedule_distinguishes_empty_missing_and_populated_days(self):
        normal = self.sheet.model_dump(mode="json")
        normal["schedule"] = [
            {"id": "meal", "kind": "meal", "time": "13:00", "description": "Lunch"}
        ]
        main.update(self.first["id"], main.Update(version=1, body=normal))
        empty = self.sheet.model_dump(mode="json")
        empty["shoot_date"] = "2026-12-16"
        empty["cast"] = []
        empty["locations"] = [{"id": "jetty"}]
        main.update(self.second["id"], main.Update(version=1, body=empty))
        question = EditorQuestion(
            question="What is scheduled on 16 December?",
            current=None,
            scope="movie",
            anchor_id=self.first["id"],
        )
        await main.editor_ask(question)
        tools = SheetTools(self.answer.await_args.args[1], movie_scope=True)

        result = tools.get_schedule(shoot_date="2026-12-16")
        self.assertEqual(result["status"], "empty_schedule")
        self.assertEqual(result["message"], "Nothing is scheduled yet for 16 December 2026.")
        source = tools.sources[result["sheets"][0]["source"] - 1]
        self.assertEqual(source["sheet"], str(self.second["id"]))
        self.assertEqual(source["label"], "Shoot day 2")
        self.assertEqual(source["anchor"], "sheet-summary")
        self.assertIn("General call 6:00 AM IST · Primary location pending", source["text"])
        self.assertIn("Schedule entries 0 · Cast 0 · Contacts 0", source["text"])
        self.assertEqual(tools.get_schedule(shoot_date="2026-12-29")["status"], "no_sheet")
        self.assertEqual(tools.get_schedule(shoot_date="2026-12-15")[0]["entry"], "Lunch")
        self.assertIn("No matches", tools.get_schedule("director", shoot_date="2026-12-15")["message"])
        self.assertNotIn(
            "status", tools.get_schedule(film="Another Film", shoot_date="2026-12-15")
        )

    def test_unfinished_day_autosaves_without_publishing(self):
        data = self.sheet.model_dump(mode="json")
        data["locations"][0]["name"] = ""
        data["cast"][0]["character"] = ""
        data["schedule"] = [{"id": "s", "kind": "scene", "time": "", "description": ""}]
        change = main.Update(version=1, body=data)
        main.update(self.first["id"], change)
        saved = main.read(self.first["id"])
        self.assertEqual(saved["body"]["locations"][0]["name"], "")
        with self.assertRaises(HTTPException) as err:
            main.publish(self.first["id"], main.Version(version=2))
        self.assertEqual(err.exception.status_code, 422)

    def test_open_edits_keep_versions_and_published_snapshots(self):
        sheet_id = self.first["id"]
        data = self.sheet.model_dump(mode="json")
        data["schedule"] = [
            {
                "id": "s1",
                "kind": "scene",
                "time": "07:00",
                "number": "12A",
                "description": "Ferry",
                "script": "Private dialogue",
            }
        ]
        main.update(sheet_id, main.Update(version=1, body=data))
        body = main.read(sheet_id)["body"]
        self.assertEqual(body["schedule"][0]["script"], "Private dialogue")
        body["locations"][0].update(name="", address="Kochi")
        body["locations"].append({"id": "second", "name": "   "})
        body["cast"][0].update(time="08:15", phone="replacement")
        body["schedule"][0].update(script="Updated editor dialogue", description="New scene")
        change = main.Update(version=2, body=body)
        main.update(sheet_id, change)
        with self.assertRaises(HTTPException) as stale:
            main.update(sheet_id, change)
        self.assertEqual(stale.exception.status_code, 409)

        editor = main.read(sheet_id)["body"]
        self.assertEqual(editor["cast"][0]["phone"], "replacement")
        self.assertEqual(editor["schedule"][0]["script"], "Updated editor dialogue")
        link = main.publish(sheet_id, main.Version(version=3))
        snapshot = main.shared(link["share_id"])["body"]
        self.assertEqual(snapshot["locations"][0]["address"], "Kochi")
        self.assertEqual(snapshot["cast"][0]["time"], "08:15")
        self.assertEqual(snapshot["schedule"][0]["description"], "New scene")
        self.assertNotIn("phone", snapshot["cast"][0])
        self.assertEqual(snapshot["schedule"][0]["script"], "")
        editor["cast"] = []
        main.update(sheet_id, main.Update(version=3, body=editor))
        self.assertEqual(main.read(sheet_id)["body"]["cast"], [])
        self.assertEqual(main.shared(link["share_id"])["body"], snapshot)

    def test_delete_without_credentials_removes_sheet_and_snapshots(self):
        first, second = self.first["id"], self.second["id"]
        link = main.publish(first, main.Version(version=1))
        main.delete(first)
        main.delete(first)
        with self.assertRaises(HTTPException) as missing:
            main.read(first)
        self.assertEqual(missing.exception.status_code, 404)
        with self.assertRaises(HTTPException) as unpublished:
            main.shared(link["share_id"])
        self.assertEqual(unpublished.exception.status_code, 404)
        self.assertEqual(main.read(second)["movie_id"], self.first["movie_id"])
        main.delete(second)
        self.assertFalse(any(row["movie_id"] == self.first["movie_id"] for row in main.movies()))
