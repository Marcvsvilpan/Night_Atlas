import csv
import hashlib
import io
import json
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1] / "docs/research/2026-12-18-calibration"
HEIGHTS = [4, 6, 8, 10, 12]
RADII = [5, 9, 8, 12]
SEED = 18122026


def sha(b):
    return hashlib.sha256(b).hexdigest()


def csv_text(rows):
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=list(rows[0]), lineterminator="\n")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: round(float(v), 7) if isinstance(v, (float, np.floating)) else v
                         for k, v in row.items()})
    return out.getvalue()


def emit(name, text, write):
    path = HERE / name
    if write:
        path.write_text(text, encoding="utf-8")
    elif path.read_text(encoding="utf-8") != text:
        raise ValueError(f"Replay differs from {name}")


def load():
    with np.load(HERE / "derived.npz", allow_pickle=False) as data:
        return json.loads((HERE / "inventory.json").read_text()), data["lux"], data["stress"]
