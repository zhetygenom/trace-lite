import json
from .scoring import load_transactions
from .bundle import ROOT, DEMO, build_bundle

if __name__ == "__main__":
    bundle = build_bundle(load_transactions(DEMO))
    bundle["mode"] = "offline"
    path = ROOT / "frontend/public/demo_bundle.json"
    path.write_bytes(json.dumps(bundle, ensure_ascii=False, allow_nan=False).encode())
    print(bundle["summary"])
