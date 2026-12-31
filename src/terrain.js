// The shape of the home island: heights, paths, ground mesh and sea.
import * as THREE from '../vendor/three.module.js';
import { ISLAND } from './config.js';
import { sin, PI, min, max, hypot, atan2, floor, clamp, lerp, smooth, noise } from './util.js';

export const N = ISLAND.tiles * ISLAND.tileCells;
export const SIZE = N * ISLAND.cell, HALF = SIZE / 2;

// Places worth finding. Everything else is laid out around these.
export const PLACES = {
  windmill: { x: -92, z: -58, r: 26, name: 'Windmill Hill' },
  pond: { x: 104, z: 92, r: 44, name: 'Quiet Pond' },
  bridge: { x: 318, z: 6, r: 22, name: 'the Broken Bridge' },
  ring: { x: 27, z: -58, r: 17, name: 'the Sleeping Ring' },
  dock: { x: -22, z: 268, r: 24, name: 'South Dock' },
  lookout: { x: -30, z: -196, r: 20, name: 'Lookout Peak' },
  glider: { x: -196, z: 64, r: 20, name: 'the Unfinished Glider' },
};
PLACES.cave = { x: 34, z: 36, r: 11, name: 'the Humming Cave' };
PLACES.islet = { x: 373, z: 6, r: 11, name: 'the First New Shore' };
export const RING = { x: 27, z: -58, r: 12 };
export const VILLAGE = { x: 0, z: 0, r: 30 };
export const ISLET = { x: 373, z: 6, r: 19 };

// Walking paths, as points joined into smooth curves.
export const PATHS = [
  [[14, 3], [62, -12], [128, 14], [196, -6], [258, 12], [322, 6]],
  [[-12, -8], [-40, -26], [-62, -56], [-92, -46]],
  [[2, 16], [-14, 70], [16, 136], [-12, 204], [-22, 272]],
  [[30, -5], [66, 34], [84, 62], [80, 88]],
  [[-62, -56], [-58, -104], [-84, -148], [-50, -172], [-32, -190]],
  [[8, -14], [20, -30], [26, -46]],
  [[-14, 6], [-70, 24], [-128, 16], [-160, 52], [-192, 62]],
].map((p) => new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(p.length * 9).map((v) => [v.x, v.z]));

export function pathDistance(x, z) {
  let best = 1e9;
  for (const p of PATHS) for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = min(best, hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

const rim = (a) => ISLAND.radius * (1 + 0.07 * sin(a * 3 + 0.6) + 0.045 * sin(a * 5 + 2.1) + 0.02 * sin(a * 11));
const hill = (x, z, hx, hz, r, h, flat = 0.18) => h * smooth(1, flat, hypot(x - hx, z - hz) / r);
const level = (y, x, z, p, inner, outer, to) => lerp(y, to, smooth(outer, inner, hypot(x - p.x, z - p.z)));

function shape(x, z) {
  const t = hypot(x, z) / rim(atan2(z, x)), P = PLACES;
  let y = 3.2 + (noise(x / 46 + 9, z / 46 + 4) - 0.35) * 5 + (noise(x / 17, z / 17) - 0.5) * 1.3;
  y += (hill(x, z, P.windmill.x, P.windmill.z, 62, 13) + hill(x, z, P.lookout.x, P.lookout.z, 105, 40, 0.09)
    + hill(x, z, -128, -132, 70, 15) + hill(x, z, 66, -150, 72, 17) + hill(x, z, P.glider.x, P.glider.z, 58, 11, 0.3)
    + hill(x, z, 168, -92, 60, 9)) * smooth(0.95, 0.74, t);
  y = level(y, x, z, VILLAGE, 34, 66, 3.4);
  y -= 8.5 * smooth(40, 14, hypot(x - P.pond.x, z - P.pond.z));
  y = lerp(y, 0.8, smooth(0.85, 0.925, t));
  y = lerp(y, -7, smooth(0.955, 1.09, t));
  y = level(y, x, z, { x: 315, z: 6 }, 9, 19, 2.6);
  const d = hypot(x - ISLET.x, z - ISLET.z) / ISLET.r;
  y = level(y, x, z, RING, 13, 26, 4.2);
  return max(y, -7 + 10 * smooth(1.35, 0.62, d) + 0.6 * smooth(0.5, 0.1, d));
}

const H = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = shape(i * ISLAND.cell - HALF, j * ISLAND.cell - HALF);
const at = (i, j) => H[j * (N + 1) + i];

/** Ground height, matching the drawn triangles exactly so feet never float or sink. */
export function heightAt(x, z) {
  const u = clamp((x + HALF) / ISLAND.cell, 0, N - 0.001), v = clamp((z + HALF) / ISLAND.cell, 0, N - 0.001);
  const i = floor(u), j = floor(v), a = u - i, b = v - j;
  if (a + b < 1) return at(i, j) + (at(i + 1, j) - at(i, j)) * a + (at(i, j + 1) - at(i, j)) * b;
  return at(i + 1, j + 1) + (at(i, j + 1) - at(i + 1, j + 1)) * (1 - a) + (at(i + 1, j) - at(i + 1, j + 1)) * (1 - b);
}
export const slopeAt = (x, z) => hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3;

/** One small picture of the island that tells the ground shader where the paths are. */
function pathTexture() {
  const px = 1024, c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'), k = px / SIZE; g.fillStyle = '#000'; g.fillRect(0, 0, px, px); g.lineCap = g.lineJoin = 'round';
  for (const [w, shade] of [[6.2, '#4a4a4a'], [4.4, '#a8a8a8'], [3, '#fff']]) {
    g.strokeStyle = g.fillStyle = shade; g.lineWidth = w * k;
    for (const p of PATHS) { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x + HALF) * k, (z + HALF) * k)); g.stroke(); }
    g.beginPath(); g.arc(HALF * k, (HALF + 1) * k, (12 + w * 0.5) * k, 0, PI * 2); g.fill();
  }
  const pixels = g.getImageData(0, 0, px, px).data;
  mask = (x, z) => pixels[(clamp(floor((z + HALF) * k), 0, px - 1) * px + clamp(floor((x + HALF) * k), 0, px - 1)) * 4] / 255;
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t;
}
let mask = () => 0;
/** How worn the ground is: 1 on a path, 0 on grass. Ready once the ground is built. */
export const pathMask = (x, z) => mask(x, z);

