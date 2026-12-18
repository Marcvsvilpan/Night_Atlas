"""Inspect a stored pair with no optimization of the orientation."""
from analysis import groups, predict, METHODS
from common import *
import argparse

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("id",help="Product identifier from scores.csv")
parser.add_argument("gap",type=int,choices=HEIGHTS)
parser.add_argument("reference",type=int,choices=(5,9))
parser.add_argument("angle",type=float,help="First bearing in degrees, 0 to 357.5, multiples of 2.5")
args=parser.parse_args()
p,L,_=load()
groups(p,L)
if args.id not in [r['id'] for r in p]:
    parser.error("Use an identifier from scores.csv")
if not 0<=args.angle<360 or args.angle%2.5:
    parser.error("Choose a sampled bearing")
i=next(i for i,row in enumerate(p) if row['id']==args.id)
grid=L[i,HEIGHTS.index(args.gap)]
a=int(args.angle/2.5)
b=(a+36)%144
y,errors=predict(grid,args.gap,args.reference)
print(p[i]['manufacturer'],p[i]['id'],p[i]['split'],p[i]['block'])
print("Bearings (degrees)",a*2.5,b*2.5,"reference lux",grid[RADII.index(args.reference),[a,b]])
print("Targets A8 B8 A12 B12 in lux",y[a])
for key,e in zip(METHODS,errors):
    if e is None:
        print("Random expected MAE",np.abs([errors[0][a],errors[1][a]]).mean())
    else:
        print(key,"predictions",y[a]+e[a],"MAE",np.abs(e[a]).mean())
