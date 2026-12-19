import struct, json, zipfile, math, os, sys
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
def cube(s=20, open_top=False):
    v=[(0,0,0),(s,0,0),(s,s,0),(0,s,0),(0,0,s),(s,0,s),(s,s,s),(0,s,s)]
    f=[(0,2,1),(0,3,2),(4,5,6),(4,6,7),(0,1,5),(0,5,4),(1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7)]
    if open_top: f=[t for t in f if t not in [(4,5,6),(4,6,7)]]
    return v,f
def icosphere(r=10, sub=2):
    t=(1+5**.5)/2
    v=[(-1,t,0),(1,t,0),(-1,-t,0),(1,-t,0),(0,-1,t),(0,1,t),(0,-1,-t),(0,1,-t),(t,0,-1),(t,0,1),(-t,0,-1),(-t,0,1)]
    f=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    v=[tuple(c/math.sqrt(sum(x*x for x in p)) for c in p) for p in v]
    for _ in range(sub):
        cache={};nf=[]
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k in cache: return cache[k]
            p=[(v[a][i]+v[b][i])/2 for i in range(3)];l=math.sqrt(sum(x*x for x in p))
            v.append(tuple(x/l for x in p));cache[k]=len(v)-1;return cache[k]
        for a,b,c in f:
            ab,bc,ca=mid(a,b),mid(b,c),mid(c,a)
            nf+= [(a,ab,ca),(b,bc,ab),(c,ca,bc),(ab,bc,ca)]
        f=nf
    return [tuple(x*r for x in p) for p in v],f
def nonmanifold():
    # two cubes touching along one edge only
    v1,f1=cube(10); v2,f2=cube(10)
    v2=[(x+10,y+10,z) for x,y,z in v2]
    return v1+v2, f1+[(a+8,b+8,c+8) for a,b,c in f2]
def normal(v,t):
    a,b,c=[v[i] for i in t]
    u=[b[i]-a[i] for i in range(3)];w=[c[i]-a[i] for i in range(3)]
    n=(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]);l=math.sqrt(sum(x*x for x in n)) or 1
    return tuple(x/l for x in n)
def stl_bin(path,v,f):
    with open(path,'wb') as o:
        o.write(b'p3dk test'.ljust(80,b' '));o.write(struct.pack('<I',len(f)))
        for t in f:
            o.write(struct.pack('<3f',*normal(v,t)))
            for i in t:o.write(struct.pack('<3f',*v[i]))
            o.write(b'\0\0')
def stl_ascii(path,v,f):
    with open(path,'w') as o:
        o.write('solid t\n')
        for t in f:
            o.write('facet normal %f %f %f\nouter loop\n'%normal(v,t))
            for i in t:o.write('vertex %f %f %f\n'%v[i])
            o.write('endloop\nendfacet\n')
        o.write('endsolid t\n')
def obj(path,v,f):
    with open(path,'w') as o:
        for p in v:o.write('v %f %f %f\n'%p)
        for t in f:o.write('f %d %d %d\n'%tuple(i+1 for i in t))
def ply(path,v,f):
    with open(path,'w') as o:
        o.write('ply\nformat ascii 1.0\nelement vertex %d\nproperty float x\nproperty float y\nproperty float z\nelement face %d\nproperty list uchar int vertex_indices\nend_header\n'%(len(v),len(f)))
        for p in v:o.write('%f %f %f\n'%p)
        for t in f:o.write('3 %d %d %d\n'%t)
def tmf(path,v,f):
    model='<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>'+''.join('<vertex x="%f" y="%f" z="%f"/>'%p for p in v)+'</vertices><triangles>'+''.join('<triangle v1="%d" v2="%d" v3="%d"/>'%t for t in f)+'</triangles></mesh></object></resources><build><item objectid="1"/></build></model>'
    with zipfile.ZipFile(path,'w') as z:
        z.writestr('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr('3D/3dmodel.model',model)
def glb(path,v,f):
    pos=b''.join(struct.pack('<3f',*p) for p in v); idx=b''.join(struct.pack('<3I',*t) for t in f)
    mn=[min(p[i] for p in v) for i in range(3)];mx=[max(p[i] for p in v) for i in range(3)]
    j={"asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"mesh":0}],"meshes":[{"primitives":[{"attributes":{"POSITION":0},"indices":1}]}],
       "buffers":[{"byteLength":len(pos)+len(idx)}],"bufferViews":[{"buffer":0,"byteOffset":0,"byteLength":len(pos),"target":34962},{"buffer":0,"byteOffset":len(pos),"byteLength":len(idx),"target":34963}],
       "accessors":[{"bufferView":0,"componentType":5126,"count":len(v),"type":"VEC3","min":mn,"max":mx},{"bufferView":1,"componentType":5125,"count":len(f)*3,"type":"SCALAR"}]}
    js=json.dumps(j).encode();js+=b' '*((4-len(js)%4)%4);bn=pos+idx;bn+=b'\0'*((4-len(bn)%4)%4)
    with open(path,'wb') as o:
        o.write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bn)));o.write(struct.pack('<II',len(js),0x4E4F534A));o.write(js);o.write(struct.pack('<II',len(bn),0x004E4942));o.write(bn)
