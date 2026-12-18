import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from pydantic import ValidationError

from .main import app, requests_by_ip
from .scene_import import ParsedScenes


class SceneImport(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.enterContext(patch("backend.scene_import.require_key"))
        self.openai = self.enterContext(patch("backend.scene_import.AsyncOpenAI"))
        client = self.openai.return_value.__aenter__.return_value
        self.parse = client.responses.parse = AsyncMock()
        self.parse.return_value.status = "completed"
        self.addCleanup(requests_by_ip.clear)

    def preview(self, text, **fields):
        data = {
            "general_call": "",
            "cast": [],
            "contacts": [],
            "scenes": [],
            "used": [],
            "warnings": [],
        }
        self.parse.return_value.output_parsed = ParsedScenes(**(data | fields))
        with patch("backend.main.connect") as connect:
            response = self.client.post("/parse-scenes", json={"text": text})
            connect.assert_not_called()
        self.assertEqual(response.status_code, 200, response.text)
        self.parse.assert_awaited_once()
        self.assertEqual(self.parse.await_args.kwargs["input"], text)
        self.assertEqual(self.openai.call_args.kwargs["max_retries"], 0)
        return response.json()

    def test_calls_cast_assignments_and_missing_lines(self):
        lines = [
            "General call 5:30 AM, Cast call 05:45",
            "Scene 12A - EXT. FERRY CABIN - DAWN",
            "Cast: Arun (Ravi), Meera (മീര) call 06:15. Shoot 7:00 AM",
            "Lunch break 1:00 PM at Ferry Cabin.",
            "Wrap 6:00 PM.",
            "xyzzy",
        ]
        data = self.preview(
            "\n".join(lines),
            used=lines[:3],
            cast=[
                {"name": "Arun", "character": "Ravi", "day_offset": 0, "time": ""},
                {"name": "Meera", "character": "മീര", "day_offset": 0, "time": "06:15"},
            ],
            scenes=[
                {
                    "kind": "scene",
                    "number": "12A",
                    "description": "EXT. DAWN",
                    "time": "07:00",
                    "raw_time": "7:00 AM",
                    "location": "FERRY CABIN",
                    "cast": ["Arun (Ravi)", "Meera"],
                    "day_offset": 0,
                }
            ],
        )
        self.assertEqual(data["general_call"], "05:30")
        self.assertEqual([a["time"] for a in data["cast"]], ["05:45", "06:15"])
        scene, meal, wrap = data["scenes"]
        self.assertEqual(scene["location"], "Ferry Cabin")
        self.assertEqual(scene["cast"], ["Arun", "Meera"])
        self.assertEqual((meal["kind"], meal["time"]), ("meal", "13:00"))
        self.assertEqual((wrap["kind"], wrap["time"]), ("wrap", "18:00"))
        self.assertEqual(data["warnings"], ["xyzzy"])

    def test_ambiguous_and_24_hour_clocks(self):
        lines = [
            "07:00 Scene 12A – Ravi waits",
            "7:00 Scene 13 – മീര",
            "Scene 14 – Ferry",
        ]
        scenes = [
            {
                "kind": "scene",
                "number": number,
                "description": description,
                "time": "07:00" if raw else "",
                "raw_time": raw,
                "day_offset": 0,
                "cast": [],
                "location": "",
            }
            for number, description, raw in [
                ("12A", "Ravi waits", "07:00"),
                ("13", "മീര", "7:00"),
                ("14", "Ferry", ""),
            ]
        ]
        data = self.preview("\n".join(lines), scenes=scenes, used=lines)
        self.assertEqual([e["time"] for e in data["scenes"]], ["07:00", "", ""])
        self.assertIn("Ambiguous", data["warnings"][0])

    def test_unused_input(self):
        self.assertEqual(self.preview("xyzzy")["warnings"], ["xyzzy"])

    def test_invalid_input_and_failed_extraction(self):
        for text in ("  ", "a" * 12001):
            response = self.client.post("/parse-scenes", json={"text": text})
            self.assertEqual(response.status_code, 422)
        self.parse.assert_not_called()
        with self.assertRaises(ValidationError) as invalid:
            ParsedScenes.model_validate({"scenes": [{"time": "25:90"}]})
        for error in [TimeoutError(), invalid.exception]:
            self.parse.side_effect = error
            response = self.client.post("/parse-scenes", json={"text": "12A Jetty"})
            self.assertEqual(response.status_code, 503)
        self.assertEqual(self.parse.await_count, 2)
