"""Reconstruct the archived sample. No generic support for other LDT/IES variants."""
import argparse
import re
import subprocess
import zipfile
from functools import lru_cache
from common import BASE, HERE, RADII, HEIGHTS, sha, json, np, Path, csv

STRESS = ["910925866496", "910925866223", "910925863556"]


def ies(raw):
    text = raw.decode("cp1252", errors="replace")
    meta = dict(re.findall(r"^\[([^]]+)\][ \t]*(.*)$", text, re.M))
    vals = np.array(text.split("TILT=NONE")[1].split(), dtype=float)
    n, m, typ = map(int, vals[3:6])
    assert typ == 1 and vals[2] > 0 and vals.size == 13+n+m+n*m
    v, a = vals[13:13+n], vals[13+n:13+n+m]
    C = vals[13+n+m:].reshape(m, n)*vals[2]
    assert a[0] == 0 and a[-1] in (0, 90, 180, 360)
    if a[-1] == 90:
        a, C = np.r_[a, 180-a[-2::-1]], np.vstack((C, C[-2::-1]))
    if a[-1] == 180:
        a, C = np.r_[a, 360-a[-2::-1]], np.vstack((C, C[-2::-1]))
    if m == 1:
        a, C = np.array([0,360]), np.vstack((C,C))
    assert np.allclose(C[0],C[-1],atol=1e-6)
    return v, a, C, dict(format="IES Type C", name=meta["LUMINAIRE"].strip(),
                         test=meta.get("TEST","").strip(), watts=vals[12], planes=m,
                         verticalCount=n, multiplier=vals[2], lampLumens=vals[1])


