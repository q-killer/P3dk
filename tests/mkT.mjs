import Module from 'manifold-3d';
import fs from 'fs';
const w = await Module(); w.setup();
const { Manifold } = w;
// T shape: post 10x10x30 plus cap 40x10x5 on top (overhang wings), Z-up
const post = Manifold.cube([10,10,30]).translate([15,0,0]);
const cap = Manifold.cube([40,10,5]).translate([0,0,30]);
const t = post.add(cap);
const m = t.getMesh(); const np=m.numProp, vp=m.vertProperties, tv=m.triVerts;
const n = tv.length/3; const b = Buffer.alloc(84+50*n); b.write('T',0); b.writeUInt32LE(n,80);
for (let i=0;i<n;i++){ const o=84+50*i; for (let k=0;k<3;k++){ const vi=tv[i*3+k]; for (let c=0;c<3;c++) b.writeFloatLE(vp[vi*np+c], o+12+k*12+c*4);} }
fs.writeFileSync((process.argv[2]||'fixtures')+'/tshape.stl', b);
console.log('T vol', (t.getProperties?t.getProperties().volume:t.volume()), 'tris', n);
