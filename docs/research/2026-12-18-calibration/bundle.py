import hashlib, zipfile
from pathlib import Path
src = Path(__file__).resolve().parent
dest = src.parents[2]/'output'/'Night-Atlas-Calibration-Study.zip'
files = """README.md LITERATURE.md paper.pdf paper.tex budget.tex blocks.tex
catalog.csv sample.json profiles.json results.json errors.csv direction.csv orientations.csv
study.mjs verify.mjs figures.mjs radius.mjs model.mjs plan.mjs extract.mjs
audit.py fetch.py sample.py orchestra/README.md orchestra/bridge.py orchestra/log.mjs
orchestra/experimental_log.md orchestra/outline.json orchestra/template.tex
orchestra/idea.md orchestra/guidelines.md
averaging/README.md averaging/rings.py averaging/rings.json averaging/run.json
averaging/compare.mjs averaging/verify.mjs averaging/products.csv averaging/blocks.csv
averaging/manufacturers.csv averaging/counterexamples.csv averaging/field/README.md
averaging/field/pilot.mjs averaging/field/session.json averaging/field/readings.csv""".split()
entries = {name:(src/name).read_bytes() for name in sorted(files)}
entries['LICENSE'] = (src.parents[2]/'LICENSE').read_bytes()
entries['SHA256SUMS'] = ''.join(hashlib.sha256(data).hexdigest()+'  '+name+'\n'
    for name,data in entries.items()).encode()
dest.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(dest,'w') as archive:
    for name,data in entries.items():
        meta=zipfile.ZipInfo('Night-Atlas-Calibration/'+name,(2026,12,18,0,0,0))
        meta.external_attr=0o100644<<16
        meta.create_system=3
        archive.writestr(meta,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
print(dest, dest.stat().st_size)