def ldt(raw):
    lines = raw.decode("cp1252", errors="replace").splitlines()
    sym, m, n = [int(lines[i]) for i in [2,3,5]]
    assert "THORN" in lines[0].upper() and int(lines[25]) == 1 and float(lines[24]) == 0
    values = np.array(lines[42:], dtype=float)
    a, v = values[:m], values[m:m+n]
    assert np.allclose(a, np.arange(m)*360/m)
    lumens = float(lines[28])
    factor = float(lines[23])*lumens/1000
    table = values[m+n:].reshape(-1,n)*factor
    j = np.arange(m+1) % m
    if sym == 3:
        j = (j+m//4)%m
    if sym in [2,3,4]:
        j = np.minimum(j,m-j)
    if sym == 4:
        j = np.minimum(j,m//2-j)
    if sym == 1:
        j[:] = 0
    assert sym in range(5) and j.max()+1 == len(table)
    return v, np.r_[a,360], table[j], dict(format="LDT",name=lines[8].strip(),
        test=lines[7],watts=float(lines[31]),planes=m,verticalCount=n,symmetry=sym,
        multiplier=factor,lampLumens=lumens,outputRatioPct=float(lines[22]))


def derive(raw, item):
    v, a, C, info = (ldt if item["member"].lower().endswith(".ldt") else ies)(raw)
    assert np.all(np.diff(v)>0) and np.all(np.diff(a)>0) and 0<=v[0]<=1.25 and v[-1]>=90
    assert np.isfinite(C).all() and C.min()>=0 and C.max()>0
    f = np.sum((C[1:]+C[:-1])*np.diff(np.radians(a))[:,None]/2,axis=0)
    t = np.radians(v)
    flux = np.sum(f[:-1]*np.cos(t[:-1])-f[1:]*np.cos(t[1:])+np.diff(f)*np.diff(np.sin(t))/np.diff(t))
    info["integratedLm"] = round(float(flux),3)
    info["verticalSpanDeg"] = [float(v[0]), float(v[-1])]
    if "outputRatioPct" in info:
        expected = info["lampLumens"]*info["outputRatioPct"]/100
        assert abs(flux/expected-1)<.05, (item["id"],flux,expected)
    az = np.arange(144)*2.5
    def at(theta):
        vertical = np.array([np.interp(theta,v,row) for row in C])
        return np.array([np.interp(az,a,row) for row in vertical.T])
    h = np.array(HEIGHTS)[:,None]
    r = np.array(RADII)[None,:]
    lights = at(np.degrees(np.arctan2(r,h)).ravel()).reshape(5,4,144)
    lux = lights * (h/np.hypot(h,r)**3)[:,:,None]
    stress = at(np.arange(181)/2)/100 if item["id"] in STRESS else None
    return info, lux.round(10), stress


def selected(cache):
    def item(maker, family, code, ident, url, member="", local=None):
        return dict(manufacturer=maker,family=family,optic=code,id=ident,url=url,member=member,
                    cache=local or url.split("/")[-1],acquired="2026-12-18",
                    redistribution="Unconfirmed. Original file excluded.")
    labels = {p["id"]:p["block"] for p in csv.DictReader((BASE/"direction.csv").open())}
    for p in json.loads((BASE/"profiles.json").read_text())["profiles"]:
        key=p["id"]
        url="https://api.microservices.signify.com/api/configurator/v2/getPhotometricAssets/ies?id="+key+"&locale=en_AA"
        yield item("Signify","+".join(p["families"]),labels[key],key,url,local=key+".ies") | {"sha256":p["sha256"]}
    for name in ["Isaro","Urba","Avenue","PlurioD"]:
        key="TL_"+name+".zip"
        url="https://www.thornlighting.com/PDB/resources/LiTech/LDTzip/"+key
        with zipfile.ZipFile(cache/key) as z:
            seen=set()
            for s in sorted(z.namelist()):
                if not s.lower().endswith(".ldt"):
                    continue
                code=Path(s).stem.split("_")[4] if name=="Avenue" else s.split("/")[-2]
                if code in seen:
                    continue
                seen.add(code)
                yield item("Thorn",name,code,Path(s).stem,url,s)
    for f in sorted((cache/"bega").glob("*.zip")):
        url="https://bega-cencloud.s3.us-east-2.amazonaws.com/userfiles/files/"+f.stem+"_BEGA_IES.zip"
        with zipfile.ZipFile(f) as z:
            member=sorted(n for n in z.namelist() if n.lower().endswith(".ies") and not n.startswith("__"))[0]
        yield item("BEGA","Pole top",f.stem,f.stem,url,member,"bega/"+f.name)
    for url in (cache/"igurls").read_text().splitlines():
        filename=url.split("/")[-1]
        code=filename.split("_")[0]
        if code in ("ui48","980d") or filename=="bs81_l048.ies":
            continue
        yield item("iGuzzini","Pole optics",code,Path(filename).stem,url,local="ig/"+filename)


@lru_cache(None)
def archive(path):
    return zipfile.ZipFile(path)


def source(item, cache, fetch):
    path=cache/item["cache"]
    if fetch and not path.exists():
        path.parent.mkdir(parents=True,exist_ok=True)
        target=path.with_suffix(".part")
        subprocess.run(["curl","-fsSL","--proto","=https","--proto-redir","=https",
                        "--max-time","180","--max-filesize","80000000",item["url"],"-o",str(target)],check=True)
        if item["manufacturer"]=="Signify":
            with zipfile.ZipFile(target) as z:
                name,=[k for k in z.namelist() if k.lower().endswith(".ies")]
                path.write_bytes(z.read(name))
        else:
            target.replace(path)
    if item["member"]:
        z=archive(path)
        assert z.getinfo(item["member"]).file_size < 2000000
        return z.read(item["member"])
    return path.read_bytes()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--fetch",action="store_true")
    parser.add_argument("--initialize",action="store_true")
    args=parser.parse_args()
    saved=HERE/"inventory.json"
    if args.initialize:
        assert not saved.exists() and not args.fetch
        items=list(selected(args.cache))
    else:
        items=json.loads(saved.read_text())
    lux, stress, changed=[],{},[]
    assert len({p["id"] for p in items})==len(items)
    for p in items:
        raw=source(p,args.cache,args.fetch)
        info,grid,fine=derive(raw,p)
        if args.initialize:
            assert p.get("sha256",sha(raw)) == sha(raw)
            p.update(sha256=sha(raw),metadata=info)
        else:
            if p["sha256"] != sha(raw):
                changed.append(p["id"])
            assert p["metadata"]==info
        lux.append(grid)
        if fine is not None:
            stress[p["id"]]=fine
    data=dict(lux=np.array(lux),stress=np.array([stress[k] for k in STRESS]).round(10))
    if args.initialize:
        saved.write_text(json.dumps(items,ensure_ascii=False,indent=2)+"\n")
        np.savez_compressed(HERE/"derived.npz",**data)
    else:
        with np.load(HERE/"derived.npz",allow_pickle=False) as baseline:
            for k,v in data.items():
                np.testing.assert_allclose(v,baseline[k],rtol=0,atol=1e-9)
    print(len(items),"profiles, numeric checks passed. Changed byte hashes:",changed)
    if changed:
        raise SystemExit("Source bytes changed. Keep the original inventory.")

if __name__=="__main__":
    main()
