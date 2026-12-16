import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from .assistant import ParsedScenes
from .main import app
from .models import DraftEvent


class SceneImport(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.enterContext(patch("backend.assistant.require_key"))
        self.run_model = self.enterContext(patch("backend.assistant.Runner.run"))

    def test_preview_accepts_incomplete_scenes_without_writing(self):
        source = "12A Jetty\n13:00 Lunch\n00:30 next day - Ferry leaves"
        scenes = [
            dict(kind="scene", number="12A", description="Jetty", time="", day_offset=0),
            dict(kind="meal", number="", description="Lunch", time="13:00", day_offset=0),
            dict(kind="scene", number="", description="Ferry leaves", time="00:30", day_offset=1),
        ]
        self.run_model.return_value.final_output = ParsedScenes(scenes=scenes)
        with patch("backend.main.connect") as connect:
            response = self.client.post("/parse-scenes", json={"text": source})
            connect.assert_not_called()
        self.assertEqual(response.json(), {"scenes": scenes})
        self.assertEqual(self.run_model.await_args.args[1], source)
        for row in scenes:
            DraftEvent(id="new", **row)

    def test_invalid_input_and_failed_extraction(self):
        for text in ("  ", "a" * 12001):
            response = self.client.post("/parse-scenes", json={"text": text})
            self.assertEqual(response.status_code, 422)
        self.run_model.assert_not_called()
        self.run_model.return_value.final_output = ParsedScenes(scenes=[])
        response = self.client.post("/parse-scenes", json={"text": "Hello"})
        self.assertEqual(response.status_code, 422)
        self.run_model.side_effect = TimeoutError
        response = self.client.post("/parse-scenes", json={"text": "12A Jetty"})
        self.assertEqual(response.status_code, 503)
