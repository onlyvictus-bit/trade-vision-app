"""Materialize only validated local market records for an offline desk, outside Git."""
from pathlib import Path
import os
import sys
import time
import json

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "apps" / "api"))
from app.dhan_research import catalog, load_session


def publish_snapshot(root):
    batch = str(time.time_ns())
    output = root / "replay-snapshots"
    directory = output / batch
    directory.mkdir(parents=True, exist_ok=False)
    index = catalog(root)
    valid = []
    for entry in index["sessions"]:
        i = entry["instrument"]
        record = load_session(root, entry["date"], i["exchange_segment"], i["security_id"])
        if not record["bars"] and not record["ticks"]:
            continue
        name = entry["date"]+"_"+i["exchange_segment"]+"_"+i["security_id"]+".json"
        record["snapshot_at"] = int(batch) // 10**9
        (directory / name).write_text(json.dumps(record, allow_nan=False, separators=(",", ":")), encoding="utf8")
        valid.append(entry)
    if not valid:
        raise ValueError("No saved sessions.")
    index.update(sessions=valid, batch=batch, snapshot_at=int(batch) // 10**9)
    temporary = output / (batch+".json")
    temporary.write_text(json.dumps(index), encoding="utf8")
    temporary.replace(output / "index.json")
    print("Offline market sessions", len(valid))


if __name__ == "__main__":
    publish_snapshot(Path(os.environ["LOCALAPPDATA"]) / "TradeVision" / "DhanDepth")
