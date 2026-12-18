from analysis import groups, predict, rows
from common import *
from uncertainty import sample, BOUNDS
from sources import STRESS

profiles,lux,tables=load()
edges=groups(profiles,lux)
assert len(set(p['block'] for p in profiles))==58
assert sum(e['numeric'] for e in edges)==66
assert all(p['split']=='final' for p in profiles if p['manufacturer']=='iGuzzini')
for p in profiles:
    assert p["url"].startswith("https://") and len(p["sha256"])==64 and p["redistribution"]
    assert len({q["split"] for q in profiles if p["block"]==q["block"]})==1
for i in [0,51,116,132]:
    for j,h in enumerate(HEIGHTS):
        for r in (5,9):
            y,err=predict(lux[i,j],h,r)
            s=np.repeat((np.hypot(h,r)/np.hypot(h,[8,12]))**3,2)
            candidates=y/s
            cost=np.mean(abs(candidates[:,:,None]*s-y[:,None,:]),axis=2)
            np.testing.assert_allclose(np.abs(err[5]).mean(axis=1),cost.min(axis=1),atol=1e-10)
            assert np.allclose(err[0].mean(),err[3].mean())
            assert np.allclose(err[3],(err[0]+err[1])/2)
            assert (np.abs(err[3])<=.5*(np.abs(err[0])+np.abs(err[1]))+1e-12).all()
for k,ident in enumerate(STRESS):
    i=next(i for i,p in enumerate(profiles) if p['id']==ident)
    for r in (5,9):
        y,err=predict(lux[i,2],8,r)
        expected=(abs(err[3])-abs(err[0])).mean(axis=1)
        for j in (0,18,36,110):
            trial=sample(tables[k],r,j*2.5,np.zeros((1,13,6)),BOUNDS)
            assert abs(trial[0]-expected[j])<1e-8
        if ident=='910925866223':
            assert np.max(abs(expected))<1e-9
assert any(float(t['gainPoints']) < -4 for t in csv.DictReader((HERE/'scores.csv').open())
           if t['method']=='same' and t['manufacturer']=='Thorn')
print("Verified splits, grouping, paired geometry, fitted optimum, stress controls and counterexamples.")
