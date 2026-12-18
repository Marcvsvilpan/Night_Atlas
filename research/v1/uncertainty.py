import sys
from common import *
from sources import STRESS

BOUNDS = dict(reading=.1, position=.1, height=.15, sensor=2, tilt=2,
              yaw=5, background=.1, photometry=.05, gain=.03, drift=.03)
CASES = [(0,5,0),(0,5,45),(0,5,275),(0,9,0),(1,5,0),(1,9,45),(2,5,30)]
PRECISION = [0,.02,.05,.1,.2,.5,1,2]
N = 32768


def intensity(table, theta, phi):
    v=np.degrees(theta)*2
    a=np.degrees(phi)%360/2.5
    i,j=np.floor(v).astype(int),np.floor(a).astype(int)
    assert i.min()>=0 and i.max()<180
    f,g=v-i,a-j
    k=(j+1)%144
    j%=144
    return 100*((1-f)*((1-g)*table[i,j]+g*table[i,k])+f*((1-g)*table[i+1,j]+g*table[i+1,k]))


def sample(table,r,origin,u,b):
    d=np.array([r,r,8,8,12,12])
    phi=np.radians(origin+np.arange(6)%2*90)
    x=d*np.cos(phi)+u[:,0]*b['position']
    y=d*np.sin(phi)+u[:,1]*b['position']
    h=8+u[:,2,:1]*b['height']
    R=np.sqrt(x*x+y*y+h*h)
    yaw=np.radians(b['yaw']*u[:,3,:1])
    tilt=np.radians(b['tilt']*u[:,4,:1])
    X=x*np.cos(yaw)+y*np.sin(yaw)
    Y=y*np.cos(yaw)-x*np.sin(yaw)
    polar=np.arccos(np.clip((h*np.cos(tilt)-X*np.sin(tilt))/R,-1,1))
    az=np.arctan2(Y,X*np.cos(tilt)+h*np.sin(tilt))
    cd=intensity(table,polar,az)*(1+b['photometry']*u[:,5,:1])
    sensor=np.radians(b['sensor']*u[:,6])
    heading=np.pi*u[:,7]
    cosine=(h*np.cos(sensor)-(x*np.cos(heading)+y*np.sin(heading))*np.sin(sensor))/R
    output=1+b['drift']*u[:,8,:1]*np.linspace(-1,1,6)
    direct=cd*np.maximum(0,cosine)*output/R**2
    residual=b['background']*(u[:,9,:1]+u[:,10])/2
    observed=(direct+residual)*(1+b['gain']*u[:,11,:1])+b['reading']*u[:,12]
    scale=(np.hypot(8,r)/np.hypot(8,d[2:]))**3
    target=observed[:,2:]
    same=np.tile(observed[:,:2],2)*scale
    avg=observed[:,:2].mean(axis=1,keepdims=True)*scale
    return np.abs(avg-target).mean(axis=1)-np.abs(same-target).mean(axis=1)


def report(delta):
    win=delta>1e-10
    loss=delta< -1e-10
    half=len(delta)//2
    se=delta.std(ddof=1)/np.sqrt(len(delta))
    drift=abs(delta[:half].mean()-delta[half:].mean())
    winDiff=abs(win[:half].mean()-win[half:].mean())
    return dict(n=len(delta),gain=delta.mean(),sd=delta.std(ddof=1),mcSE=se,
                p025=np.quantile(delta,.025),p975=np.quantile(delta,.975),
                win=win.mean(),loss=loss.mean(),tie=1-win.mean()-loss.mean(),
                halfMeanDiff=drift,halfWinDiff=winDiff,
                converged=bool(drift<=max(.001,8*se) and winDiff<.025))


def run(write):
    profiles,grids,tables=load()
    result=[]
    zero=dict.fromkeys(BOUNDS,0)
    for k,r,az in CASES:
        u=np.random.Generator(np.random.PCG64(SEED)).uniform(-1,1,(N,13,6))
        table=tables[k]
        i=next(i for i,p in enumerate(profiles) if p['id']==STRESS[k])
        for j,radius in enumerate(RADII):
            ang=np.arctan2(radius,8)
            ring=intensity(table,np.full(144,ang),np.radians(np.arange(144)*2.5))*8/np.hypot(radius,8)**3
            np.testing.assert_allclose(ring,grids[i,2,j],rtol=0,atol=2e-9)
        scenarios={'clean':zero,'all':BOUNDS}
        scenarios.update({key:zero|{key:val} for key,val in BOUNDS.items()})
        scenarios.update({f'precision-{p}':BOUNDS|dict(reading=p) for p in PRECISION})
        scenarios.update({f'meter-{p}':zero|dict(reading=p) for p in PRECISION})
        for name,b in scenarios.items():
            summary=report(sample(table,r,az,u,b))
            result.append(dict(id=STRESS[k],gap=8,reference=r,origin=az,scenario=name,**summary))
            if name=='all':
                print(STRESS[k],r,az,"gain, win, loss",*[round(summary[v],4) for v in ['gain','win','loss']])
    assert all(r["converged"] for r in result),[r for r in result if not r["converged"]]
    emit("uncertainty.csv",csv_text(result),write)

if __name__=="__main__":
    run("--write" in sys.argv)