export function buildGround(scene) {
  const mat = new THREE.MeshLambertMaterial({ flatShading: true });
  const paths = { value: pathTexture() };
  mat.onBeforeCompile = (s) => {
    s.uniforms.paths = paths;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D paths;
      float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); float up = abs(fn.y);
      float n = vn(vW.xz * .32), wide = vn(vW.xz * .021);
      vec3 grass = mix(vec3(.065,.2,.085), vec3(.16,.27,.085), wide);
      grass *= .93 + .12 * smoothstep(.45, .6, n) + .3 * (up - .95);
      vec3 sand = mix(vec3(.47,.4,.28), vec3(.56,.49,.35), smoothstep(.4, .6, n));
      vec3 rock = mix(vec3(.13,.145,.17), vec3(.24,.26,.29), smoothstep(.4, .6, vn(vW.xy * .5 + vW.z * .4)));
      float edge = vW.y + (n - .5) * .5;
      vec3 c = mix(sand, grass, smoothstep(1.5, 1.62, edge));
      c = mix(vec3(.3,.26,.2), c, smoothstep(.12, .3, edge));
      float path = texture2D(paths, vW.xz / ${SIZE.toFixed(1)} + .5).r;
      vec2 sp = vW.xz * vec2(.82, 1.05); float row = floor(sp.y); sp.x += row * .43 + h2(vec2(row, 4.)) * .5; vec2 cellp = floor(sp), fp = fract(sp); float tone = h2(cellp + 9.);
      float joint = min(min(fp.x, 1. - fp.x) * 1.2, min(fp.y, 1. - fp.y)); vec3 slab = mix(vec3(.155,.165,.18), vec3(.27,.285,.305), tone) * (.94 + .12 * n); slab = mix(vec3(.085,.12,.075), slab, smoothstep(.035, .07, joint) * step(.09, tone));
      c = mix(c, slab, smoothstep(.34, .46, path + (n - .5) * .22) * step(.6, vW.y));
      c = mix(c, rock, smoothstep(.8, .76, up) * step(.6, vW.y));
      diffuseColor.rgb = c;`);
  };
  const W = N + 1, tc = ISLAND.tileCells;
  for (let tj = 0; tj < ISLAND.tiles; tj++) for (let ti = 0; ti < ISLAND.tiles; ti++) {
    const pos = [], idx = [], id = new Map();
    const vert = (i, j) => { const k = j * W + i; if (!id.has(k)) { id.set(k, pos.length / 3); pos.push(i * ISLAND.cell - HALF, H[k], j * ISLAND.cell - HALF); } return id.get(k); };
    for (let j = tj * tc; j < (tj + 1) * tc; j++) for (let i = ti * tc; i < (ti + 1) * tc; i++) {
      if (max(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) < -5) continue;
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); idx.push(a, c, b, b, c, d);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
  }
}

/** The sea reads the island's depth, so shallows and foam follow the real shoreline. */
export function buildSea(scene, haze, light) {
  const W = N + 1, data = new Uint8Array(W * W);
  for (let i = 0; i < data.length; i++) data[i] = clamp((H[i] + 7) / 9) * 255;
  const depth = new THREE.DataTexture(data, W, W, THREE.RedFormat); depth.unpackAlignment = 1; depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true;
  const uniforms = { t: { value: 0 }, depth: { value: depth }, haze: { value: haze }, light: { value: light } };
  scene.add(new THREE.Mesh(new THREE.CircleGeometry(2600, 48).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms,
    vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform float t; uniform sampler2D depth; uniform vec3 haze, light;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 uv=w.xz/${SIZE.toFixed(1)}+.5; float inside=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float dep=mix(7.,-(texture2D(depth,uv).r*9.-7.),inside), dist=length(w-cameraPosition);
        float k=n(w.xz*.16+t*.09)*.6+n(w.xz*.42-t*.13)*.4;
        vec3 c=mix(vec3(.05,.4,.42),vec3(.012,.13,.27),smoothstep(.3,6.5,dep+k*1.6));
        c+=.07*smoothstep(.64,.68,k)*smoothstep(260.,60.,dist);
        float e=dep+(k-.5)*.35;
        c=mix(c,vec3(.93,.98,.98),smoothstep(.2,.1,e));
        c=mix(c,vec3(.93,.98,.98),smoothstep(.86,.97,sin(e*7.-t*1.1))*smoothstep(1.5,.4,e)*.55);
        c=mix(c*light,haze,smoothstep(220.,1500.,dist));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })));
  return uniforms;
}
