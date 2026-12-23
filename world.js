/* The games of falera.online, drawn live by the graphics card instead of played as a film.
   makeWorld(canvas) gives { set(name), draw(state, view), ... }. Everything in a picture follows from the state it gets,
   so the same moment can be drawn again later: that is how the page can replay what the visitor just flew (see flight.js). */
(() => {
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lattice = (r => Uint8Array.from({ length: 65536 }, () => r() * 256))(random(11));
const at = (x, y) => lattice[(y & 255) * 256 + (x & 255)] / 255;
const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(at(i, j), at(i + 1, j), f), mix(at(i, j + 1), at(i + 1, j + 1), f), g); };
const hash = n => { n = Math.imul(n ^ 0x9E3779B9, 0x85EBCA6B); n ^= n >>> 13; n = Math.imul(n, 0xC2B2AE35); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

/* c: top of the sky, horizon, sun, dark rock, light rock, ground, accent of the ship. sun: direction. wet: how wide the river is. low: how deep the floor lies. */
const WORLDS = {
  canyon: { name: 'Canyon Run', seed: 1.3, c: ['#2a86b8', '#ffd3a8', '#ffcf9c', '#8e3b26', '#d99468', '#e3ad7f', '#ff4f45'], sun: [.37, .36, .86], power: 2.8, bounce: .6, rich: .94, fog: .0036, mist: .22, wet: 6, low: 0, expo: .74, props: ['cactus', 'rock'] },
  frost: { name: 'Frostline', seed: 4.1, c: ['#1f63cf', '#b0d2f5', '#ffe2bd', '#33567f', '#8fb4d6', '#f2f8ff', '#ffb224'], sun: [.44, .34, .83], power: 2.7, fog: .0031, mist: .2, wet: 8, low: 0, expo: .62, props: ['crystal', 'rock'] },
  moss: { name: 'Greenwake', seed: 2.6, c: ['#3f9fbe', '#f3efcf', '#ffe6a6', '#4a4a3c', '#9a927a', '#6f9a34', '#ff4f45'], sun: [.36, .38, .85], power: 2.9, bounce: .3, fog: .004, mist: .32, wet: 7, low: 0, expo: .74, props: ['pine', 'rock'] },
  rose: { name: 'Salt Flats', seed: 9.2, c: ['#4a4db0', '#ffb9b4', '#ffb08e', '#5a3a62', '#c98a9c', '#fbdcd4', '#40c4f5'], sun: [.33, .25, .91], power: 2.8, bounce: .6, fog: .0036, mist: .24, wet: 13, low: -.5, expo: .74, props: ['crystal', 'rock'] },
  night: { name: 'Low Orbit', seed: 7.7, c: ['#070b1e', '#34426c', '#c4d2ff', '#2a2d3e', '#646c88', '#7a84a0', '#3ddc97'], sun: [-.38, .42, .82], power: 2.2, bounce: .5, fog: .0034, mist: .24, wet: 10, low: -.3, expo: 1.05, night: 1, props: ['crystal', 'rock'] },
};
const linear = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
for (const w of Object.values(WORLDS)) { w.p = w.c.flatMap(linear); const n = Math.hypot(...w.sun); w.sun = w.sun.map(x => x / n); }

/* ---------- Shapes: lists of triangles with a material number ---------- */
function shape() {
  const all = []; let part = 0;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const me = {
    part(make, m, round = 40) { // one closed piece. Its sides are turned outwards, and edges sharper than 'round' stay sharp
      const list = [], tri = (a, b, c, k = m) => { if (a !== b && b !== c && a !== c) list.push({ v: [a, b, c], k }); };
      const api = { tri, quad(a, b, c, d, k) { tri(a, b, c, k); tri(a, c, d, k); },
        loft(rings, k, ends = 3) { const n = rings[0].length; for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; api.quad(rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i], k); } if (ends & 1) for (let i = 1; i + 1 < n; i++) tri(rings[0][0], rings[0][i], rings[0][i + 1], k); if (ends & 2) for (let i = 1; i + 1 < n; i++) tri(rings.at(-1)[0], rings.at(-1)[i], rings.at(-1)[i + 1], k); } };
      make(api); part++;
      const mid = [0, 0, 0]; let count = 0; for (const { v } of list) for (const q of v) { count++; for (let i = 0; i < 3; i++) mid[i] += q[i]; } for (let i = 0; i < 3; i++) mid[i] /= count;
      let out = 0; for (const f of list) { f.n = cross(sub(f.v[1], f.v[0]), sub(f.v[2], f.v[0])); const c = [0, 1, 2].map(i => (f.v[0][i] + f.v[1][i] + f.v[2][i]) / 3 - mid[i]); out += dot(f.n, c); }
      const flip = out < 0 ? -1 : 1; for (const f of list) { f.n = f.n.map(x => x * flip); f.u = f.n.map(x => x / (Math.hypot(...f.n) || 1)); f.part = part; all.push(f); f.limit = Math.cos(round * Math.PI / 180); }
      return me;
    },
    both(make, m, round) { me.part(make(1), m, round); me.part(make(-1), m, round); return me; },
    done() {
      const near = new Map(), key = (p, f) => f.part + ':' + p.map(x => Math.round(x * 1e4)).join(); for (const f of all) for (const p of f.v) { const k = key(p, f); near.has(k) ? near.get(k).push(f) : near.set(k, [f]); }
      const data = new Float32Array(all.length * 21); let o = 0;
      for (const f of all) for (const p of f.v) { const n = [0, 0, 0]; for (const g of near.get(key(p, f))) if (dot(g.u, f.u) >= f.limit) for (let i = 0; i < 3; i++) n[i] += g.n[i]; const l = Math.hypot(...n) || 1; data.set([...p, n[0] / l, n[1] / l, n[2] / l, f.k], o); o += 7; }
      return data;
    },
  };
  return me;
}
const circle = (n, fn, turn = 0) => Array.from({ length: n }, (_, i) => fn(Math.cos((i + turn) / n * 6.28318), Math.sin((i + turn) / n * 6.28318), i));
const power = (x, k) => Math.sign(x) * Math.abs(x) ** k;
const ball = (x, y, z, rx, ry, rz, m, a = 12, b = 7, rough = null) => api => { const rings = []; for (let j = 0; j <= b; j++) { const t = j / b * Math.PI; rings.push(circle(a, (c, s, i) => { const k = rough ? rough(i % a, j) : 1; return [x + c * Math.sin(t) * rx * k, y + Math.cos(t) * ry * k, z + s * Math.sin(t) * rz * k]; })); } api.loft(rings, m, 0); };
const pipe = (path, sides, m) => api => api.loft(path.map(([x, y, z, r]) => circle(sides, (c, s) => [x + c * r, y, z + s * r])), m); // standing up
const tube = (x, y, path, sides, turn = 0) => path.map(([z, r]) => circle(sides, (c, s) => [x + c * r, y + s * r, z], turn)); // lying along z

