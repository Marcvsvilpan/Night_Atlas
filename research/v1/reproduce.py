from common import HERE, BASE, sha, json
from pathlib import Path
import subprocess
import sys


def run(*args):
    subprocess.run(args,cwd=HERE,check=True)


if __name__=="__main__":
    root=HERE.parents[1]
    if (root/"SHA256SUMS").exists():
        for line in (root/"SHA256SUMS").read_text().splitlines():
            digest,name=line.split("  ",1)
            assert sha((root/name).read_bytes())==digest, name
    for line in (HERE/"SHA256SUMS").read_text().splitlines():
        digest,name=line.split("  ",1)
        assert sha((HERE/name).read_bytes())==digest, name
    earlier=BASE.parent/"2026-12-15-directional-calibration"
    cmd=["node",earlier/"reproduce.mjs"]
    if (root/"docs/field/observations").exists():
        cmd.append("--check-source")
    actual=json.loads(subprocess.check_output(cmd))
    assert actual==json.loads((earlier/"results.json").read_text())
    run(sys.executable,BASE/"audit.py")
    assert json.loads(subprocess.check_output([sys.executable,BASE/"sample.py"]))==json.loads((BASE/"sample.json").read_text())
    for name in ("study","verify","figures","averaging/compare","averaging/verify"):
        run("node",BASE/(name+".mjs"))
    for name in ("analysis.py","uncertainty.py","figures.py","test.py"):
        run(sys.executable, "-B", HERE/name)
    run("node",HERE/"test-field.mjs")
    print("Offline calibration replay complete.")
