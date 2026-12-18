from collections import defaultdict
from pathlib import Path
import csv, json, re, sys

base = Path(__file__).parent
if len(sys.argv)>1:
    catalog = {}
    for page in sorted(Path(sys.argv[1]).glob('*.html')):
        html = page.read_text().replace(r'\x22','"').replace(r'\u002D','-').replace(r'\/','/')
        for name,p in re.findall(r'"([^"]+)","order_code":"(\d{12})"',html):
            m = re.search(r'\bD[A-Z](?:\d\d)?\b',name)
            catalog[page.stem,p] = m[0] if m else 'unknown'
    rows = [(family,p,label) for (family,p),label in sorted(catalog.items())]
else:
    with (base/'catalog.csv').open() as source:
        reader = csv.reader(source)
        next(reader)
        rows = list(reader)
groups = defaultdict(set)
for family,p,code in rows:
    groups[family,code].add(p)
sample = []
for (family,code),ids in sorted(groups.items()):
    selected = {min(ids),sorted(ids)[len(ids)//2],max(ids)}
    if '910925866496' in ids:
        selected.add('910925866496')
    sample.extend([family,p] for p in sorted(selected))
print(json.dumps(sample,indent=2))
