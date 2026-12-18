import re
import sys
from collections import defaultdict
from common import *

METHODS = ["same", "perpendicular", "random", "mean", "half", "oracleMAE"]
TOL = 1e-10


def groups(profiles, lux):
    from itertools import combinations
    x = lux[:, :, [0,2,3], :].reshape(len(profiles), -1, 144)
    x = x / x.mean(axis=(1,2),keepdims=True)
    spec = np.fft.rfft(x, axis=-1)
    norm = (x*x).mean(axis=(1,2))
    labels=list(range(len(x)))
    near=[]
    def code(p):
        if p["manufacturer"]=="iGuzzini":
            opt=re.search(r" (ST1\.5|ST1|STZl|STZR|A60|STW) optic",p["metadata"]["name"])
            if opt:
                return opt[1]
        return p["optic"]
    for i,j in combinations(range(len(x)),2):
        a,b=profiles[i],profiles[j]
        dot = max(np.fft.irfft((spec[i]*other).sum(axis=0)).max()
                  for other in (spec[j].conj(),spec[j]))/x[0].size
        rms=np.sqrt(max(0,norm[i]+norm[j]-2*dot))
        test=a["metadata"]["test"]
        same = a["manufacturer"]==b["manufacturer"] and (
            code(a)==code(b) or (test and test==b["metadata"]["test"]))
        if same or rms <= .02:
            near.append(dict(first=a["id"],second=b["id"],rms=rms,
                             numeric=rms<=.02,exactShape=rms<1e-6,metadata=bool(same)))
            lo,hi=sorted([labels[i],labels[j]])
            labels=[lo if k==hi else k for k in labels]
    final={labels[i] for i,p in enumerate(profiles) if p["manufacturer"]=="iGuzzini"}
    family={labels[i] for i,p in enumerate(profiles) if p["family"]=="PlurioD"}
    for p,label in zip(profiles,labels):
        p["block"]=f"B{label+1:03}"
        p["split"]="final" if label in final else "family" if label in family else "development"
    assert not final.intersection(family)
    return near


def predict(grid,h,r):
    pair=lambda row: np.stack([row,np.roll(row,-36)],axis=1)
    ref=pair(grid[RADII.index(r)])
    y=np.hstack([pair(ring) for ring in grid[2:]])
    scale=np.repeat((np.hypot(h,r)/np.hypot(h,[8,12]))**3,2)
    same=np.tile(ref,(1,2))*scale
    cross=same[:,[1,0,3,2]]
    avg=(same+cross)/2
    order=np.argsort(y/scale,axis=1)
    idx=(np.cumsum(scale[order],axis=1)>=sum(scale)/2).argmax(axis=1)
    fit=(y/scale)[np.arange(144),order[np.arange(144),idx]]
    oracle=fit[:,None]*scale
    return y,[same-y,cross-y,None,avg-y,(same+avg)/2-y,oracle-y]


def rows(p,grid,h,r):
    y,errs=predict(grid,h,r)
    base=np.abs(errs[3]).mean(axis=1)
    level=y.mean()
    for name,e in zip(METHODS,errs):
        if name=="random":
            e=np.hstack((errs[0],errs[1]))
        absolute=np.abs(e)
        pair=absolute.mean(axis=1)
        if name=="oracleMAE":
            assert (pair<=base+TOL).all()
        delta=base-pair
        mae=pair.mean()
        worst=int(np.argmax(pair))
        loss=int(np.argmin(delta))
        byRing=[absolute[:,k::4].mean()+absolute[:,k+1::4].mean() for k in (0,2)]
        yield dict(manufacturer=p["manufacturer"],split=p["split"],block=p["block"],
            id=p["id"],optic=p["optic"],gap=h,reference=r,method=name,level=level,
            mae=mae,rmse=np.sqrt(np.mean(e**2)),bias=e.mean(),nmae=100*mae/level,
            nrmse=100*np.sqrt(np.mean(e**2))/level,nbias=100*e.mean()/level,
            equalRingPct=25*sum(byRing[i]/y[:,i*2:i*2+2].mean() for i in [0,1]),
            gainLx=delta.mean(),gainPoints=100*delta.mean()/level,
            reductionPct=100*delta.mean()/base.mean() if base.mean()>TOL else None,
            wins=int(sum(delta>TOL)),ties=int(sum(abs(delta)<=TOL)),losses=int(sum(delta< -TOL)),
            worstPairLx=pair[worst],worstOrigin=2.5*worst,maxAbsLx=absolute.max(),
            minGainLx=delta[loss],minGainOrigin=2.5*loss)


def summarize(data,keys):
    grouped=defaultdict(list)
    for row in data:
        grouped[tuple(row[k] for k in keys)].append(row)
    for key,rs in grouped.items():
        counts=defaultdict(int)
        for t in rs:
            counts[t["block"]]+=1
        w=np.array([1/counts[t["block"]]/len(counts) for t in rs])
        arr=lambda k: np.array([t[k] for t in rs])
        avg=lambda k: w@arr(k)
        stats={k:avg(k) for k in ["mae","bias","nmae","nbias","equalRingPct","gainLx","gainPoints"]}
        baseline=stats["nmae"]+stats["gainPoints"]
        yield dict(zip(keys,key)) | dict(files=len(rs),groups=len(counts),**stats,
             rmse=np.sqrt(w@(arr("rmse")**2)),nrmse=np.sqrt(w@(arr("nrmse")**2)),
             reductionPct=100*stats["gainPoints"]/baseline if baseline>TOL else None,
             winsPct=100*avg("wins")/144,tiesPct=100*avg("ties")/144,lossesPct=100*avg("losses")/144,
             maxAbsLx=max(arr("maxAbsLx")),worstPairLx=max(arr("worstPairLx")),
             minGainLx=min(arr("minGainLx")),fileWeightedPct=arr("nmae").mean(),
             pooledLuxPct=100*avg("mae")/avg("level"))


def run(write):
    profiles,lux,_=load()
    near=groups(profiles,lux)
    emit("relationships.csv",csv_text(near),write)
    assert len(profiles)==133 and lux.shape==(133,5,4,144) and lux.min()>0
    original=json.loads((BASE/"averaging/rings.json").read_text())
    for i,row in enumerate(original):
        assert profiles[i]["sha256"]==row["sha256"]
        np.testing.assert_allclose(lux[i],[[row["lux"][str(h)][str(r)] for r in RADII]
                                         for h in HEIGHTS],atol=1e-9,rtol=0)
    data=[s for p,grid in zip(profiles,lux) for i,h in enumerate(HEIGHTS)
          for r in [5,9] for s in rows(p,grid[i],h,r)]
    keys=["manufacturer","split","gap","reference","method"]
    table=list(summarize(data,keys))
    emit("scores.csv",csv_text(data),write)
    emit("optics.csv",csv_text(list(summarize(data,keys+["block"]))),write)
    emit("manufacturers.csv",csv_text(table),write)
    print("Profiles",len(profiles),"groups",len(set(p["block"] for p in profiles)),
          "numeric matches",sum(t["numeric"] for t in near))
    for row in table:
        if row["method"]=="same" and row["gap"]==8 and row["reference"]==5:
            print(*(row[k] for k in keys[:2]),row["groups"],"matched/mean",
                  round(row["nmae"],3),round(row["nmae"]+row["gainPoints"],3))

if __name__=="__main__":
    run("--write" in sys.argv)
