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
        self.auth = "Bearer " + self.first["edit_key"]
        self.second = main.create(self.sheet, self.first["id"], self.auth)
        self.other = main.create(self.sheet)

    def test_library_and_permissions(self):
        self.assertEqual(self.first["movie_id"], self.second["movie_id"])
        self.assertNotEqual(self.first["movie_id"], self.other["movie_id"])
        rows = main.library(self.first["id"], self.auth)
        self.assertEqual({r["id"] for r in rows}, {self.first["id"], self.second["id"]})
        self.assertEqual(rows[0]["cast"][0]["character"], "Riya")
        with self.assertRaises(HTTPException):
            main.library(self.other["id"], self.auth)
        with self.assertRaises(HTTPException):
            main.create(self.sheet, self.other["id"], self.auth)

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
        with self.assertRaises(HTTPException):
            await main.editor_ask(q, "Bearer wrong")
        await main.editor_ask(q, self.auth)
        records = self.answer.await_args.args[1]
        self.assertEqual([r[0] for r in records], ["current", str(self.second["id"])])
        tools = SheetTools(records)
        self.assertIn("08:15", tools.get_sheet_details()[0]["excerpt"])
        self.assertNotIn("private", str(tools.get_cast()))
        link = main.publish(self.first["id"], main.Version(version=1), self.auth)
        await main.shared_ask(link["share_id"], Question(question="Who is due?"))
        records = self.answer.await_args.args[1]
        self.assertEqual(len(records), 1)
        self.assertNotIn("phone", records[0][2]["cast"][0])
