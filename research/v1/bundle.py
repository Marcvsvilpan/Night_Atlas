from common import *
import zipfile

root=HERE.parents[1]
files="""analysis.py common.py probe.py uncertainty.py figures.py sources.py test.py reproduce.py
field.mjs test-field.mjs session.json validation.csv inventory.json derived.npz
relationships.csv scores.csv optics.csv manufacturers.csv uncertainty.csv
figure.json comparison-5.svg comparison-9.svg requirements.txt
AUDIT.md DESIGN.md METHODOLOGY.md LIMITATIONS.md FIELD.md README.md bundle.py""".split()
entries={HERE/k for k in files}
def sums(paths,base):
    return ''.join(sha(p.read_bytes())+'  '+p.relative_to(base).as_posix()+'\n' for p in sorted(paths))
(HERE/'SHA256SUMS').write_text(sums(entries,HERE))
entries.add(HERE/'SHA256SUMS')
entries.update(root/k for k in ["docs/AUTHOR_RESEARCH_GUIDE.md","LICENSE","THIRD_PARTY_NOTICES.md"])
earlier=BASE.parent/"2026-12-15-directional-calibration"
entries.update(earlier/k for k in 'README.md paper.md profile.json results.json observations.json reproduce.mjs direction-switch.png orientation-sweep.png'.split())
with zipfile.ZipFile(root/'output/Night-Atlas-Calibration-Study.zip') as archive:
    for name in archive.namelist():
        rel=Path(name).relative_to('Night-Atlas-Calibration')
        if str(rel) in ('LICENSE','SHA256SUMS'):
            continue
        path=BASE/rel
        assert path.read_bytes()==archive.read(name)
        entries.add(path)
out=root/'output/Night-Atlas-Research-v1.zip'
with zipfile.ZipFile(out,'w') as archive:
    def add(name,data):
        info=zipfile.ZipInfo('Night-Atlas-v1/'+name,(2026,12,18,0,0,0))
        info.external_attr=0o100644<<16
        info.create_system=3
        archive.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    for p in sorted(entries):
        add(p.relative_to(root).as_posix(),p.read_bytes())
    add('SHA256SUMS',sums(entries,root))
    add('README.md','Read research/v1/README.md. Run python3 research/v1/reproduce.py from this directory.\n')
print(out,sha(out.read_bytes()))
