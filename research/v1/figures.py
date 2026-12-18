import sys
from common import *


def plot(data,ref):
    panels=[k for k in data if "family" not in k]
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="920" height="760" viewBox="0 0 920 760" font-family="Helvetica,Arial,sans-serif" fill="#192d3d">',
         '<title>Directional or averaged calibration, '+str(ref)+' m references</title>',
         '<rect width="100%" height="100%" fill="white"/>']
    def text(x,y,value,size=14,anchor="start",weight=400):
        svg.append(f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-weight="{weight}" font-size="{size}">{value}</text>')
    text(32,40,f"Calibration at {ref} m · direct horizontal illuminance",24,weight=600)
    text(32,69,"Mean absolute error as a percentage of mean target lux. Each optical group has equal weight.",16)
    text(32,102,"●  Matched path                     □  Arithmetic mean (dashed)",16)
    ymax=max(v for k in panels for _,a,b in data[k][str(ref)] for v in [a,b])
    top=int(ymax//20+1)*20
    for i,name in enumerate(panels):
        left=76+450*(i%2)
        base=372+290*(i//2)
        text(left,base-222,name,17,weight=600)
        for t in range(0,top+1,20):
            y=base-190*t/top
            svg.append(f'<path d="M{left} {y}h334" stroke="#d4dfe8"/>')
            text(left-10,y+5,f"{t}% ",13,"end")
        for j,color in [(2,"#69727b"),(1,"#006999")]:
            points=[]
            for h,a,b in data[name][str(ref)]:
                x=left+(h-4)*41.75
                y=base-190*(a if j==1 else b)/top
                points.append(f"{x},{y:.2f}")
                if j==1:
                    text(x,base+22,h,14,"middle")
                    svg.append(f'<circle cx="{x}" cy="{y:.2f}" r="4.3" fill="{color}"/>')
                else:
                    svg.append(f'<rect x="{x-4}" y="{y-4:.2f}" width="8" height="8" stroke="{color}" stroke-width="2" fill="white"/>')
            dash='stroke-dasharray="6 5"' if j==2 else ''
            svg.append(f'<polyline points="{" ".join(points)}" fill="none" stroke="{color}" stroke-width="2" {dash}/>')
    text(460,714,"Lamp-to-meter vertical gap (m)",17,"middle")
    text(460,744,"Simulated targets at 8 and 12 m · 144 dependent origins per file · Separate Thorn family test in the CSV",13,"middle")
    return "\n".join(svg+['</svg>'])+'\n'


def run(write):
    rows=list(csv.DictReader((HERE/'manufacturers.csv').open()))
    data={}
    for s in rows:
        if s['method']!='same':
            continue
        label=f"{s['manufacturer']} · {s['split']} ({s['groups']} groups)"
        v=float(s["nmae"])
        data.setdefault(label,{}).setdefault(s['reference'],[]).append(
            [int(s["gap"]),round(v,2),round(v+float(s["gainPoints"]),2)])
    emit('figure.json',json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',write)
    for r in [5,9]:
        emit(f"comparison-{r}.svg",plot(data,r),write)

if __name__=="__main__":
    run("--write" in sys.argv)
