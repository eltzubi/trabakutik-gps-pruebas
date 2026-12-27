"""Ramales de los mapas oficiales que salen de las rutas publicadas y no estan en OSM. Temporal."""
import json,math,urllib.request,urllib.parse,collections,sys,os,glob,zipfile,subprocess
import osmium,numpy as np
from shapely.geometry import LineString,Point,shape
from shapely.strtree import STRtree
from shapely.ops import transform
BB=(-2.72,43.1,-2.34,43.42);LA0=43.25;KX=111195*math.cos(math.radians(LA0));KY=111195
xy=lambda lo,la:((lo+2.5)*KX,(la-LA0)*KY)
R=json.load(open('banco/rutas.json'))
def ls(c):return LineString([xy(p[0],p[1]) for p in c])
osm=[]
class H(osmium.SimpleHandler):
 def way(s,w):
  t=w.tags.get('highway')
  if not t or t in('proposed','construction'):return
  try:c=[(n.lon,n.lat) for n in w.nodes]
  except Exception:return
  if len(c)>1 and any(BB[0]-.35<x<BB[2]+.35 and BB[1]-.3<y<BB[3]+.3 for x,y in c):osm.append((ls(c),t))
H().apply_file('z.pbf',locations=True);print('OSM vias',len(osm))
T=STRtree([o[0] for o in osm])
def get(u):
 for _ in range(4):
  try:return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'trabakutik/1.0','Accept':'application/geo+json,application/json'}),timeout=120))
  except Exception as e:er=e
 print('FALLA',u[:160],er);return None
F={}
# 1. IGN
L=[];at=collections.Counter()
for i in range(4):
 for j in range(4):
  b=(BB[0]+(BB[2]-BB[0])*i/4,BB[1]+(BB[3]-BB[1])*j/4,BB[0]+(BB[2]-BB[0])*(i+1)/4,BB[1]+(BB[3]-BB[1])*(j+1)/4)
  u='https://api-features.idee.es/collections/roadlink/items?f=json&limit=2000&bbox='+','.join('%.5f'%x for x in b)
  n=0
  while u and n<30:
   d=get(u);n+=1
   if not d:break
   for f in d.get('features',[]):
    g=f['geometry']
    if not g:continue
    p=f['properties']
    if not L:print('ejemplo IGN',json.dumps(p,ensure_ascii=False)[:900])
    for c in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):L.append((f.get('id'),ls(c),p))
   u=next((k['href'] for k in d.get('links',[]) if k.get('rel')=='next'),None)
v={}
for a,g,p in L:v[(a,g.wkb)]=(g,p)
F['ign']=list(v.values());print('IGN tramos',len(F['ign']))
# 2. Diputacion y Gobierno Vasco
for q in ('BTB 1:5000 máxima actualidad','cartografia btb'):
 d=get('https://www.opendatabizkaia.eus/api/3/action/package_search?rows=20&q='+urllib.parse.quote(q))
 if d:
  for p in d['result']['results']:
   for r in p.get('resources',[]):print('DFB',p.get('title') if isinstance(p.get('title'),str) else p['name'],'|',r.get('format'),r.get('url'))
json.dump({k:len(x) for k,x in F.items()},open('banco/of-resumen.json','w'))
def cerca_osm(g,d):return any(osm[i][0].distance(g)<d for i in T.query(g.buffer(d)))
sal={}
for fu,lst in F.items():
 TT=STRtree([x[0] for x in lst]);keys=collections.Counter()
 for s,x in R.items():
  r=LineString([xy(q[1],q[0]) for q in x['p']]);o=[]
  for i in TT.query(r.buffer(15)):
   g,p=lst[i];n=max(2,int(g.length//5)+1);P=[g.interpolate(k*g.length/(n-1)) for k in range(n)];D=[r.distance(z) for z in P]
   for k in range(n):
    if D[k]>12:continue
    for sg in (1,-1):
     # sale de la ruta: a 40 m por el camino esta a mas de 25 de la ruta, y ese trozo no esta en OSM
     m=k+sg*8
     if not 0<=m<n or D[m]<25 or (0<=k+sg<n and D[k+sg]<=12):continue
     tr=[P[k+sg*z] for z in range(4,9)];lej=sum(not cerca_osm(z,14) for z in tr)
     if lej>=4:
      a,b=P[k],P[k+sg*5];o.append([round(r.project(a)),round(math.degrees(math.atan2(b.x-a.x,b.y-a.y))%360),round(D[k]),str(p.get('tipo_vial') or p.get('formofway') or p.get('type') or '')[:40],i.item() if hasattr(i,'item') else int(i)])
  o.sort();u=[]
  for z in o:
   if not u or z[0]-u[-1][0]>12:u.append(z)
  sal.setdefault(fu,{})[s]=u
 print(fu,'ramales que no estan en OSM, por ruta',sum(len(z) for z in sal[fu].values()))
json.dump(sal,open('banco/of-ramales.json','w'),separators=(',',':'))
# lo que hay alrededor de los sitios donde nadie acierta
Q=json.load(open('banco/sitios.json'));out=[]
for q in Q:
 p=Point(xy(q[1],q[0]))
 e={'s':q[2:],'osm':sorted([round(osm[i][0].distance(p)),osm[i][1]] for i in T.query(p.buffer(45)) if osm[i][0].distance(p)<45)}
 for fu,lst in F.items():
  e[fu]=[]
  for g,pr in lst:
   if g.distance(p)<45:e[fu].append([round(g.distance(p)),[pr.get(k) for k in ('tipo_vial','formofway','type','clase','clased','tipo_tramo','tipo_tramod','tipovehic') if pr.get(k)]][:2]+[not cerca_osm(g.interpolate(min(g.length,g.project(p)+40)),14)])
 out.append(e)
json.dump(out,open('banco/of-sitios.json','w'))
