// A small model kit. Simple shapes are baked into one mesh with painted corners,
// so a whole house costs the iPad a single draw.
import * as THREE from '../vendor/three.module.js';
import { PI, clamp, abs } from './util.js';

export const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
export const leaves = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** A copy of a material that turns to a fine mesh wherever it hides the mayor. `hide.value` is how far away he is. */
export const hide = { value: 0 }, open = { value: 1 };
export function seeThrough(material) {
  const m = material.clone(); m.onBeforeCompile = (s) => { s.uniforms.uHide = hide; s.uniforms.uOpen = open; if (m.isMeshBasicMaterial) { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vViewPosition;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvViewPosition = -mvPosition.xyz;'); s.fragmentShader = `varying vec3 vViewPosition;\n${s.fragmentShader}`; } s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uHide, uOpen;
    void main() { float ahead = vViewPosition.z; if (ahead < uHide + .35) { float hole = 1. - smoothstep(1. * uOpen, 1.9 * uOpen, length(vViewPosition.xy)); if (hole > fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584))))) discard; }`); }; return m;
}
const tint = new THREE.Color();

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.base = new THREE.Matrix4(); }
  /** Set where the following shapes go. */
  at(x = 0, y = 0, z = 0, turn = 0, scale = 1) {
    this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(scale, scale, scale)); return this;
  }
  add(shape, color, pos = [0, 0, 0], scale = 1, rot = [0, 0, 0], facets = false) {
    const g = shape.index ? shape.toNonIndexed() : shape.clone(), s = Array.isArray(scale) ? scale : [scale, scale, scale];
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
    g.applyMatrix4(this.base); if (facets) g.computeVertexNormals();
    tint.set(color); const a = g.attributes.position.array, b = g.attributes.normal.array;
    for (let i = 0; i < a.length; i += 3) { this.p.push(a[i], a[i + 1], a[i + 2]); this.n.push(b[i], b[i + 1], b[i + 2]); this.c.push(tint.r, tint.g, tint.b); }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(parent, shadow = true, material = paint) { const m = new THREE.Mesh(this.geometry(), material); m.castShadow = m.receiveShadow = shadow; parent?.add(m); return m; }
}

export const ball = new THREE.SphereGeometry(1, 14, 9);
export const gem = new THREE.IcosahedronGeometry(1, 1);
export const gemSmall = new THREE.IcosahedronGeometry(1, 0);
export const dome = new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI * 0.52);
export const boulder = new THREE.DodecahedronGeometry(1, 0);
export const ring = (r, tube, arc = PI * 2, seg = 20) => new THREE.TorusGeometry(r, tube, 7, seg, arc);
export const post = (top, bottom, h, n = 9) => new THREE.CylinderGeometry(top, bottom, h, n);
export const cone = (r, h, n = 9) => new THREE.ConeGeometry(r, h, n);
/** A box with soft edges. */
export function block(w, h, d, r = 0.06) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3();
  const snap = (x, s) => { const k = x / (s / 2); return abs(k) > 0.9 ? Math.sign(k) * s / 2 : Math.sign(k) * (s / 2 - r); };
  for (let i = 0; i < p.count; i++) {
    v.set(snap(p.getX(i), w), snap(p.getY(i), h), snap(p.getZ(i), d));
    q.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
    const e = v.sub(q).normalize(); p.setXYZ(i, q.x + e.x * r, q.y + e.y * r, q.z + e.z * r); n.setXYZ(i, e.x, e.y, e.z);
  }
  return g;
}
block.cube = new THREE.BoxGeometry(1, 1, 1);