/* The ship. Its nose points to +z. 1 hull, 2 wings, 3 dark metal, 4 glass, 5 engine light, 6 accent */
function shipShape() {
  const s = shape(), body = (z, w, h, y, k = .72) => circle(16, (c, t) => [power(c, k) * w, y + power(t, k) * h * (t < 0 ? .8 : 1), z]);
  s.part(a => a.loft([body(3.05, .03, .02, -.05), body(2.75, .10, .06, -.04), body(2.1, .20, .13, -.02), body(1.3, .31, .21, .01), body(.5, .41, .28, .05), body(-.5, .50, .32, .07), body(-1.4, .50, .30, .07), body(-1.95, .42, .23, .06), body(-2.15, .32, .15, .05)]), 1, 50);
  s.part(a => a.loft([[1.62, .02, .20], [1.35, .17, .30], [.95, .235, .40], [.45, .25, .46], [-.05, .215, .455], [-.5, .12, .41], [-.75, .02, .37]].map(([z, w, y]) => circle(12, (c, t) => [c * w, .16 + Math.max(0, t) * (y - .16) - (t < 0 ? .04 : 0), z]))), 4, 60);
  s.part(a => a.loft([[-.72, .16, .40], [-1.2, .13, .385], [-1.95, .05, .30]].map(([z, w, y]) => circle(8, (c, t) => [c * w, .2 + Math.max(0, t) * (y - .2), z]))), 1, 50); // the spine behind the glass
  const engine = side => a => { a.loft(tube(.66 * side, .02, [[.55, .235], [.62, .30], [.35, .335], [-.9, .345], [-1.7, .315], [-2.05, .275]], 18), 1, 0); };
  s.both(engine, 1, 45);
  s.both(side => a => a.loft(tube(.66 * side, .02, [[.6, .245], [.2, .16]], 18), 3, 2), 3, 45); // air goes in here
  s.both(side => a => a.loft(tube(.66 * side, .02, [[-1.98, .285], [-2.2, .30], [-2.34, .25], [-2.33, .20], [-2.0, .19]], 18), 3, 0), 3, 35);
  s.both(side => a => a.loft(tube(.66 * side, .02, [[-2.12, .195], [-2.14, .1], [-2.15, .01]], 18), 5, 3), 5, 60);
  const wing = (side, root, tip, m) => a => { const cut = ([x, y, z0, z1, h]) => [[z0, 0], [mix(z0, z1, .28), h], [mix(z0, z1, .7), h * .75], [z1, 0], [mix(z0, z1, .7), -h * .55], [mix(z0, z1, .28), -h * .7]].map(([z, up]) => [x * side, y + up, z]); a.loft([cut(root), cut(tip)], m); };
  s.both(side => wing(side, [.8, .02, .75, -1.55, .085], [2.95, -.16, -.95, -1.72, .03], 2), 2, 30);
  s.both(side => wing(side, [.32, .03, 1.75, 1.15, .035], [1.15, .1, 1.18, .92, .012], 6), 6, 30);
  s.both(side => a => a.loft(tube(2.98 * side, -.16, [[.35, .022], [.32, .035], [-.3, .035], [-.34, .075], [-1.65, .085], [-1.95, .03]], 10), 3), 3, 35); // guns at the tips
  s.both(side => a => { const fin = ([x, y, z0, z1, h]) => [[z0, 0], [mix(z0, z1, .3), h], [z1, 0], [mix(z0, z1, .3), -h]].map(([z, w]) => [x * side + w * side, y, z]); a.loft([fin([.62, .30, -.62, -1.95, .05]), fin([1.02, 1.12, -1.55, -2.22, .018])], 2); }, 2, 30);
  return s.done();
}
/* A drone: a gyroscope with one eye, looking back at you. 7 body, 8 ring, 9 light */
function droneShape() {
  const s = shape(), ring = (r, w, d, m) => a => { const n = 40, rings = circle(n, (c, t) => [[r - w, -d], [r + w * .6, -d * .7], [r + w, 0], [r + w * .6, d * .7], [r - w, d]].map(([k, z]) => [c * k, t * k, z])); a.loft([...rings, rings[0]], m, 0); };
  s.part(ball(0, 0, 0, .72, .72, .72, 7, 18, 12), 7, 60).part(ring(1.62, .12, .2, 8), 8, 35).part(ring(.86, .07, .13, 8), 8, 35);
  for (let i = 0; i < 3; i++) { const t = i / 3 * 6.28318 + .5, c = Math.cos(t), n = Math.sin(t), q = (x, y, z) => [x * c - y * n, x * n + y * c, z]; s.part(a => a.loft([[.6, .16, .16], [1.1, .08, .1], [1.62, .12, .15]].map(([x, h, d]) => [q(x, -h, -d), q(x, h, -d), q(x, h, d), q(x, -h, d)]), 7), 7, 20); s.part(a => a.loft([[1.66, .2, .24], [1.98, .13, .18]].map(([x, h, d]) => [q(x, -h, -d), q(x, h, -d), q(x, h, d), q(x, -h, d)]), 9), 9, 20); }
  s.part(ball(0, 0, -.5, .36, .36, .3, 9, 14, 8), 9, 60);
  return s.done();
}
function propShapes() {
  const r = random(5), out = {};
  const rock = shape(); const bumps = Array.from({ length: 80 }, () => .72 + r() * .5); rock.part(ball(0, .45, 0, 1.15, .85, 1, 10, 8, 5, (i, j) => j === 0 || j === 5 ? .9 : bumps[i + j * 8]), 10, 8); out.rock = rock.done();
  const cactus = shape(); cactus.part(pipe([[0, -.3, 0, .30], [0, .4, 0, .34], [0, 2.6, 0, .33], [0, 3.5, 0, .27], [0, 3.78, 0, .13], [0, 3.84, 0, .01]], 9, 11), 11, 50);
  for (const [side, low, tall] of [[1, 1.35, 1.25], [-1, 1.95, .95]]) { cactus.part(a => { const path = [[.2, 0], [.55, .02], [.8, .14], [.92, .4]], rings = path.map(([x, y], i) => { const k = [0, .3, .8, 1.5708][i]; return circle(7, (c, t) => [side * (x + Math.sin(k) * -c * .17), low + y + Math.cos(k) * c * .17 + 0, t * .17]); }); rings.push(circle(7, (c, t) => [side * (.92 - c * .18), low + tall, t * .18]), circle(7, (c, t) => [side * (.92 - c * .08), low + tall + .16, t * .08])); a.loft(rings, 11); }, 11, 50); } out.cactus = cactus.done();
  const pine = shape(); pine.part(pipe([[0, -.3, 0, .17], [0, 1.2, 0, .13]], 6, 12), 12, 30); for (const [y, w, h] of [[.8, 1.35, 1.7], [1.75, 1.08, 1.55], [2.65, .8, 1.4], [3.5, .5, 1.3]]) pine.part(a => { const n = 9, rim = circle(n, (c, t, i) => [c * w * (i % 2 ? .8 : 1.06), y + (i % 2 ? .16 : -.06), t * w * (i % 2 ? .8 : 1.06)], y), top = [0, y + h, 0], under = [0, y + .3, 0]; rim.forEach((p, i) => { a.tri(p, rim[(i + 1) % n], top); a.tri(p, rim[(i + 1) % n], under); }); }, 11, 10); out.pine = pine.done();
  const crystal = shape(); for (const [x, z, w, h, lx, lz] of [[0, 0, .42, 3.1, .1, .05], [.55, .2, .28, 2, .55, .1], [-.5, .15, .3, 2.3, -.5, .15], [.1, -.5, .24, 1.6, .1, -.55], [-.2, .55, .2, 1.3, -.2, .5]]) crystal.part(a => { const ringAt = (k, s) => circle(6, (c, t) => [x + lx * k * h * .5 + c * w * s, k * h - .2, z + lz * k * h * .5 + t * w * s]); a.loft([ringAt(0, .8), ringAt(.72, 1), ringAt(1, .04)], 13); }, 13, 8); out.crystal = crystal.done();
  return out;
}

