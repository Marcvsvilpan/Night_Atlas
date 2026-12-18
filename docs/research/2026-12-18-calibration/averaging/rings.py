"""Recalculate the supplement's direct lux from the frozen Signify IES sample.
Only the two native azimuth grids in this sample are supported.
"""
import argparse
from bisect import bisect_right
from hashlib import sha256
import json
from math import atan2, degrees, hypot
from pathlib import Path
import re

base = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("cache", type=Path)
parser.add_argument("--write", action="store_true")
args = parser.parse_args()
profiles = json.loads((base.parent / "profiles.json").read_text())["profiles"]


def extract(p):
    raw = (args.cache / (p["id"] + ".ies")).read_bytes()
    text = raw.decode("latin1")
    assert re.search(r"^\[MANUFAC\]\s*brand Philips, Signify\s*$", text, re.M)
    assert re.search(r"^\[TEST\]\s*" + re.escape(p["test"]) + r"\s*$", text, re.M)
    if sha256(raw).hexdigest() != p["sha256"]:
        if args.write:
            raise ValueError("Changed source bytes for " + p["id"])
        print("Changed source bytes, checking numeric agreement for", p["id"])
    vals = list(map(float, text.split("TILT=NONE")[1].split()))
    nv, nh, kind = map(int, vals[3:6])
    assert kind == 1 and nh in (73, 145) and len(vals) == 13 + nv + nh + nv * nh
    theta = vals[13:13+nv]
    assert vals[13+nv:13+nv+nh] == [i * 2.5 for i in range(nh)]

    def ring(r, h):
        angle = degrees(atan2(r, h))
        i = bisect_right(theta, angle) - 1
        assert 0 <= i < nv - 1
        w = (angle - theta[i]) / (theta[i+1] - theta[i])
        result = []
        for j in range(144):
            col = j if j < nh else 144-j
            k = 13 + nv + nh + col * nv + i
            cd = vals[2] * ((1-w)*vals[k] + w*vals[k+1])
            result.append(round(cd * h / hypot(r, h)**3, 10))
        return result

    return {"id": p["id"], "manufacturer": "Signify", "sha256": p["sha256"],
            "lux": {str(h): {str(r): ring(r, h) for r in (5, 8, 9, 12)}
                    for h in (4, 6, 7, 8, 10, 12)}}


data = [extract(p) for p in profiles]
path = base / "rings.json"
if args.write:
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
else:
    saved = json.loads(path.read_text())
    assert len(data) == len(saved)
    for p, q in zip(data, saved):
        for key in ("id", "manufacturer", "sha256"):
            assert p[key] == q[key]
        for h, rings in p["lux"].items():
            for r, values in rings.items():
                other = q["lux"][h][r]
                assert len(other) == 144 and max(abs(x-y) for x, y in zip(values, other)) < 1e-9
    print("Verified", len(data), "IES files at six gaps and four radii.")
