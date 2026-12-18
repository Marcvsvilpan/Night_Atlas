import sys
from pathlib import Path
import json
from hashlib import sha256
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'v1'))
from sources import source, ies, ldt
from analysis import groups, load

profiles, grid, _ = load()
groups(profiles, grid)
makers = np.array([p['manufacturer'] for p in profiles])
blocks = np.array([p['block'] for p in profiles])
assert len(profiles) == 133 and len(set(blocks)) == 58
assert all(len(set(makers[blocks == b])) == 1 for b in set(blocks))
weights = np.array([1 / len(set(blocks[makers == m])) / sum(blocks == b)
                    for m, b in zip(makers, blocks)])
radii = [5, 8, 12, 20]
gap = 7
angles = np.degrees(np.arctan2(radii, gap))
knots = np.unique(np.r_[np.arange(2, 85.5, .5), angles])
bearings = np.arange(144)*2.5


def intensity(item):
    raw = source(item, Path(sys.argv[1]), False)
    if sha256(raw).hexdigest() != item['sha256']:
        raise ValueError('Source mismatch for '+item['id'])
    decode = ldt if item['member'].lower().endswith('.ldt') else ies
    v, a, cd, _ = decode(raw)
    assert v.min() <= knots[0] and v.max() >= knots[-1]
    planes = np.array([np.interp(knots, v, row) for row in cd])
    return np.array([np.interp(bearings, a, row) for row in planes.T])


def distribution(data, mask):
    w = np.repeat(weights[mask], len(bearings))
    def quantiles(table):
        y = table.ravel()
        order = np.argsort(y)
        cdf = w[order].cumsum()
        return y[order[np.searchsorted(cdf, cdf[-1]*np.array([.1, .5, .9]))]]
    return np.array([quantiles(row) for row in data[mask].transpose(1, 0, 2)])


data = np.array([intensity(p) for p in profiles])
assert np.isfinite(data).all() and data.min() >= 0
catalogue = distribution(data, np.ones(len(profiles), bool))
summary = dict(files=len(profiles), blocks=len(set(blocks)),
               columns=['degreesFromDown', 'p10Cd', 'medianCd', 'p90Cd'],
               table=np.column_stack([knots, catalogue]).round(10).tolist(),
               gapM=gap, radiiM=radii, byExcludedManufacturer={})
targets = data[:, np.searchsorted(knots, angles)]
scale = gap / np.hypot(gap, radii)**3
for maker in sorted(set(makers)):
    test = makers == maker
    train = distribution(targets, ~test)
    w = weights[test]
    assert np.isclose(w.sum(), 1)
    actual = targets[test]*scale[:, None]
    def average(values):
        return np.average(values.mean(axis=2), axis=0, weights=w).round(10).tolist()
    def mae(pred):
        return average(abs(actual - pred[:, None]))
    low, pred, high = train.T * scale
    default = 13416 * 2.7 / (2*np.pi) * np.cos(np.radians(angles))**1.7 * scale
    summary['byExcludedManufacturer'][maker] = dict(
        profiles=int(test.sum()), groups=len(set(blocks[test])),
        meanLx=average(actual), trainingMedianLx=pred.round(10).tolist(),
        defaultMaeLx=mae(default), catalogueMaeLx=mae(pred),
        fractionInRange=average((actual >= low[:, None]) & (actual <= high[:, None])))
text = json.dumps(summary, indent=2)+'\n'
file = HERE/'catalogue.json'
if '--write' in sys.argv:
    file.write_text(text)
elif file.read_text() != text:
    raise ValueError('Derived catalogue differs')
print('Checked all source hashes, groups and manufacturer splits.')
module = 'export const intensity = [\n'
module += ''.join('  '+json.dumps(row)+',\n' for row in summary['table'])+'];\n'
path = HERE/'intensity.js'
if '--write' in sys.argv:
    path.write_text(module)
elif path.read_text() != module:
    raise ValueError('Browser table differs')
