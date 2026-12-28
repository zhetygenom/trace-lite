import json
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from .main import app, ROOT, DEMO, datasets

client = TestClient(app)


class ApiTests(unittest.TestCase):
    def test_demo(self):
        self.assertEqual(client.get("/api/health").json(), {"status": "ok"})
        data = client.get("/api/demo").json()
        self.assertEqual(
            [len(data[k]) for k in ("transactions", "accounts", "cases")],
            [1000, 205, 16],
        )
        self.assertEqual(
            client.get("/api/results.csv").content.replace(b"\r\n", b"\n"),
            (ROOT / "results.csv").read_bytes().replace(b"\r\n", b"\n"),
        )
        offline = json.loads((ROOT / "frontend/public/demo_bundle.json").read_bytes())
        for key, value in dict(data, mode="offline").items():
            self.assertTrue(offline[key] == value, key)
        for case in data["cases"]:
            graph = client.get("/api/graph", params={"case_id": case["id"]}).json()
            self.assertEqual(len(graph.get("step_edges", graph["edges"])), case["n_tx"])
            for node in graph["nodes"]:
                self.assertTrue(all(0.08 <= node[k] <= 0.92 for k in ("x", "y")))
        graph = client.get("/api/graph?account=ACC0188&depth=2").json()
        self.assertLessEqual(len(graph["nodes"]), 41)
        self.assertGreater(graph["hidden_nodes"], 0)
        self.assertGreater(len(graph["nodes"]), 21)
        self.assertEqual(
            len({(e["source"], e["target"]) for e in graph["edges"]}),
            len(graph["edges"]),
        )
        for c in data["cases"]:
            g = data["graphs"][c["id"]]
            if c["type"] == "structuring":
                self.assertEqual(len(g["edges"]), 1)
                self.assertEqual(g["edges"][0]["tx_ids"], c["tx_ids"])
                self.assertEqual(g["edges"][0]["amount"], c["total_out"])
            for locale in ("en", "kz"):
                draft = data["translations"][locale][c["id"]]
                self.assertTrue(draft["draft"]["unknowns"])
                self.assertNotIn("ACC", json.dumps(draft))

    def test_upload(self):
        def upload(body):
            return client.post("/api/upload", files={"file": ("test.csv", body)})

        header, row = DEMO.read_bytes().splitlines()[:2]
        for bad in (b"", b"a;b", header, header + b"\n1", b"\xff"):
            response = upload(bad)
            self.assertEqual(response.status_code, 400)
            self.assertIn("row_errors", response.json()["error"])
        data = upload(
            b"\xef\xbb\xbf" + (header + b"\ninvalid\n" + row).replace(b",", b";")
        ).json()
        self.assertEqual(data["warnings"][0]["row"], 2)
        self.assertEqual(data["summary"]["n_tx"], 1)
        key = data["dataset_id"]
        self.addCleanup(datasets.pop, key)
        event = dict(datasets[key][0][0], transaction_id="new")
        event["sender_age_days"] = event.pop("sender_account_age_days")
        response = client.post(
            "/api/v1/events/transaction", params={"dataset_id": key}, json=event
        )
        self.assertIn("suggested_action", response.json())
        self.assertEqual(response.json()["context_size"], 1)
        event["timestamp"] = "2000-01-01T00:00"
        previous = client.post(
            "/api/v1/events/transaction", params={"dataset_id": key}, json=event
        )
        self.assertEqual(previous.json()["context_size"], 0)
        self.assertEqual(len(datasets[key][0]), 1)

    def test_example(self):
        event = json.loads((ROOT / "sample_input.json").read_bytes())
        expected = json.loads((ROOT / "sample_output.json").read_bytes())
        response = client.post("/api/v1/events/transaction", json=event)
        self.assertEqual(response.json(), expected)

    def test_csv_contract(self):
        def upload(data):
            return client.post("/api/upload", files={"file": ("sample.csv", data)})

        self.assertEqual(upload(b"x" * (10 * 1024 * 1024 + 1)).status_code, 413)
        self.assertEqual(
            upload(b"city;channel").json()["error"]["missing"][0], "transaction_id"
        )
        lines = DEMO.read_bytes().splitlines()
        data = b"\n".join([lines[0].upper(), lines[2], lines[1], lines[2]])
        bundle = upload(data).json()
        key = bundle["dataset_id"]
        self.addCleanup(datasets.pop, key)
        self.assertEqual(bundle["summary"]["skipped_rows"], 1)
        self.assertEqual(upload(data).json()["dataset_id"], key)
        self.assertEqual(
            [t["id"] for t in bundle["transactions"]], ["T000002", "T000001"]
        )
        self.assertEqual(
            client.get("/api/cases", params={"dataset_id": key}).json()["cases"], []
        )
        self.assertEqual(client.get("/api/graph?account=invalid").status_code, 404)
        self.assertEqual(
            client.get("/api/graph?case_id=C01&account=X").status_code, 400
        )
        self.assertEqual(client.get("/api/demo").json()["summary"]["ungrouped_high"], 0)
        self.assertEqual(
            client.get("/api/results.csv?dataset_id=none").json()["error"]["code"],
            "DATASET_NOT_FOUND",
        )

    @patch.dict(os.environ, {}, clear=True)
    def test_drafts(self):
        for lang, word in zip(("ru", "kz", "en"), ("Черновик", "Тәуекел", "Risk")):
            draft = client.post(
                "/api/explain", json=dict(case_id="C01", lang=lang)
            ).json()
            self.assertIn(word, draft["draft"]["summary"])
            self.assertTrue(draft["draft"]["unknowns"])
        os.environ["OPENAI_API_KEY"] = "test"
        with patch("httpx.post") as post:
            post.return_value.json.return_value = {
                "choices": [
                    {
                        "message": {
                            "content": json.dumps(
                                dict(
                                    summary="Оценка риска",
                                    facts=["Есть операции"],
                                    next_steps=["Проверить связи"],
                                )
                            )
                        }
                    }
                ]
            }

            def request():
                return client.post("/api/explain", json={"account": "ACC0188"}).json()[
                    "source"
                ]

            self.assertEqual(request(), "llm")
            self.assertNotIn("ACC", str(post.call_args))
            post.return_value.json.return_value["choices"][0]["message"]["content"] = (
                json.dumps(
                    dict(
                        summary="Виновен",
                        facts=["Есть операции"],
                        next_steps=["Проверить связи"],
                    )
                )
            )
            self.assertEqual(request(), "template")
            post.return_value.json.return_value = {}
            self.assertEqual(request(), "template")