/* ---------- What the graphics card runs ---------- */
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;
uniform sampler2D N;uniform vec3 P[7],L,Cam;uniform float Seed,Night,T,Wet,Low,Fog,Mist,Sun;uniform mat4 VP,SM;const float WL=-1.;
float hs(ivec2 i){return texelFetch(N,i&255,0).r;}
float ns(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);ivec2 q=ivec2(i);return mix(mix(hs(q),hs(q+ivec2(1,0)),f.x),mix(hs(q+ivec2(0,1)),hs(q+ivec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
float cx(float z){return sin(z*.0105+Seed)*26.+sin(z*.023)*9.;}
float ter(vec2 p){float dx=p.x-cx(p.y),d=abs(dx)+(ns(p*.045)-.5)*12.,w=smoothstep(14.,25.,d);
 float m=w*(15.+20.*ns(p*.017+3.));m+=smoothstep(42.,62.,d)*18.*ns(p*.02+9.);m+=24.*smoothstep(.58,.72,ns(p*.031+20.))*smoothstep(25.,36.,d);
 float k=m/5.5;m=mix(m,(floor(k)+smoothstep(.55,1.,fract(k)))*5.5,.8);
 float r=(dx-sin(p.y*.017+Seed*2.)*5.-sin(p.y*.041)*2.)/Wet;
 return m+fb(p*.11)*2.3*(.25+w)-1.2+Low-2.2*exp(-r*r)*(1.-w);}
`;
const FRAG = HEAD + `float nt(vec2 p){return texture(N,(p+.5)/256.).r;}
uniform sampler2DShadow Sh;uniform float ShOn,Clip,Mask,Bn;uniform vec4 Li[5];uniform vec3 Lc[5];
vec3 skyL(vec3 d){float y=max(d.y,0.);vec3 c=mix(P[1],P[0],pow(clamp(y*1.7,0.,1.),.62));float s=max(dot(d,L),0.);return c+P[2]*(pow(s,60.)*.6+pow(s,7.)*.24)*(1.-Night*.6);}
float shadow(vec3 p,vec3 n){if(ShOn<.5)return 1.;vec3 u=(SM*vec4(p+n*.16,1)).xyz*.5+.5;vec2 e=min(u.xy,1.-u.xy);float edge=smoothstep(0.,.05,min(e.x,e.y));if(edge<=0.||u.z>1.)return 1.;
 float a=0.,r=1.3/2048.;u.z-=.0011;a+=texture(Sh,vec3(u.xy+vec2(-.7,-1.)*r,u.z));a+=texture(Sh,vec3(u.xy+vec2(1.,-.6)*r,u.z));a+=texture(Sh,vec3(u.xy+vec2(.6,1.)*r,u.z));a+=texture(Sh,vec3(u.xy+vec2(-1.,.7)*r,u.z));return mix(1.,a*.25,edge);}
vec3 lamps(vec3 p,vec3 n){vec3 c=vec3(0);for(int i=0;i<5;i++){vec3 d=Li[i].xyz-p;float r=dot(d,d);c+=Lc[i]*max(dot(n,d)/sqrt(r+.01)*.75+.25,0.)/(1.+r*Li[i].w);}return c;}
vec3 fog(vec3 c,vec3 p){vec3 v=p-Cam;float t=length(v);v/=t;float s=max(dot(v,L),0.);vec3 f=P[1]*(1.-Night*.45)+P[2]*(.42*pow(s,8.)+.05*pow(s,2.));float a=1.-exp(-pow(t*Fog,1.45));a=max(a,(1.-exp(-t*.014))*exp(-max(p.y+1.,0.)*.17)*Mist);return mix(c,f,a);}
vec3 amb(vec3 n){return mix(P[5]*.20,mix(P[0],P[1],.30)*.86,.5+.5*n.y);}
`;
const LAND_V = `in vec2 a;uniform vec3 G;out vec3 p,nv;void main(){float z=G.x+a.y*G.y,q=abs(a.x),d=q<.12?q/.12*9.:q<.78?9.+(q-.12)/.66*27.:36.+pow((q-.78)/.22,1.7)*150.;p=vec3(cx(z)+sign(a.x)*d,0,z);p.y=ter(p.xz);
#ifdef DARK
nv=vec3(0);gl_Position=SM*vec4(p,1);
#else
float e=G.z;nv=vec3(ter(p.xz-vec2(e,0))-ter(p.xz+vec2(e,0)),2.*e,ter(p.xz-vec2(0,e))-ter(p.xz+vec2(0,e)));gl_Position=VP*vec4(p,1);
#endif
}`;
// A rock bridge over the canyon. a.x runs along the arc, a.y around it.
const ARCH_V = `in vec2 a;uniform vec4 G;out vec3 p,nv;vec3 at(vec2 a){float t=a.x*3.14159,s=max(sin(t),0.),z0=G.x+(a.x-.5)*G.w;float up=G.z*(.86+.14*s),r=mix(8.5,3.6,pow(s,.7));vec3 c=vec3(cx(G.x)-cos(t)*G.y,s*up-1.5,z0);vec3 o=vec3(-cos(t),s*1.15,0);float g=a.y*6.28318;vec3 q=c+(o*cos(g)+vec3(0,0,1)*sin(g)*1.25)*r;
 float k=ns(vec2(q.z*.33+q.x*.2,q.y*.3)+G.x)+.5*ns(vec2(q.z*.8-q.x*.5,q.y*.9)+3.);float ly=q.y/2.6,st=floor(ly)+smoothstep(.6,1.,fract(ly));q+=(o*cos(g)+vec3(0,0,1)*sin(g))*((k-.75)*3.2+(fract(ly)<.6?.5:0.));return q;}
void main(){p=at(a);
#ifdef DARK
nv=vec3(0);gl_Position=SM*vec4(p,1);
#else
vec2 e=vec2(.012,.03);vec3 u=at(a+vec2(e.x,0))-at(a-vec2(e.x,0)),w=at(a+vec2(0,e.y))-at(a-vec2(0,e.y));nv=normalize(cross(u,w));float t=a.x*3.14159,g=a.y*6.28318;if(dot(nv,vec3(-cos(t),sin(t),0)*cos(g)+vec3(0,0,1)*sin(g))<0.)nv=-nv;gl_Position=VP*vec4(p,1);
#endif
}`;
const LAND_F = FRAG + `in vec3 p,nv;out vec4 O;
float layer(float y){return smoothstep(.22,.78,texture(N,vec2((y*2.1+.5)/256.,.37+Seed*.013)).r)*.62+texture(N,vec2((y*6.7+.5)/256.,.71)).r*.38;}
void main(){if(Clip>.5&&p.y<WL-.04)discard;vec3 v=p-Cam;float t=length(v);v/=t;vec3 n=normalize(nv);
 float big=nt(p.xz*.23),mid=nt(vec2(p.z*.9+p.x*.35,p.y*.5)+9.),fine=nt(vec2(p.z*5.1+p.x*3.3,p.y*6.+p.x*2.)),steep=1.-smoothstep(.55,.84,n.y+(mid-.5)*.16)*mix(1.,.45,smoothstep(2.,4.5,p.y)*smoothstep(90.,40.,t));
 float y=p.y+(big-.5)*2.6+(mid-.5)*.34,l=layer(y),e=.045+t*.0011,db=(layer(y+e)-layer(y-e))/(2.*e);
 float grain=(nt(vec2(p.z*19.+p.x*13.,p.y*23.+p.x*5.))-.5)*smoothstep(46.,5.,t);float side=p.z*.8+p.x*.6,streak=nt(vec2(side*2.6,p.y*.3+big*2.)),crack=smoothstep(.36,.2,nt(vec2(side*1.1,p.y*.12)))*.5;
 float close=smoothstep(60.,14.,t)*steep,hug=smoothstep(24.,5.,t)*steep,bed=.5,chip=.5,split=0.;
 if(close>.01){bed=nt(vec2(side*.9+big*5.,y*9.));chip=nt(vec2(side*3.3+bed*2.,y*21.));float cell=side*.42+(nt(vec2(p.y*.9,3.))-.5)*.5+(bed-.5)*.05,a=abs(fract(cell)-.5),w=smoothstep(.45,.7,nt(vec2(floor(cell)*7.3,p.y*.55)));split=smoothstep(.022,.004,a)*w*close;float c2=side*1.6+(nt(vec2(p.y*2.1,8.))-.5)*.6;split+=smoothstep(.05,.01,abs(fract(c2)-.5))*smoothstep(.55,.75,nt(vec2(floor(c2)*5.1,p.y*1.3+4.)))*.6*hug;if(hug>.01)grain=mix(grain,(nt(vec2(side*31.,p.y*37.))-.5)*1.1+(nt(vec2(side*67.,p.y*71.))-.5)*.7,hug*.6);}
 float soft=mix(1.,.35,close);
 vec3 rock=mix(P[3],P[4],.2+.8*l)*(.62+.46*streak+.42*(fine-.5)*soft+.5*grain+close*(.40*(smoothstep(.3,.7,bed)-.5)+.34*(smoothstep(.28,.72,chip)-.5)))*(1.-crack)*(1.-.55*min(split,1.));rock=mix(rock,P[5]*.85,smoothstep(.62,.78,nt(vec2(side*.35,p.y*.22)+40.)+close*((bed-.5)*.34+(chip-.5)*.2))*.35);
 float rip=sin(p.z*2.1+p.x*1.2+big*17.+mid*5.),flatw=1.-steep,dune=nt(p.xz*.8+31.);
 vec3 top=P[5]*(.72+.42*dune+.12*(fine-.5)+.05*rip*flatw+.22*grain);
 vec3 al=mix(top,rock,steep);float wet=smoothstep(WL+.7,WL-.02,p.y)*step(p.y,WL+1.);al*=1.-.55*wet;
 n=normalize(n+steep*vec3((streak-.5)*.55,-clamp(db,-3.,3.)*.17+close*((bed-.5)*.62+(chip-.5)*.5),(fine-.5)*.45*soft+close*(chip-.5)*.35)+flatw*vec3(cos(p.z*2.1+p.x*1.2+big*17.+mid*5.)*.05+(dune-.5)*.5,0,(mid-.5)*.4));
 float sh=shadow(p,normalize(nv)),df=max(dot(n,L),0.),ao=mix(.5,1.,smoothstep(-1.5,9.,p.y))*mix(1.,.72+.4*l,steep);if(steep<.5)ao=mix(.86,1.,smoothstep(-1.,1.,p.y));
 vec3 c=al*(P[2]*Sun*df*sh+amb(n)*1.05*ao+P[5]*P[2]*.34*Sun*.4*Bn*steep*exp(-max(p.y,0.)*.10)+P[1]*.16*max(dot(n,normalize(vec3(-L.x,.25,-L.z))),0.)+lamps(p,n));
 vec3 h=normalize(L-v);c+=P[2]*Sun*sh*wet*pow(max(dot(n,h),0.),90.)*.8;
 O=vec4(fog(c,p),0.);}`;
const WATER_V = `in vec2 a;uniform vec3 G;out vec3 p;void main(){float z=G.x+a.y*G.y;p=vec3(cx(z)+a.x*30.,WL,z);gl_Position=VP*vec4(p,1);}`;
const WATER_F = FRAG + `in vec3 p;out vec4 O;uniform sampler2D Re;uniform vec2 R;uniform float ReOn,Ice;
float floes(vec2 q){vec2 i=floor(q),f=q-i;float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),h=i+g,o=vec2(texture(N,(h+.5)/256.).r,texture(N,(h+vec2(37.,91.)+.5)/256.).r)*.86+.07-f+g;float d=length(o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
void main(){float dd=WL-ter(p.xz);if(dd<-.12)discard;vec3 v=p-Cam;float t=length(v);v/=t;float e=.6,far=1./(1.+t*.03);vec2 q=p.xz;
 vec2 a=q*vec2(3.1,1.5)+vec2(T*.7,-T*1.9),b=q*vec2(7.3,4.1)+vec2(-T*1.6,T*2.3);float f0=nt(a),g0=nt(b);
 vec2 g=vec2(nt(a+vec2(e,0))-f0,nt(a+vec2(0,e))-f0)*.55+vec2(nt(b+vec2(e,0))-g0,nt(b+vec2(0,e))-g0)*.35;g*=mix(1.,.16,Ice);
 vec3 n=normalize(vec3(g.x*.5,1,g.y*.5));vec2 uv=gl_FragCoord.xy/R+n.xz*vec2(.07,.16)*(.25+.75*far);vec3 rd=reflect(v,n);
 vec3 rf=ReOn>.5?texture(Re,clamp(uv,.002,.998)).rgb:skyL(normalize(vec3(rd.x,abs(rd.y),rd.z)));
 float fr=.05+.95*pow(1.-max(dot(-v,n),0.),3.6);float sh=shadow(p,vec3(0,1,0));
 vec3 deep=mix(P[5]*.30,mix(P[0],P[3],.25)*.20,smoothstep(.0,1.3,dd))*(.5+Sun*.22*sh);if(Ice>.5){vec2 w=q+(vec2(nt(q*2.3),nt(q*2.3+50.))-.5)*.5;float e1=floes(w*.21),e2=floes(w*.63+7.),near=smoothstep(50.,12.,length(p-Cam)),cr=smoothstep(.030,.004,e1)*.95+smoothstep(.10,.0,e1)*.22+(smoothstep(.040,.006,e2)*.45+smoothstep(.16,.0,e2)*.10)*near;float cloud=nt(q*.9+80.)*.6+nt(q*2.7)*.4,snow=smoothstep(.52,.74,nt(q*.16+11.)*.62+nt(q*.55+30.)*.28+nt(q*3.1)*.12);deep=mix(P[0]*.30,P[5]*.80,clamp(.10+.26*cloud+cr*.55,0.,1.))*(.55+.3*Sun*.4*sh);deep=mix(deep,P[5]*(.42+.42*Sun*.5*sh),snow*.8);fr*=.8*(1.-snow*.85);}
 vec3 c=mix(deep,rf,fr);vec3 h=normalize(L-v);float s=max(dot(normalize(vec3(g.x*1.6,1,g.y*1.6)),h),0.);c+=P[2]*Sun*sh*(pow(s,700.)*7.+pow(s,90.)*.35);
 float foam=smoothstep(.17,.02,dd+.07*sin(T*1.3+q.y*.9+nt(q*5.)*5.));c=mix(c,mix(P[5],vec3(1),.5)*(.4+.42*Sun*.6*sh),foam*.55*(1.-Ice));c+=lamps(p,n)*.05;O=vec4(fog(c,p),0.);}`;
const SKY_V = `in vec2 a;out vec2 q;void main(){q=a;gl_Position=vec4(a,1.,1.);}`;
const SKY_F = FRAG + `in vec2 q;out vec4 O;uniform vec3 Cr,Cu,Cf;uniform vec4 Pj;
float cl(vec2 u){return nt(u*2.2)*.5+nt(u*4.7+9.)*.25+nt(u*10.1+3.)*.14+nt(u*21.)*.08+nt(u*43.)*.05;}
float ridge(float a,float s){return nt(vec2(a*s,s*3.))*.6+nt(vec2(a*s*2.7,s*5.))*.27+nt(vec2(a*s*7.,s))*.13;}
void main(){vec3 d=normalize(Cr*(q.x-Pj.z)*Pj.x+Cu*(q.y-Pj.w)*Pj.y+Cf);if(Clip>.5)d.y=-d.y;vec3 c=skyL(d);float s=max(dot(d,L),0.),y=max(d.y,0.);
 vec2 u=d.xz/(d.y+.10)*1.6+vec2(T*.010,T*.004);float k=cl(u*2.4+7.),k2=cl((u+L.xz*.13)*2.4+7.),cv=smoothstep(.50,.72,k);vec3 lit=mix(mix(P[1],P[0],.32)*.86,P[2]*1.25+P[1]*.25,clamp(.5+(k-k2)*5.,0.,1.));lit+=P[2]*pow(s,10.)*.9;
 if(Night<.5)c=mix(c,lit,cv*.82*smoothstep(.0,.16,y));
 if(Night>.5){vec2 g=vec2(atan(d.x,d.z)*150.,d.y*230.);vec2 id=floor(g),f=fract(g)-.5;float h=hs(ivec2(id)),r=length(f+(vec2(hs(ivec2(id)+7),hs(ivec2(id)+31))-.5)*.6);c+=step(.93,h)*smoothstep(.17,.0,r)*(.5+2.6*fract(h*91.))*smoothstep(.02,.3,y);
  float band=exp(-pow(dot(d,normalize(vec3(.75,-.35,.35)))*3.4,2.));c+=band*(vec3(.10,.10,.32)*cl(u*.7+3.)*1.6+vec3(.25,.12,.4)*pow(cl(u*1.3+40.),3.)*1.6)*smoothstep(.0,.35,y);
  vec3 o=normalize(vec3(.46,.36,.82));float R0=.17;vec3 w=d-o*dot(d,o);float r2=length(w)/R0;vec3 X=normalize(cross(vec3(.25,1,.1),o)),Y=cross(o,X);vec2 e=vec2(dot(w,X),dot(w,Y))/R0;
  if(dot(d,o)>0.){float z=sqrt(max(1.-r2*r2,0.));vec3 nn=normalize(X*e.x+Y*e.y-o*z);float lt=max(dot(nn,normalize(vec3(-.75,.35,-.5))),0.),bn=nt(vec2(e.y*17.+nt(e*6.)*2.,3.))*.6+nt(vec2(e.y*41.,8.))*.4;vec3 pl=mix(vec3(.10,.42,.36),vec3(.42,.86,.72),bn)*(lt*1.25+.02)+vec3(.24,.9,.7)*pow(1.-z,3.)*(.15+lt);float disc=smoothstep(1.,.985,r2);
   vec2 rr=vec2(e.x*.94+e.y*.34,(-e.x*.34+e.y*.94)*4.2);float rl=length(rr),rg=smoothstep(1.35,1.40,rl)*smoothstep(2.25,2.18,rl)*(.35+.65*nt(vec2(rl*34.,1.)))*smoothstep(.02,.0,abs(rl-1.86)-.0-.0)*0.+smoothstep(1.35,1.40,rl)*smoothstep(2.25,2.18,rl)*(.25+.75*nt(vec2(rl*30.,1.)))*(1.-smoothstep(.03,.0,abs(rl-1.88)));bool front=(-e.x*.34+e.y*.94)<0.;
   c=mix(c,pl,disc);c+=vec3(.2,.8,.62)*.16*exp(-max(r2-1.,0.)*3.2)*(1.-disc);if(front||disc<.5)c=mix(c,vec3(.62,.86,.86)*.8,rg*.72);}}
 float az=atan(d.x,d.z);for(int i=0;i<3;i++){float f=float(i),h=.115-.028*f+(ridge(az*3.1+f*3.7+Seed,3.+f*2.)-.5)*(.20-.04*f);h=mix(h,floor(h*26.)/26.+.018*smoothstep(.0,.2,fract(h*26.)),.55);float m=smoothstep(.003,-.003,d.y-h);vec3 mt=mix(P[3],P[4],.4)*(.25+.25*Sun*.3);c=mix(c,mix(mt,P[1]*(1.-Night*.45)+P[2]*.3*pow(s,6.),.86-.13*f),m);}
 if(Clip<.5||true)c+=P[2]*(smoothstep(.99935,.99965,s)*mix(26.,9.,Night)+pow(s,900.)*3.)*smoothstep(-.02,.03,d.y);
 O=vec4(c,0.);}`;
const THING_V = `in vec3 a,b;in float k;uniform mat4 M;out vec3 p,n0,q;flat out float m;void main(){q=a;p=(M*vec4(a,1)).xyz;n0=mat3(M)*b;m=k;
#ifdef DARK
gl_Position=SM*vec4(p,1);
#else
gl_Position=VP*vec4(p,1);
#endif
}`;
const PROP_V = `in vec3 a,b;in float k;in vec4 i;in float h;out vec3 p,n0,q;flat out float m;void main(){q=a;float c=cos(i.w),s=sin(i.w),z=i.z;vec3 o=a;o.xz=mat2(c,-s,s,c)*o.xz;n0=b;n0.xz=mat2(c,-s,s,c)*n0.xz;p=vec3(i.x,h-.12*z,i.y)+o*z;m=k;
#ifdef DARK
gl_Position=SM*vec4(p,1);
#else
gl_Position=VP*vec4(p,1);
#endif
}`;
const THING_F = FRAG + `in vec3 p,n0,q;flat in float m;out vec4 O;uniform sampler2D Logo;uniform float Hot;
float line(float x,float w){float f=max(fwidth(x),1e-4);return 1.-smoothstep(w,w+f*1.4,abs(fract(x+.5)-.5));}
void main(){if(Clip>.5&&p.y<WL-.04)discard;vec3 v=p-Cam;float t=length(v);v/=t;vec3 n=normalize(n0);if(dot(n,v)>.12)n=-n;
 vec3 al=vec3(.8),em=vec3(0);float ro=.38,me=0.,sheen=1.;
 if(m<1.5){al=vec3(.80,.83,.88);float s=smoothstep(.085,.075,abs(q.x));if(q.y>.1&&abs(q.x)<.6)al=mix(al,P[6],s);float g=max(line(q.z*1.25+.2,.010),line(q.z*.42+.33,.006));al*=1.-.55*g;if(abs(q.x)>.4&&q.z<-1.2&&q.z>-1.36)al=P[6];ro=.3;}
 else if(m<2.5){al=vec3(.74,.77,.83);float x=abs(q.x);float ln=max(line(q.z*1.5+x*.75,.012),line(x*1.35+.1,.008));al*=1.-.5*ln;if(x>2.3||q.y>.86)al=P[6];else if(x>2.18&&x<2.24)al=vec3(.12);if(q.y<.35&&q.x>1.05&&q.x<1.95){vec2 u=vec2((q.x-1.1)/.8,(q.z+1.42)/.8);if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 lg=texture(Logo,vec2(u.x,1.-u.y));al=mix(al,lg.rgb/max(lg.a,.01),lg.a);}}ro=.34;}
 else if(m<3.5){al=vec3(.12,.13,.16);ro=.34;me=.75;if(q.z<-2.&&length(vec2(abs(q.x)-.66,q.y-.02))<.27)em=vec3(.10,.42,.95)*Hot*1.4;}
 else if(m<4.5){al=vec3(.015,.025,.04);ro=.06;sheen=2.2;}
 else if(m<5.5){float r=length(vec2(abs(q.x)-.66,q.y-.02))/.19;em=mix(vec3(3.4,5.4,7.),vec3(.35,1.7,4.4),r*r)*Hot*1.7;al=vec3(0);}
 else if(m<6.5){al=P[6];ro=.32;}
 else if(m<7.5){al=vec3(.10,.10,.13);ro=.3;me=.6;}
 else if(m<8.5){al=vec3(.30,.29,.34);ro=.36;me=.65;float a=atan(q.y,q.x)*3.8197;if(line(a,.13)>.5&&length(q.xy)>1.3)em=vec3(3.2,.22,.10)*.9;}
 else if(m<9.5){em=mix(vec3(5.5,.55,.22),vec3(8.,3.4,1.8),smoothstep(-.62,-.80,q.z))*1.1;al=vec3(0);}
 else if(m<10.5){al=mix(P[3],P[4],.35+.5*nt(p.xz*3.));if(n.y>.55)al=mix(al,P[5],.7);ro=.9;sheen=.2;}
 else if(m<11.5){al=mix(vec3(.05,.16,.07),vec3(.20,.33,.08),clamp(q.y*.26,0.,1.))*(.8+.5*nt(q.xz*30.+p.xz));if(Seed<2.)al=mix(vec3(.12,.20,.08),vec3(.26,.30,.12),fract(atan(q.x,q.z)*2.9))*1.1;ro=.85;sheen=.3;}
 else if(m<12.5){al=vec3(.14,.08,.05);ro=.9;sheen=.2;}
 else{al=mix(P[4],vec3(1),.35);ro=.12;sheen=1.6;em=Night>.5?mix(P[6],vec3(.3,.7,1.),.25)*(.25+1.5*smoothstep(0.,3.,q.y)):mix(P[0],P[5],.5)*(.08+.22*smoothstep(0.,3.,q.y));}
 float sh=shadow(p,n),df=max(dot(n,L),0.),nv=max(dot(n,-v),.02);vec3 h=normalize(L-v);float nh=max(dot(n,h),0.),a2=ro*ro*ro*ro+1e-4,dn=nh*nh*(a2-1.)+1.,D=min(a2/(3.1416*dn*dn),40.);
 vec3 F0=mix(vec3(.045),al,me),F=F0+(1.-F0)*pow(1.-nv,5.)*(1.-ro*.5);vec3 r=reflect(v,n);vec3 gr=P[5]*(.22+.1*Sun)*(.4+.6*sh),ev=mix(gr,skyL(r),smoothstep(-.18,.12,r.y));
 vec3 c=al*(1.-me)*(P[2]*Sun*df*sh+amb(n)*1.15+lamps(p,n)+P[1]*.20*max(dot(n,normalize(vec3(-L.x,.5,-L.z))),0.))+P[2]*Sun*df*sh*D*F*.55*sheen+ev*F*sheen*(1.-ro*.45)+lamps(p,n)*F*.6+em;
 c+=P[1]*pow(1.-nv,4.)*.30*(1.-me*.5)*min(sheen,1.);O=vec4(m>9.5?fog(c,p):mix(c,fog(c,p),.8),Mask);}`;
// Everything made of light and smoke: engine flames, shots, explosions, sparks and dust. One square for each piece.
const LIGHT_V = `in vec2 a;in vec3 iA,iB;in vec4 iC,iD;uniform vec3 Cr,Cu;out vec2 q;flat out vec4 C,D;void main(){q=a;C=iC;D=iD;vec3 w=iB-iA;float l=length(w);vec3 o;if(l<.001){float s=sin(iD.w),c=cos(iD.w);vec2 r=mat2(c,-s,s,c)*a;o=iA+(Cr*r.x+Cu*r.y)*iD.x;}else{vec3 d=w/l,m=mix(iA,iB,a.x*.5+.5),sd=normalize(cross(d,m-Cam));o=m+sd*a.y*iD.x+d*a.x*iD.x*.6;}gl_Position=VP*vec4(o,1);}`;
const LIGHT_F = FRAG + `in vec2 q;flat in vec4 C,D;out vec4 O;
vec3 fire(float x){return mix(mix(vec3(.10,.035,.03),vec3(2.6,.42,.05),smoothstep(.12,.46,x)),vec3(5.5,3.4,1.5),smoothstep(.45,.95,x));}
void main(){float k=D.y,r=length(q);vec3 c;float a=0.;
 if(k<.5){float g=max(1.-r,0.);c=C.rgb*(g*g*g*.7+pow(g,9.)*2.);}
 else if(k<1.5){float y=abs(q.y),x=1.-smoothstep(.72,1.,abs(q.x));c=(C.rgb*exp(-y*y*9.)+vec3(1.4)*max(max(C.r,C.g),C.b)*.55*exp(-y*y*70.))*x*(1.-smoothstep(.75,1.,y));}
 else if(k<2.5){float x=clamp(q.x*.5+.5,0.,1.),w=mix(1.,.28,pow(x,.7)),y=abs(q.y)/w;float n=nt(vec2(x*6.-T*70.,q.y*5.+D.z*40.));float i=exp(-y*y*3.4)*pow(1.-x,1.35)*(.75+.5*n);c=C.rgb*i+vec3(1.6,2.3,3.)*exp(-y*y*16.)*pow(1.-x,3.)*C.a;a=clamp(i*1.6,0.,1.)*D.w;O=vec4(min(c,vec3(40)),a);return;}
 else if(k<3.5){float age=D.z,s=C.g*60.;vec2 u=q*1.7;float n=nt(u*2.+s+vec2(0,-age*1.4))*.5+nt(u*4.6+s*1.7-age*2.)*.28+nt(u*10.+s)*.15+nt(u*22.+s)*.07;float den=smoothstep(.0,.42,n*1.35-r*1.02+.12)*(1.-smoothstep(.78,1.,r));float heat=clamp(n*1.55-r*.72-age*.62+.16,0.,1.);float al=den*exp(-age*1.05)*C.a;vec3 smoke=mix(P[1]*.42,P[3]*.30,.5)*(.5+.5*n)+P[2]*.10*smoothstep(-.6,.8,dot(normalize(vec3(q,.4)),vec3(L.x,L.y+.3,.4)));c=mix(fire(heat)*C.r,smoke,smoothstep(.45,1.35,age+.35*(1.-heat)))*al;a=al*smoothstep(.0,.35,age);}
 else if(k<4.5){float w=D.z,e=abs(r-(1.-w))/w;c=C.rgb*exp(-e*e*3.5)*(1.-smoothstep(.96,1.,r));}
 else{float g=max(1.-r,0.);c=C.rgb*g*g;a=g*g*C.a;}
 O=vec4(min(c,vec3(40)),a);}`;
const POST_V = `#version 300 es
in vec2 a;out vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0,1);}`;
const POST = `#version 300 es
precision highp float;in vec2 u;out vec4 O;uniform sampler2D S,B,G;uniform vec2 Px;uniform vec4 K;`;
const DOWN_F = POST + `vec3 s(vec2 o){return texture(S,u+o*Px).rgb;}void main(){vec3 c=s(vec2(0))*.125+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;if(K.x>.5){float m=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.6,m)*.9+.02;c=min(c,vec3(14));}O=vec4(c,1);}`;
const UP_F = POST + `vec3 s(vec2 o){return texture(S,u+o*Px*1.1).rgb;}void main(){O=vec4((s(vec2(0))*4.+(s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*2.+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))/16.*K.x,1);}`;
const RAYS_F = POST + `uniform float As;void main(){vec2 d=(K.xy-u)*(K.w>.5?1./16.:1./256.);vec3 c=vec3(0);vec2 p=u;for(int i=0;i<16;i++){vec3 s=min(texture(S,p).rgb,vec3(20));if(K.w>.5){float m=max(s.r,max(s.g,s.b));s*=smoothstep(1.2,5.,m)*smoothstep(.42,.05,length((p-K.xy)*vec2(As,1)))*(1.-.6*float(i)/16.);}c+=s;p+=d;}O=vec4(c/16.*K.z,1);}`;
// Edges are made smooth here once more, in the colors of the screen: four samples of very bright light next to something dark still look like steps.
const LAST_F = POST + `uniform vec4 Q;uniform vec2 Mid;vec3 en(vec3 c){c=max(c,0.)*Q.x;return sqrt(c/(c+.35));}vec3 de(vec3 y){y=min(y*y,vec3(.9985));return .35*y/(1.-y)/Q.x;}float br(vec3 y){return dot(y,vec3(.3,.59,.11));}float lq(vec3 c){float l=max(br(c),0.)*Q.x;return sqrt(l/(l+.35));}
vec3 edge(vec4 x,inout float m){vec4 a=texture(S,u+vec2(Px.x,0)),b=texture(S,u-vec2(Px.x,0)),t=texture(S,u+vec2(0,Px.y)),l=texture(S,u-vec2(0,Px.y));vec2 g=min(vec2(a.a,t.a),1.)-min(vec2(b.a,l.a),1.);
 if(dot(g,g)>.09){g=normalize(g)*1.5*Px;vec4 s=texture(S,u+g),o=texture(S,u-g);float p=min(s.a,1.),q=min(o.a,1.),h=clamp((m-q)/max(p-q,.01),0.,1.);if(Q.z>.5){m*=m;return s.rgb;}return de(mix(en(o.rgb),en(s.rgb),h));}
 float c=lq(x.rgb),A=lq(a.rgb),B=lq(b.rgb),T=lq(t.rgb),L=lq(l.rgb),lo=min(c,min(min(A,B),min(T,L))),hi=max(c,max(max(A,B),max(T,L))),k=smoothstep(.10,.24,hi-lo);if(k<=0.)return x.rgb;
 vec3 y=en(x.rgb);vec2 w=vec2(L-T,A-B);w=clamp(w/(min(abs(w.x),abs(w.y))+.03),-6.,6.)*Px;vec3 n=.5*(en(texture(S,u-w*.1667).rgb)+en(texture(S,u+w*.1667).rgb)),f=n*.5+.25*(en(texture(S,u-w*.5).rgb)+en(texture(S,u+w*.5).rgb));float z=br(f);return de(mix(y,z<lo||z>hi?n:f,k));}
