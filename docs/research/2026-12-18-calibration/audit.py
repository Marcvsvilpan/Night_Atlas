from pathlib import Path
from statistics import mean
from math import hypot, degrees, atan2, isclose
from bisect import bisect_right
from hashlib import sha256
import csv, json, sys

base = Path(__file__).resolve().parent
profiles = json.loads((base/'profiles.json').read_text())['profiles']
with (base/'direction.csv').open() as f:
    labels = {row['id']:row['block'] for row in csv.DictReader(f)}

def rings(p):
    stored = {r:p['references'][str(r)] for r in (5,9)}
    stored.update({8:p['h7'][1],12:p['h7'][2]})
    if len(sys.argv)==1:
        return stored
    raw = (Path(sys.argv[1])/(p['id']+'.ies')).read_bytes()
    if sha256(raw).hexdigest()!=p['sha256']:
        print('Changed source bytes, checking calculated values', p['id'])
    vals = list(map(float,raw.decode('latin1').split('TILT=NONE')[1].split()))
    nv,nh,kind = map(int,vals[3:6])
    assert kind==1 and nh in (73,145) and len(vals)==13+nv+nh+nv*nh
    theta=vals[13:13+nv]
    angles=vals[13+nv:13+nv+nh]
    assert angles==[i*2.5 for i in range(nh)]
    result={}
    for r in stored:
        t=degrees(atan2(r,7))
        i=bisect_right(theta,t)-1
        w=(t-theta[i])/(theta[i+1]-theta[i])
        result[r]=[]
        for j in range(0,144,2):
            col=j if j<nh else 144-j
            k=13+nv+nh+col*nv+i
            cd=vals[2]*((1-w)*vals[k]+w*vals[k+1])
            e=cd*7/hypot(r,7)**3
            assert abs(e-stored[r][j//2])<5.1e-9, (p['id'],r,j)
            result[r].append(e)
    return result

def four(data,r):
    errors=[]
    for offset in range(18):
        for j in range(72):
            t=(j-offset)%18
            a,b=data[r][(j-t)%72],data[r][(j-t+18)%72]
            ref=(a*(18-t)+b*t)/18
            for target in [8,12]:
                errors.append(abs(ref*(hypot(7,r)/hypot(7,target))**3-data[target][j]))
    return 100*mean(errors)/mean(data[8]+data[12])

scores={p['id']:rings(p) for p in profiles}
for r,expected in [(5,45.5319711),(9,32.8554070)]:
    by_block={}
    for product,d in scores.items():
        by_block.setdefault(labels[product],[]).append(four(d,r))
    error=mean(map(mean,by_block.values()))
    print(f'{len(scores)} files, {len(by_block)} blocks, {r} m reference, {error:.6f}%')
    assert isclose(error,expected,abs_tol=1e-6)
