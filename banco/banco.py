"""Banco de pruebas: que dicen otros motores siguiendo las rutas publicadas. Temporal, no va a main."""
import json,math,sys,urllib.request,urllib.parse,collections,bisect
R=json.load(open('banco/rutas.json'))
def h(a,b):return 111195*math.hypot(a[0]-b[0],(a[1]-b[1])*math.cos(math.radians(a[0])))
class Ruta:
 def __init__(s,p):
  s.p=p;s.c=[0]
  for i in range(1,len(p)):s.c.append(s.c[-1]+h(p[i-1],p[i]))
  s.L=s.c[-1]
 def at(s,m):
  m=max(0,min(s.L,m));k=max(1,min(len(s.p)-1,bisect.bisect_left(s.c,m)));d=s.c[k]-s.c[k-1] or 1;t=(m-s.c[k-1])/d
  return [s.p[k-1][j]+t*(s.p[k][j]-s.p[k-1][j]) for j in (0,1)]
 def metro(s,q,desde,hasta):
  b=(1e9,desde);m=max(0,desde)
  while m<=min(s.L,hasta):
   d=h(q,s.at(m))
   if d<b[0]-.5:b=(d,m)
   elif b[0]<20 and m-b[1]>200:break
   m+=4
  return b
def trozos(L,n=4000,sol=250):
 a=0
 while a<L:
  yield a,min(L,a+n),max(0,a-sol),min(L,a+n+sol);a+=n
def pide(url,data=None,hd={}):
 return json.load(urllib.request.urlopen(urllib.request.Request(url,data=data,headers=hd),timeout=90))
def brouter(r,a,b,perfil):
 n=max(2,round((b-a)/200)+1);v=[r.at(a+(b-a)*i/(n-1)) for i in range(n)]
 u='http://localhost:17777/brouter?'+urllib.parse.urlencode(dict(lonlats='|'.join(f'{q[1]:.6f},{q[0]:.6f}' for q in v),profile=perfil,alternativeidx=0,format='geojson',timode=2))
 f=pide(u)['features'][0];g=f['geometry']['coordinates'];return [([g[x[0]][1],g[x[0]][0]],x[1],x[4] if len(x)>4 else None) for x in f['properties'].get('voicehints',[])]
def gh(r,a,b,perfil):
 pts=[];m=a
 while m<b:pts.append(r.at(m));m+=12
 pts.append(r.at(b))
 x='<gpx version="1.1"><trk><trkseg>'+''.join(f'<trkpt lat="{q[0]:.6f}" lon="{q[1]:.6f}"/>' for q in pts)+'</trkseg></trk></gpx>'
 p=pide(f'http://localhost:8989/match?profile={perfil}&type=json&points_encoded=false&gps_accuracy=15&instructions=true',x.encode(),{'Content-Type':'application/gpx+xml'})['paths'][0]
 g=p['points']['coordinates'];return [([g[i['interval'][0]][1],g[i['interval'][0]][0]],i['sign'],None) for i in p['instructions']]
def valh(r,a,b,perfil):
 pts=[];m=a
 while m<b:pts.append(r.at(m));m+=15
 pts.append(r.at(b))
 q=dict(shape=[dict(lat=x[0],lon=x[1]) for x in pts],costing=perfil,shape_match='map_snap',trace_options=dict(search_radius=30,gps_accuracy=10))
 t=ACT.trace_route(json.dumps(q));t=(json.loads(t) if isinstance(t,str) else t)['trip'];o=[]
 for l in t['legs']:
  s=l['shape'];i=la=lo=0;g=[]
  while i<len(s):
   v=[]
   for _ in (0,1):
    res=sh=0
    while True:
     c=ord(s[i])-63;i+=1;res|=(c&31)<<sh;sh+=5
     if c<32:break
    v.append(~(res>>1) if res&1 else res>>1)
   la+=v[0];lo+=v[1];g.append([la/1e6,lo/1e6])
  o+=[(g[x['begin_shape_index']],x['type'],None) for x in l['maneuvers']]
 return o
M=sys.argv[1];F=dict(brouter=brouter,gh=gh,valhalla=valh)[M]
if M=='valhalla':
 import valhalla;ACT=valhalla.Actor(sys.argv[2])
P=dict(brouter=dict(bici='mtb',pie='hiking-mountain'),gh=dict(bici='foot',pie='foot'),valhalla=dict(bici='pedestrian',pie='pedestrian'))[M]
S={};E=collections.Counter();err=[]
for s,x in R.items():
 S[s]={}
 for sen,p in (('ida',x['p']),('vuelta',x['p'][::-1])):
  r=Ruta(p);o=[]
  def corre(a,b,a2,b2,nivel):
   try:v=F(r,a2,b2,P[x['a']])
   except Exception as e:
    if nivel<2 and b-a>600:
     m=(a+b)/2;corre(a,m,a2,min(r.L,m+150),nivel+1);corre(m,b,max(0,m-150),b2,nivel+1);return
    E['mal']+=b-a;err.append((s,sen,round(a),str(e)[:160],(e.read()[:300].decode() if hasattr(e,'read') else '')));return
   E['bien']+=b-a;d=a2-60
   for q,t,g in v:
    dd,m=r.metro(q,d,min(b2+30,d+2600))
    if dd<45:
     d=m-20
     if a<=m<b:o.append([round(m if sen=='ida' else r.L-m),t,g,round(dd)])
  for t in trozos(r.L):corre(*t,0)
  S[s][sen]=o
json.dump(S,open(f'sal-{M}.json','w'),separators=(',',':'));print(M,{k:round(v/1000) for k,v in E.items()},'km; avisos',sum(len(y) for z in S.values() for y in z.values()));print(*err[:8],sep='\n')