v,f=cube()
stl_bin(out+'/cube.stl',v,f);stl_ascii(out+'/cube_ascii.stl',v,f);obj(out+'/cube.obj',v,f);ply(out+'/cube.ply',v,f);tmf(out+'/cube.3mf',v,f);glb(out+'/cube.glb',v,f)
v,f=cube(open_top=True);stl_bin(out+'/open_cube.stl',v,f)
v,f=nonmanifold();stl_bin(out+'/nonmanifold.stl',v,f)
v,f=icosphere();stl_bin(out+'/sphere.stl',v,f)
v,f=cube(40);stl_bin(out+'/cube40.stl',v,f)
# ── fuzz fixtures: deliberately broken or extreme meshes ──
import random
random.seed(7)
fz=out+'/fuzz'; os.makedirs(fz,exist_ok=True)
v,f=cube(); stl_bin(fz+'/flipped.stl',v,[(a,c,b) if i%2 else (a,b,c) for i,(a,b,c) in enumerate(f)])
v,f=cube(); stl_bin(fz+'/degenerate.stl',v+[(5,5,5)],f+[(0,0,1),(8,8,8),(0,1,1)])
v,f=cube(); stl_bin(fz+'/duplicate.stl',v,f+f)
v,f=cube(); stl_bin(fz+'/inside_out.stl',v,[(a,c,b) for a,b,c in f])
v,f=cube(5000); stl_bin(fz+'/huge.stl',v,f)
v,f=cube(0.05); stl_bin(fz+'/tiny.stl',v,f)
v,f=icosphere(10,3); drop=set(random.sample(range(len(f)),12)); stl_bin(fz+'/holes.stl',v,[t for i,t in enumerate(f) if i not in drop])
sv=[(random.uniform(0,30),random.uniform(0,30),random.uniform(0,30)) for _ in range(600)]
stl_bin(fz+'/soup.stl',sv,[(3*i,3*i+1,3*i+2) for i in range(200)])
with open(fz+'/empty.stl','wb') as o: o.write(b'\0'*80+struct.pack('<I',0))
with open(fz+'/zero_bytes.stl','wb') as o: pass
v,f=cube(); v=list(v); v[6]=(float('nan'),20,20); stl_bin(fz+'/nan.stl',v,f)
b=open(out+'/cube.stl','rb').read(); open(fz+'/truncated.stl','wb').write(b[:len(b)//2])
with open(fz+'/wrong_count.stl','wb') as o: o.write(b[:80]+struct.pack('<I',99999)+b[84:])
with open(fz+'/garbage.obj','w') as o: o.write('v 1 2\nf 1 2 3 4 5\nv x y z\nf -1 -2 -3\n')
v,f=icosphere(10,4); stl_bin(fz+'/dense_sphere.stl',v,f)
# ── splat fixtures (.splat: 32 bytes per splat) ──
def splat(path,n,r):
    with open(path,'wb') as o:
        for _ in range(n):
            u=random.uniform(-1,1);t=random.uniform(0,2*math.pi);s=math.sqrt(1-u*u)
            o.write(struct.pack('<6f',r*s*math.cos(t),r*s*math.sin(t),r*u,r*.02,r*.02,r*.02)+bytes([0,255,255,255,255,128,128,128]))
splat(out+'/blob.splat',2000,1); splat(out+'/blob40.splat',20000,40)
# tiny gaps (0.0001 mm) between triangles, like many real exported or scanned files
v,f=icosphere(10,3)
with open(fz+'/gaps.stl','wb') as o:
    o.write(b'\0'*80+struct.pack('<I',len(f)))
    for t in f:
        o.write(struct.pack('<3f',0,0,0))
        for i in t: o.write(struct.pack('<3f',*[c+random.uniform(-1e-4,1e-4) for c in v[i]]))
        o.write(b'\0\0')
# a solid splat ball (opaque) with faint floaters around it, for the ALPHA CUT slider
random.seed(11)
with open(out+'/haze.splat','wb') as o:
    for k in range(75000):
        faint=k%3==0; r=40 if not faint else random.uniform(55,120)
        u=random.uniform(-1,1);t=random.uniform(0,2*math.pi);s=math.sqrt(1-u*u)
        o.write(struct.pack('<6f',r*s*math.cos(t),r*s*math.sin(t),r*u,.8,.8,.8)+bytes([0,255,255,12 if faint else 255,255,128,128,128]))