void main(){vec2 d=u-Mid,e=d*vec2(Q.w,1);float r=length(e);vec4 x=texture(S,u);float m=clamp(x.a,0.,1.);vec3 c=edge(x,m);float f=smoothstep(.62,1.3,r)*K.x;if(f>.002){vec3 s=c;for(int i=1;i<7;i++)s+=texture(S,u-d*f*float(i)*.011).rgb;c=mix(c,s/7.,smoothstep(.0,.3,f));}
 c+=texture(B,u).rgb*K.y+texture(G,u).rgb*K.z;c*=Q.x;c*=1.-.34*pow(length((u-.5)*vec2(1.05,1.)),2.2)*2.;
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,Q.y);c=mix(c,c*c*(3.-2.*c),.28);
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.;if(Q.z<.5)m=1.;O=vec4(c*m,m);}`;

window.FALERA_WORLDS = WORLDS;
/* shared: several pictures of different sizes take turns on this canvas. Then it only grows, and world.copy() takes the picture out of it. */
window.makeWorld = function (canvas, { logo = '', samples = 4, strict = false, shared = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: strict });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  /* Programs. They are compiled together, and nothing waits for one before the next has started. */
  const programs = {}, dark = `out vec4 O;void main(){O=vec4(1);}`;
  function program(name, v, f, attributes, isDark) {
    const p = gl.createProgram(), add = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); return s; };
    const parts = [add(gl.VERTEX_SHADER, v), add(gl.FRAGMENT_SHADER, f)]; attributes.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); programs[name] = { p, parts, at: {}, name };
  }
  const D = c => HEAD + '#define DARK\n' + c, seen = `in vec3 p,nv;`, thing = `in vec3 p,n0,q;flat in float m;`;
  program('land', HEAD + LAND_V, LAND_F, ['a']); program('landDark', D(LAND_V), HEAD + seen + dark, ['a']);
  program('arch', HEAD + ARCH_V, LAND_F, ['a']); program('archDark', D(ARCH_V), HEAD + seen + dark, ['a']);
  program('water', HEAD + WATER_V, WATER_F, ['a']); program('sky', HEAD + SKY_V, SKY_F, ['a']);
  program('thing', HEAD + THING_V, THING_F, ['a', 'b', 'k']); program('thingDark', D(THING_V), HEAD + thing + dark, ['a', 'b', 'k']);
  program('prop', HEAD + PROP_V, THING_F, ['a', 'b', 'k', 'i', 'h']); program('propDark', D(PROP_V), HEAD + thing + dark, ['a', 'b', 'k', 'i', 'h']);
  program('light', HEAD + LIGHT_V, LIGHT_F, ['a', 'iA', 'iB', 'iC', 'iD']);
  program('down', POST_V, DOWN_F, ['a']); program('up', POST_V, UP_F, ['a']); program('rays', POST_V, RAYS_F, ['a']); program('last', POST_V, LAST_F, ['a']);
  const compiled = () => !parallel || Object.values(programs).every(x => gl.getProgramParameter(x.p, parallel.COMPLETION_STATUS_KHR));
  let checked = false;
  function check() { for (const { p, parts, name } of Object.values(programs)) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(name + ': ' + parts.map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p)); checked = true; }
  let on; const use = name => { on = programs[name]; gl.useProgram(on.p); return on; };
  const u = name => name in on.at ? on.at[name] : on.at[name] = gl.getUniformLocation(on.p, name);
  /* Shapes on the graphics card */
  const buffer = (data, how = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, how); return b; };
  function bind(b, sizes, stride, first = 0, each = 0) { gl.bindBuffer(gl.ARRAY_BUFFER, b); let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(first + i, each); o += n; }); }
  const vao = make => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const r = make(); gl.bindVertexArray(null); return { v, ...r }; };
  function grid(w, h, x0 = 0, x1 = 1, tall = h) { return vao(() => { const v = new Float32Array((w + 1) * (h + 1) * 2), n = new Uint32Array(w * h * 6); let o = 0; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { v[o++] = mix(x0, x1, i / w); v[o++] = j / h * tall; } o = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * (w + 1) + i; n[o++] = k; n[o++] = k + 1; n[o++] = k + w + 1; n[o++] = k + 1; n[o++] = k + w + 2; n[o++] = k + w + 1; } bind(buffer(v), [2], 2); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, n, gl.STATIC_DRAW); return { n: n.length }; }); }
  const near = grid(232, 150, -1, 1), middle = grid(232, 90, -1, 1), distant = grid(160, 60, -1, 1), coarse = grid(150, 100, -1, 1), bridge = grid(48, 20, 0, 1, 1), lake = grid(8, 120, -1, 1), screen = vao(() => { bind(buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), [2], 2); return {}; });
  const solid = data => vao(() => { bind(buffer(data), [3, 3, 1], 7); return { n: data.length / 7 }; });
  const ship = solid(shipShape()), drone = solid(droneShape()), props = {}, propList = buffer(new Float32Array(5 * 900), gl.DYNAMIC_DRAW);
  for (const [name, data] of Object.entries(propShapes())) props[name] = vao(() => { bind(buffer(data), [3, 3, 1], 7); bind(propList, [4, 1], 5, 3, 1); return { n: data.length / 7 }; });
  const MANY = 900, lights = new Float32Array(MANY * 14), lightList = buffer(lights, gl.DYNAMIC_DRAW), sprite = vao(() => { bind(buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), [2], 2); bind(lightList, [3, 3, 4, 4], 14, 1, 1); return {}; });
  /* Pictures */
  const texture = (inner, format, type, w, h, data, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t; };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const noise = texture(gl.R8, gl.RED, gl.UNSIGNED_BYTE, 256, 256, lattice, gl.LINEAR, gl.REPEAT, true); const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const mark = texture(gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, 1, 1, new Uint8Array(4));
  if (logo) { const image = new Image(); image.onload = () => { gl.bindTexture(gl.TEXTURE_2D, mark); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); } catch {} gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }; image.src = logo; }
  const SHADE = 2048, shadeMap = texture(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, SHADE, SHADE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadeBox = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadeBox); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadeMap, 0); gl.drawBuffers([gl.NONE]);
  const smooth = Math.min(samples, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])));
  let W = 0, H = 0, boxes = null; const rooms = []; // one workspace for every size that is in use, the last one first: making a new one takes a tenth of a second
  const target = (w, h, depth) => { const t = texture(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, w, h, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d; if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { t, f, d, w, h }; };
  const drop = b => { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); if (b.d) gl.deleteRenderbuffer(b.d); };
  const empty = room => { for (const b of [room.flat, room.mirror, room.rays, room.rays2, ...room.bloom]) drop(b); gl.deleteFramebuffer(room.main); gl.deleteRenderbuffer(room.color); gl.deleteRenderbuffer(room.depth); };
  function size(w, h) {
    if (w === W && h === H) return; W = w; H = h; if (!shared || canvas.width < w) canvas.width = w; if (!shared || canvas.height < h) canvas.height = h;
    const old = rooms.findIndex(room => room.w === w && room.h === h); if (old >= 0) { boxes = rooms.splice(old, 1)[0]; rooms.unshift(boxes); return; }
    while (rooms.length >= (shared ? 4 : 1)) empty(rooms.pop());
    const main = gl.createFramebuffer(), color = gl.createRenderbuffer(), depth = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, main);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smooth, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smooth, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    const bloom = []; for (let i = 0, x = w >> 1, y = h >> 1; i < 6 && x > 8 && y > 8; i++, x >>= 1, y >>= 1) bloom.push(target(x, y));
    boxes = { main, color, depth, flat: target(w, h), mirror: target(Math.max(2, w >> 1), Math.max(2, h >> 1), true), rays: target(Math.max(2, w >> 2), Math.max(2, h >> 2)), rays2: target(Math.max(2, w >> 2), Math.max(2, h >> 2)), bloom, w, h }; rooms.unshift(boxes);
  }
  /* The world that is on, and the same ground worked out here, for the ship and the camera */
  let world = WORLDS.canyon, id = 'canyon';
  const cx = z => Math.sin(z * .0105 + world.seed) * 26 + Math.sin(z * .023) * 9;
  const mul = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function look(cam, aspect, shift) { // the camera as a matrix. x goes right, y up, z into the screen
    const f = unit(cam.f), r = unit(cross([Math.sin(cam.roll || 0), Math.cos(cam.roll || 0), 0], f)), t = cross(f, r), F = cam.zoom, a = (900 + .3) / (900 - .3), b = -2 * 900 * .3 / (900 - .3);
    const rows = [r.map((x, i) => x * F / aspect + shift[0] * f[i]), t.map((x, i) => x * F + shift[1] * f[i]), f.map(x => x * a), f], m = new Float32Array(16);
    rows.forEach((row, j) => { for (let i = 0; i < 3; i++) m[i * 4 + j] = row[i]; m[12 + j] = -dot(row, cam.p) + (j === 2 ? b : 0); });
    return { m, r, t, f, pj: [aspect / F, 1 / F, shift[0], shift[1]] };
  }
  const flipped = m => { const o = Float32Array.from(m); for (let j = 0; j < 4; j++) { o[4 + j] = -m[4 + j]; o[12 + j] = m[12 + j] - 2 * m[4 + j]; } return o; }; // seen in the water, which lies at -1
  /* Pose of the ship as a matrix */
  const pose = s => { const f = unit([Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch)]), r0 = unit(cross([0, 1, 0], f)), u0 = cross(f, r0), c = Math.cos(s.bank), n = Math.sin(s.bank), r = r0.map((x, i) => x * c - u0[i] * n), t = u0.map((x, i) => x * c + r0[i] * n), k = s.size || 1; return new Float32Array([...r.map(x => x * k), 0, ...t.map(x => x * k), 0, ...f.map(x => x * k), 0, s.x, s.y, s.z, 1]); };
  let count = 0;
  const spark = (a, b, r, g, bl, al, w, kind, z = 0, q = 0) => { if (count >= MANY) return; lights.set([a[0], a[1], a[2], b[0], b[1], b[2], r, g, bl, al, w, kind, z, q], count++ * 14); };
  // The ground's height, the same as ter() on the graphics card
  const fb = (x, y) => { let a = .5, s = 0; for (let i = 0; i < 4; i++) { s += a * ns(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 7.1; a *= .5; } return s; }, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  function ground(x, z) {
    const dx = x - cx(z), d = Math.abs(dx) + (ns(x * .045, z * .045) - .5) * 12, w = step(14, 25, d); let m = w * (15 + 20 * ns(x * .017 + 3, z * .017 + 3)); m += step(42, 62, d) * 18 * ns(x * .02 + 9, z * .02 + 9); m += 24 * step(.58, .72, ns(x * .031 + 20, z * .031 + 20)) * step(25, 36, d);
    const k = m / 5.5; m = mix(m, (Math.floor(k) + step(.55, 1, k - Math.floor(k))) * 5.5, .8); const r = (dx - Math.sin(z * .017 + world.seed * 2) * 5 - Math.sin(z * .041) * 2) / world.wet; return m + fb(x * .11, z * .11) * 2.3 * (.25 + w) - 1.2 + world.low - 2.2 * Math.exp(-r * r) * (1 - w);
  }
  let propCell = null, propCount = {}; const cells = new Map();
  function garden(c) { // cactuses, trees, crystals and stones, always at the same places
    const key = id + c; if (cells.has(key)) return cells.get(key); const lists = [[], []];
    for (let k = 0; k < 7; k++) {
      const h = n => hash(c * 97 + k * 13 + n * 7919 + (world.seed * 100 | 0)); if (h(1) > (k < 4 ? .62 : .5)) continue; const side = h(2) < .5 ? -1 : 1, first = h(3) < (k < 4 ? .55 : .72) ? 0 : 1, high = k >= 4;
      const z = (c + h(5)) * 6, x = cx(z) + side * (high ? 27 + h(4) * 30 : 9 + h(4) * 8), y = ground(x, z), slope = Math.max(Math.abs(ground(x + 1, z) - ground(x - 1, z)), Math.abs(ground(x, z + 1) - ground(x, z - 1))); if (y < -1.05 || slope > (first ? 1.5 : 1.1)) continue;
      lists[first].push(x, z, first ? .35 + h(6) ** 3 * 1.9 : (high ? 1 : .55) + h(6) * .9, h(7) * 6.28, y);
    }
    if (cells.size > 900) cells.clear(); cells.set(key, lists); return lists;
  }
  function plant(z, way) {
    const cell = Math.floor(z / 6), key = id + cell + way; if (key === propCell) return; propCell = key; const lists = [[], []];
    for (let i = -4; i < 60; i++) { const [a, b] = garden(cell + i * way); lists[0].push(...a); lists[1].push(...b); }
    const data = new Float32Array(lists.flat().slice(0, 4500)); gl.bindBuffer(gl.ARRAY_BUFFER, propList); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); let o = 0; propCount = {}; world.props.forEach((n, i) => { propCount[n] = [o, lists[i].length / 5]; o += lists[i].length / 5; });
  }
  const bridges = z => { const out = []; for (let k = Math.floor((z - (way > 0 ? 200 : 520)) / 250); k * 250 < z + (way > 0 ? 520 : 200); k++) { const at = k * 250 + 130 + hash(k * 31 + 5) * 90; if ((way > 0 ? at > z - 14 - aside * 60 : at < z + 14 + aside * 60) && hash(k + 900) < .8) out.push([at, 25 + hash(k) * 5, 19 + hash(k + 50) * 7, (hash(k + 70) - .5) * 26]); } return way > 0 ? out.slice(0, 3) : out.slice(-3); };
  const wave = (t, a, b) => Math.sin(t * a) * Math.sin(t * b + 1);
  function glowAll(s, eye) { // everything that shines, from the state alone
    count = 0; const t = s.t, m = s.m, hot = s.hot ?? 1, lamp = [], acc = world.p.slice(18, 21), sun = world.p.slice(6, 9);
    for (const b of s.booms) {
      const a = t - b.t; if (a < 0 || a > 3) continue; const big = b.big || 1, e = [b.x, b.y, b.z + b.v * (1 - Math.exp(-a * .55)) / .55], r = n => hash(b.id * 131 + n);
      if (a < .5) { const f = Math.exp(-a * 9); spark(e, e, 7 * f, 4 * f, 1.9 * f, 0, 13 * big, 0); }
      const grow = 1 - Math.exp(-a * 3.6);
      for (let i = 0; i < 13; i++) { const d = unit([r(i) - .5, r(i + 20) - .42, r(i + 40) - .5]), k = (1.1 + r(i + 60) * 3.2) * grow * big, p = [e[0] + d[0] * k, e[1] + d[1] * k + a * .9, e[2] + d[2] * k]; spark(p, p, 1.15, r(i + 80), 0, .92, (1 + 3.1 * grow) * big * (.7 + r(i + 100) * .6), 3, a * (.85 + r(i + 120) * .4), r(i + 140) * 6 + a * (r(i + 160) - .5)); }
      for (let i = 0; i < 26; i++) { const d = unit([r(i + 200) - .5, r(i + 230) - .3, r(i + 260) - .5]), v = (10 + 22 * r(i + 290)) * big, go = q => { const k = v * (1 - Math.exp(-q * 1.9)) / 1.9; return [e[0] + d[0] * k, e[1] + d[1] * k - 5 * q * q, e[2] + d[2] * k]; }, f = Math.exp(-a * (1.6 + r(i + 320))) * 5; if (f > .05) spark(go(a), go(Math.max(0, a - .05)), f, f * .42, f * .1, 0, .13 * big, 1); }
      if (a < .6) { const k = a / .6; spark(e, e, 1.1 * (1 - k) ** 2, .62 * (1 - k) ** 2, .3 * (1 - k) ** 2, 0, (2 + 13 * Math.sqrt(k)) * big, 4, .07); }
      lamp.push([e, 90 * Math.exp(-a * 4.2) * big, [1, .42, .12], .05]);
    }
    for (const b of s.bolts) { const a = (t - b.t) / b.long; if (a < 0 || a > 1) continue; const p = i => mix(b.a[i], b.b[i], a), d = unit([b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]]), h = [p(0), p(1), p(2)], e = h.map((x, i) => x - d[i] * 5); spark(e, h, acc[0] * 7 + .6, acc[1] * 7 + .6, acc[2] * 7 + .6, 0, .24, 1); if (a < .3) { const q = [b.a[0], b.a[1], b.a[2] + (s.z - b.z)], f = 1 - a / .3; spark(q, q, (acc[0] + .2) * 5 * f, (acc[1] + .2) * 5 * f, (acc[2] + .2) * 5 * f, 0, .7, 0); } if (lamp.length < 3) lamp.push([h, 9, acc, .12]); }
    for (const d of s.drones) { const q = [d.x, d.y, d.z - .8]; spark(q, q, 2.6, .3, .12, 0, 1.9, 0); if (d.hit && t - d.hit < .16) { const f = 1 - (t - d.hit) / .16; spark(q, q, 5 * f, 3.4 * f, 2 * f, 0, 2.6, 0); } }
    const speed = s.speed / 42, dust = s.dust ?? 1; for (let i = 0; i < 130 * dust; i++) { const far = 96, z = eye[2] + ((hash(i * 7) * far - eye[2]) % far + far) % far, x = cx(z) + (hash(i * 7 + 1) - .5) * 38, y = -.6 + hash(i * 7 + 2) ** 1.4 * 17 + Math.sin(t + i) * .3, near = Math.min(1, (z - eye[2]) / 7), f = .34 * near * (1 - (z - eye[2]) / far); if (f > .01) spark([x, y, z], [x, y, z + .06 + .5 * speed], sun[0] * f * 1.5 + .02, sun[1] * f * 1.5 + .02, sun[2] * f * 1.5 + .02, 0, .035 + hash(i * 7 + 3) * .035, 1); }
    const tail = s.trail || []; for (const side of [-1, 1]) for (let i = 1; i < tail.length; i++) { const a = tail[i - 1], b = tail[i], f = (i / tail.length) ** 1.5 * a.force; if (f > .02) { const q = mul(a.m, 3 * side, -.16, -1.9), w = mul(b.m, 3 * side, -.16, -1.9); spark(q, w, .5 * f, .55 * f, .62 * f, 0, .05 + .05 * (1 - i / tail.length), 1); } }
    const low = clamp((3.4 - s.y) / 2.4) * speed; if (low > 0 && s.ship !== false && ground(s.x, s.z) < -1.02) { const pale = world.p.slice(3, 6).map(x => .35 + x * .4); for (let i = 0; i < 90; i++) { const q = t * 2.3 + hash(i * 3), age = q % 1, side = i % 2 ? 1 : -1, n = Math.floor(q) * 97 + i, z = s.z - .4 - age * 8, x = cx(z) - cx(s.z) + s.x + side * (.66 + age * 1.7 * (.35 + hash(n))), y = -1 + (hash(n + 7) ** 1.6 * 2.6 + .25) * low * Math.sin(Math.min(1, age * 1.2) * 3.1416), f = low * (1 - age) ** 1.4 * Math.min(1, age * 8); spark([x, y, z], [x, y, z], pale[0] * f * .3, pale[1] * f * .3, pale[2] * f * .3, f * .26, .1 + age * (.35 + hash(n + 3) * .5), 5); } }
    const back = count; if (s.ship !== false) for (const side of [-1, 1]) { const long = (1.7 + 1.5 * (hot - 1) + .16 * wave(t, 47, 31 + side)) * hot, a = mul(m, .66 * side, .02, -2.16), b = mul(m, .66 * side, .02, -2.16 - long); spark(a, b, .20 * hot, .80 * hot, 2.1 * hot, .8 * hot, .27, 2, side * .3 + .5, 1); }
    const flames = count; if (s.ship !== false) for (const side of [-1, 1]) { const a = mul(m, .66 * side, .02, -2.3); spark(a, a, .16 * hot, .62 * hot, 1.6 * hot, 0, .95 + .08 * wave(t, 53, 37), 0); }
    const q = mul(m, 0, -.2, -3.6); lamp.unshift([q, 7.5 * hot, [.16, .62, 1.5], .16]); gl.bindBuffer(gl.ARRAY_BUFFER, lightList); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lights.subarray(0, count * 14));
    lamp.sort((a, b) => b[1] - a[1]); return { back, flames, lamp: lamp.slice(0, 5) };
  }
  let way = 1, aside = 0; const shadeM = new Float32Array(16);
  function shade(z) { // the sun's own camera, moved in whole steps so that shadows don't shiver
    const L = world.sun, X = unit(cross([0, 1, 0], L)), Y = cross(L, X), c = [(cx(z + way * 20) + cx(z + way * 90)) / 2, 9, z + way * 62], half = [72, 46, 150], s = [X, Y, L.map(x => -x)];
    s.forEach((row, j) => { let k = dot(row, c); if (j < 2) { const g = half[j] * 2 / SHADE; k = Math.round(k / g) * g; } for (let i = 0; i < 3; i++) shadeM[i * 4 + j] = row[i] / half[j]; shadeM[12 + j] = -k / half[j]; }); shadeM[15] = 1; return shadeM;
  }
  const options = { mirror: true, shade: true, rays: true };
  function common(s, vp, eye, lamps, clip) {
    gl.uniform1i(u('N'), 0); gl.uniform1i(u('Sh'), 1); gl.uniform1i(u('Re'), 2); gl.uniform1i(u('Logo'), 3); gl.uniform3fv(u('P'), world.p); gl.uniform3fv(u('L'), world.sun); gl.uniform3fv(u('Cam'), eye);
    for (const [n, v] of [['Seed', world.seed], ['Night', world.night || 0], ['T', s.t % 1000], ['Wet', world.wet], ['Low', world.low], ['Fog', s.alone ? 0 : world.fog], ['Mist', s.alone ? 0 : world.mist], ['Sun', world.power], ['Bn', world.bounce ?? 1], ['ShOn', options.shade && !s.alone ? 1 : 0], ['Clip', clip ? 1 : 0], ['Mask', 0], ['Hot', s.hot ?? 1], ['Ice', id === 'frost' ? 1 : 0], ['ReOn', options.mirror ? 1 : 0]]) gl.uniform1f(u(n), v);
    gl.uniformMatrix4fv(u('VP'), false, vp); gl.uniformMatrix4fv(u('SM'), false, shadeM);
    if (lamps && u('Li')) { const a = new Float32Array(20), b = new Float32Array(15); lamps.forEach(([p, k, c, w], i) => { a.set([...p, w], i * 4); b.set(c.map(x => x * k), i * 3); }); gl.uniform4fv(u('Li'), a); gl.uniform3fv(u('Lc'), b); }
  }
  const strip = (g, z, step, soft) => { gl.uniform3f(u('G'), z, step, soft); gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); };
  function solids(s, vp, eye, lamps, kind) { // kind: 'Dark' for the shadows, 'mirror' for the water, '' for the picture
    const isDark = kind === 'Dark', end = isDark ? 'Dark' : '', clip = kind === 'mirror', z0 = Math.floor((eye[2] - way * aside * 60) / 6) * 6 - way * 6, set = name => { use(name + end); common(s, vp, eye, lamps, clip); };
    set('thing'); gl.bindVertexArray(ship.v); if (s.ship !== false) { gl.uniform1f(u('Mask'), 1); gl.uniformMatrix4fv(u('M'), false, s.m); gl.drawArrays(gl.TRIANGLES, 0, ship.n); gl.uniform1f(u('Mask'), 0); }
    if (s.alone) return; gl.bindVertexArray(drone.v); for (const d of s.drones) { const c = Math.cos(d.turn), n = Math.sin(d.turn), k = d.size ?? 1, l = d.lean || 0, cl = Math.cos(l), sl = Math.sin(l); gl.uniformMatrix4fv(u('M'), false, [c * k * cl, n * k, -c * k * sl, 0, -n * k * cl, c * k, n * k * sl, 0, sl * k, 0, cl * k, 0, d.x, d.y, d.z, 1]); gl.drawArrays(gl.TRIANGLES, 0, drone.n); }
    set('land'); if (clip) { strip(coarse, z0, 1.5 * way, .4); strip(distant, z0 + 150 * way, 6 * way, 1.6); } else { strip(near, z0, .8 * way, .28); strip(isDark ? coarse : middle, z0 + 120 * way, (isDark ? 1.2 : 2) * way, .8); if (!isDark) strip(distant, z0 + 300 * way, 6 * way, 1.8); }
    set('arch'); gl.bindVertexArray(bridge.v); for (const b of bridges(eye[2])) { gl.uniform4fv(u('G'), b); gl.drawElements(gl.TRIANGLES, bridge.n, gl.UNSIGNED_INT, 0); }
    set('prop'); for (const [name, [from, many]] of Object.entries(propCount)) { if (!many) continue; const g = props[name]; gl.bindVertexArray(g.v); gl.bindBuffer(gl.ARRAY_BUFFER, propList); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 20, from * 20); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 20, from * 20 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, g.n, many); }
  }
  function sky(s, vp, eye, view, clip) { use('sky'); common(s, vp, eye, null, clip); gl.uniform3fv(u('Cr'), view.r); gl.uniform3fv(u('Cu'), view.t); gl.uniform3fv(u('Cf'), view.f); gl.uniform4fv(u('Pj'), view.pj); gl.bindVertexArray(screen.v); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function shine(s, vp, eye, view, list, clip) {
    use('light'); common(s, vp, eye, null, clip); gl.uniform3fv(u('Cr'), view.r); gl.uniform3fv(u('Cu'), clip ? view.t.map((x, i) => i === 1 ? x : -x) : view.t); gl.bindVertexArray(sprite.v); gl.bindBuffer(gl.ARRAY_BUFFER, lightList); gl.enable(gl.BLEND); gl.depthMask(false);
    const from = k => [3, 3, 4, 4].reduce((o, n, i) => { gl.vertexAttribPointer(1 + i, n, gl.FLOAT, false, 56, (k * 14 + o) * 4); return o + n; }, 0);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); from(0); if (list.back) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.back);
    if (count > list.back) { gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); from(list.back); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count - list.back); }
    gl.disable(gl.BLEND); gl.depthMask(true);
  }
  const put = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = (name, to, inputs, k) => { use(name); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); inputs.forEach((t, i) => { put(4 + i, t); gl.uniform1i(u('SBG'[i]), 4 + i); }); if (k) gl.uniform4fv(u('K'), k); gl.bindVertexArray(screen.v); };
  /* One picture. s: the state (flight.js makes them). s.alone: the ship and its light on an empty picture, and nothing of the world. view: { w, h, shift: [x, y], front: draws the ship alone, for words behind it, apart: is called when the ship alone is on the canvas, blur, dim } */
  function draw(s, view = {}) {
    if (!checked) { if (!compiled()) return false; check(); }
    size(Math.max(16, Math.round(view.w || canvas.width)), Math.max(16, Math.round(view.h || canvas.height)));
    const shift = view.shift || [0, 0], cam = look(view.zoom ? { ...s.cam, zoom: s.cam.zoom * view.zoom } : s.cam, W / H, shift), eye = s.cam.p; s.m = pose(s); way = cam.f[2] < -.05 ? -1 : 1; { const edge = [-1, 1].map(x => { const k = (x - shift[0]) * cam.pj[0], d = cam.f.map((f, i) => f + cam.r[i] * k); return way * d[2] / Math.hypot(...d); }); aside = Math.max(clamp((.75 - Math.abs(cam.f[2])) / .5), clamp((.25 - Math.min(...edge)) / .5)); } if (!s.alone) plant(eye[2] - way * aside * 60, way); const list = glowAll(s, eye); shade(eye[2] - way * aside * 40);
    put(0, noise); put(3, mark); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    if (options.shade && !s.alone) { put(1, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shadeBox); gl.viewport(0, 0, SHADE, SHADE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); solids(s, cam.m, eye, null, 'Dark'); gl.disable(gl.POLYGON_OFFSET_FILL); } put(1, shadeMap);
    if (options.mirror && !s.alone) { put(2, null); gl.bindFramebuffer(gl.FRAMEBUFFER, boxes.mirror.f); gl.viewport(0, 0, boxes.mirror.w, boxes.mirror.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const m = flipped(cam.m); solids(s, m, eye, list.lamp, 'mirror'); sky(s, m, eye, cam, true); shine(s, m, eye, cam, list, true); } put(2, boxes.mirror.t);
    gl.bindFramebuffer(gl.FRAMEBUFFER, boxes.main); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    solids(s, cam.m, eye, list.lamp, ''); if (!s.alone) { use('water'); common(s, cam.m, eye, list.lamp, false); gl.uniform2f(u('R'), W, H); gl.uniform3f(u('G'), Math.floor((eye[2] - way * aside * 60) / 6) * 6 - way * 6, 3 * way, 0); gl.bindVertexArray(lake.v); gl.drawElements(gl.TRIANGLES, lake.n, gl.UNSIGNED_INT, 0);
    sky(s, cam.m, eye, cam, false); } shine(s, cam.m, eye, cam, list, false);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, boxes.main); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, boxes.flat.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    /* Light that spreads, rays from the sun, and the finish */
    gl.disable(gl.DEPTH_TEST); const b = boxes.bloom;
    b.forEach((to, i) => { const from = i ? b[i - 1] : boxes.flat; pass('down', to, [from.t], [i ? 0 : 1, 0, 0, 0]); gl.uniform2f(u('Px'), 1 / from.w, 1 / from.h); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = b.length - 1; i > 0; i--) { pass('up', b[i - 1], [b[i].t], [.86, 0, 0, 0]); gl.uniform2f(u('Px'), 1 / b[i].w, 1 / b[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    const far = mul(cam.m, eye[0] + world.sun[0] * 500, eye[1] + world.sun[1] * 500, eye[2] + world.sun[2] * 500), sx = far[0] / far[3] * .5 + .5, sy = far[1] / far[3] * .5 + .5, seen = options.rays && !s.alone && far[3] > 0 ? clamp(1.35 - Math.hypot(sx - .5, sy - .5) * .9) : 0;
    if (seen > 0) { pass('rays', boxes.rays2, [b[1].t], [sx, sy, 1, 1]); gl.uniform1f(u('As'), W / H); gl.drawArrays(gl.TRIANGLES, 0, 3); pass('rays', boxes.rays, [boxes.rays2.t], [sx, sy, 1, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const finish = front => { pass('last', null, [boxes.flat.t, b[0].t, boxes.rays.t], [(s.rush ?? .5) * (view.still ? 0 : 1), .05, seen * (world.night ? .16 : .36), 0]); gl.uniform4f(u('Q'), world.expo * (view.light ?? 1), view.rich ?? world.rich ?? 1.04, front ? 1 : 0, W / H); gl.uniform2f(u('Mid'), .5 + shift[0] * .5, .5 + shift[1] * .5); gl.uniform2f(u('Px'), 1 / W, 1 / H); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    if (s.alone) { finish(true); me.last = cam; me.fence(); return true; } // only the ship, on nothing
    if (view.front) { finish(true); const c = view.front; c.clearRect(0, 0, c.canvas.width, c.canvas.height); me.copy(c, 0, 0, c.canvas.width, c.canvas.height); }
    if (view.apart) { finish(true); view.apart(); }
    finish(false); me.last = cam; if (!view.more) me.fence(); return true;
  }
  const jobs = []; // the pictures that the graphics card is still busy with
  const me = {
    gl, draw, options, cx, compiled, pose, last: null, drawn: 0,
    // For what samples 4 and 5 draw around the game with the same graphics card (slides.js and room.js)
    kit: { program, use, u, vao, bind, buffer, texture, target, drop, screen, put, pass, noise, aniso, look, shape, circle, room: (w, h) => { if (canvas.width < w) canvas.width = w; if (canvas.height < h) canvas.height = h; } },
    // Tells busy() about one more picture
    fence() { me.drawn = performance.now(); const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (done) { jobs.push([done, me.drawn]); gl.flush(); } },
    get id() { return id; }, get world() { return world; }, get w() { return W; }, get h() { return H; },
    // True while the graphics card still has this many pictures to finish. One more would only stand in a row, and later the whole page waits until the row is empty (half a second on an Intel chip).
    busy(many = 2) { while (jobs.length && (performance.now() - jobs[0][1] > 1500 || gl.getSyncParameter(jobs[0][0], gl.SYNC_STATUS) === gl.SIGNALED)) gl.deleteSync(jobs.shift()[0]); return jobs.length >= many; },
    copy(pen, x = 0, y = 0, w = W, h = H) { pen.drawImage(canvas, 0, canvas.height - H, W, H, x, y, w, h); },
    set(name) { id = name; world = WORLDS[name]; propCell = null; },
    // Where a point of the world is on the canvas, from 0 to 1. Behind the camera: null
    where(p) { if (!me.last) return null; const q = mul(me.last.m, ...p); return q[3] > .3 ? [q[0] / q[3] * .5 + .5, .5 - q[1] / q[3] * .5, q[3]] : null; },
    card() { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; },
  };
  return me;
};
Object.assign(window.makeWorld, { mix, clamp, hash, ns });
})();
