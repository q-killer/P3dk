import struct,sys,re,json,zipfile
f=sys.argv[1];d=open(f,'rb').read();pts=[]
if f.endswith('.stl'):
    n=struct.unpack_from('<I',d,80)[0]
    if 84+50*n==len(d):
        for i in range(n):
            for k in range(3): pts.append(struct.unpack_from('<3f',d,84+50*i+12+12*k))
    else: pts=[tuple(map(float,m)) for m in re.findall(rb'vertex\s+(\S+)\s+(\S+)\s+(\S+)',d)]
elif f.endswith('.obj'): pts=[tuple(map(float,m)) for m in re.findall(rb'^v\s+(\S+)\s+(\S+)\s+(\S+)',d,re.M)]
elif f.endswith('.ply'):
    t=d.decode();h,b=t.split('end_header\n');nv=int(re.search(r'element vertex (\d+)',h).group(1))
    pts=[tuple(map(float,l.split()[:3])) for l in b.splitlines()[:nv]]
elif f.endswith('.3mf'):
    x=d.decode('latin1');pts=[tuple(map(float,m)) for m in re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"',x)]
mn=[min(p[i] for p in pts) for i in range(3)];mx=[max(p[i] for p in pts) for i in range(3)]
print(json.dumps({'size':[round(mx[i]-mn[i],2) for i in range(3)],'min':[round(v,2) for v in mn]}))
