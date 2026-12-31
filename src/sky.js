// Time of day: sun, moon, stars, clouds, far islands, and the lamps that glow after dark.
import * as THREE from '../vendor/three.module.js';
import { sin, cos, PI, hypot, smooth, lerp, random } from './util.js';
import { Kit, ball, post, cone } from './kit.js';
import { LAMPS } from './scenery.js';

export const DAY_LENGTH = 720;
const C = (h) => new THREE.Color(h);
const MOODS = {
  day: { haze: C('#bfe0ec'), high: C('#2f86cf'), sun: C('#fff0cf'), power: 3.1, up: C('#d6eeff'), down: C('#7d8a66'), fill: 1.7, sea: C('#ffffff'), glow: 0, stars: 0, dir: [0.52, 0.72, 0.42] },
  dusk: { haze: C('#e6b795'), high: C('#26488a'), sun: C('#ffb078'), power: 2.3, up: C('#93abe0'), down: C('#5c6068'), fill: 1.6, sea: C('#8f8fb4'), glow: 0.85, stars: 0.35, dir: [0.62, 0.42, 0.5] },
  night: { haze: C('#38507f'), high: C('#0c1b46'), sun: C('#8fb2ff'), power: 1.7, up: C('#7590cc'), down: C('#3c4c58'), fill: 2.1, sea: C('#35456e'), glow: 1, stars: 1, dir: [0.4, 0.75, 0.45] },
};
const TIMES = [[0, 'day'], [0.42, 'day'], [0.5, 'dusk'], [0.56, 'dusk'], [0.64, 'night'], [0.88, 'night'], [0.95, 'dusk'], [1, 'day']];

const GLOOM = C('#070912'), FAR = C('#ffffff'), CAVE_UP = C('#7f8fc4'), CAVE_DIM = C('#5f6da6');
export function buildSky(scene) {
  const now = { ...MOODS.dusk, haze: C('#fff'), high: C('#fff'), sun: C('#fff'), up: C('#fff'), down: C('#fff'), sea: C('#fff'), dir: new THREE.Vector3() };
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target); scene.fog = new THREE.Fog(now.haze, 110, 1150);
  const uniforms = { haze: { value: now.haze }, high: { value: now.high }, sun: { value: now.sun }, dir: { value: now.dir }, stars: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 haze,high,sun,dir; uniform float stars;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
      void main(){ vec3 n=normalize(d); vec3 c=mix(haze,high,smoothstep(-.02,.42,n.y)); float s=max(0.,dot(n,normalize(dir)));
      c+=sun*(smoothstep(.9988,.9992,s)*1.6+pow(s,20.)*.14);
      if(stars>.01&&n.y>.02){ vec2 g=vec2(atan(n.z,n.x)*46.,asin(n.y)*46.),i=floor(g),f=fract(g)-.5; float r=h(i); if(r>.93){ vec2 o=vec2(h(i+3.),h(i+7.))*.6-.3; c+=stars*smoothstep(.09,.0,length(f-o))*(r-.93)*13.*smoothstep(.02,.3,n.y); } }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); dome.renderOrder = -1; scene.add(dome);

  const R = random(5), puff = new Kit(); for (const [a, b, r] of [[0, 0, 1.2], [1.3, -0.15, 0.9], [-1.3, -0.2, 0.95], [0.5, 0.5, 0.85], [2.2, -0.35, 0.55], [-2.2, -0.4, 0.5]]) puff.add(ball, '#ffffff', [a, b, 0], [r, r * 0.55, r * 0.85]);
  const cloudSkin = new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.3, fog: false }), clouds = new THREE.InstancedMesh(puff.geometry(), cloudSkin, 20), O = new THREE.Object3D(); clouds.frustumCulled = false;
  for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2 + R.range(-0.1, 0.1), d = R.range(300, 950); O.position.set(cos(a) * d, R.range(105, 210), sin(a) * d); O.rotation.y = R.range(-0.5, 0.5); O.scale.setScalar(R.range(9, 24)); O.updateMatrix(); clouds.setMatrixAt(i, O.matrix); } scene.add(clouds);
  const far = new Kit(), land = (x, z, r, h, c, top) => { far.at(x, -4, z); far.add(post(r * 0.86, r, 14, 12), '#8f8b80', [0, 0, 0], 1, [0, 0, 0], true).add(post(r * 0.6, r * 0.84, h * 0.32, 11), c, [0, 6 + h * 0.16, 0], 1, [0, 0.3, 0], true).add(top ? post(r * 0.1, r * 0.46, h, 9) : cone(r * 0.44, h, 9), top || c, [r * 0.08, 6 + h * 0.5, 0], 1, [0, 0, 0], true); };
  land(1120, -330, 170, 230, '#4a4a5c', '#46465a'); land(980, 420, 130, 70, '#4f7266'); land(-760, -930, 160, 150, '#8fa3b5', '#b5c6d2'); land(-1150, 260, 140, 85, '#517060'); land(160, 1180, 150, 60, '#6b6585');
  const farSkin = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#ffffff', emissiveIntensity: 0.4 }); far.mesh(scene, false, farSkin);
  const crater = new THREE.Mesh(new THREE.SphereGeometry(26, 10, 6), new THREE.MeshBasicMaterial({ color: '#ff7a3a', fog: false })); crater.position.set(1134, 236, -330); crater.scale.y = 0.35; scene.add(crater);

  // Soft halos: one draw for every lamp, rune and lantern on the island.
  const MAX = 90, spot = document.createElement('canvas'); spot.width = spot.height = 64; const g = spot.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, 'rgba(255,255,255,.9)'); grad.addColorStop(0.25, 'rgba(255,255,255,.32)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const halo = new THREE.BufferGeometry(), hp = new Float32Array(MAX * 3), hc = new Float32Array(MAX * 3); halo.setAttribute('position', new THREE.BufferAttribute(hp, 3)); halo.setAttribute('color', new THREE.BufferAttribute(hc, 3));
  const halos = new THREE.Points(halo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(spot), size: 5.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halos.frustumCulled = false; scene.add(halos);
  // Test each glow as if it were a little nearer, so the ground does not cut it off in a hard line.
  halos.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vec4 nearer = projectionMatrix * vec4(mvPosition.xy, min(-.4, mvPosition.z + 2.6), 1.); gl_Position.z = nearer.z / nearer.w * gl_Position.w;'); };
  const real = Array.from({ length: 3 }, () => { const l = new THREE.PointLight('#ffb060', 0, 17, 1.4); scene.add(l); return l; }), warm = C('#ffb060'), blue = C('#59d8ea'), tmp = new THREE.Vector3();

  const mix = (t) => { let i = 1; while (TIMES[i][0] < t) i++; const [a, A] = TIMES[i - 1], [b, B] = TIMES[i], k = smooth(a, b, t), p = MOODS[A], q = MOODS[B]; for (const c of ['haze', 'high', 'sun', 'up', 'down', 'sea']) now[c].copy(p[c]).lerp(q[c], k); for (const n of ['power', 'fill', 'glow', 'stars']) now[n] = lerp(p[n], q[n], k); now.dir.set(...p.dir).lerp(tmp.set(...q.dir), k); };
  mix(0.5);
  return { sun, now, haze: now.haze, sea: now.sea,
    /** `clock` runs 0 to 1 over a day. `extra` is a list of [x, y, z, strength, blue?] halos. */
    update(clock, time, eye, x, z, extra = [], cave = null) {
      mix(clock % 1); hemi.color.copy(now.up); hemi.groundColor.copy(now.down); hemi.intensity = now.fill; sun.color.copy(now.sun); sun.intensity = now.power; uniforms.stars.value = now.stars; cloudSkin.color.copy(now.sun); cloudSkin.emissive.copy(now.haze); farSkin.emissive.copy(now.haze);
      if (cave) { now.haze.copy(GLOOM); hemi.color.copy(cave.lit ? CAVE_UP : CAVE_DIM); hemi.groundColor.copy(GLOOM); hemi.intensity = 1.5; sun.intensity = 0; } scene.fog.color.copy(cave ? GLOOM : FAR); scene.fog.near = cave ? 9 : 110; scene.fog.far = cave ? (cave.lit ? 40 : 30) : 1150; dome.visible = clouds.visible = !cave;
      dome.position.set(eye.x, 0, eye.z); clouds.rotation.y = time * 0.0016;
      let n = 0; const put = (px, py, pz, s, c) => { if (n >= MAX) return; hp[n * 3] = px; hp[n * 3 + 1] = py; hp[n * 3 + 2] = pz; hc[n * 3] = c.r * s; hc[n * 3 + 1] = c.g * s; hc[n * 3 + 2] = c.b * s; n++; };
      const flick = 1 + 0.06 * sin(time * 11) + 0.04 * sin(time * 23); if (!cave) for (const l of LAMPS) if (hypot(l[0] - x, l[2] - z) < 170) put(l[0], l[1], l[2], l[3] * 0.5 * now.glow * flick, warm); for (const e of extra) put(e[0], e[1], e[2], e[3], e[4]?.isColor ? e[4] : e[4] ? blue : warm);
      halo.setDrawRange(0, n); halo.attributes.position.needsUpdate = halo.attributes.color.needsUpdate = true;
      if (cave) { const near = cave.lights.slice().sort((a, b) => hypot(a[0] - x, a[2] - z) - hypot(b[0] - x, b[2] - z)); real.forEach((l, i) => { const s = i ? near[i - 1] : [x, eye.y > 0 ? cave.y + 2.9 : 0, z, cave.lit ? 1.7 : 0.6, 'warm']; if (!s) { l.intensity = 0; return; } l.position.set(s[0], s[1] + 0.3, s[2]); l.color.copy(s[4].isColor ? s[4] : s[4] === 'blue' ? blue : warm); l.intensity = 15 * s[3] * flick; }); return; } for (const l of real) l.color.copy(warm);
      const close = LAMPS.filter((l) => hypot(l[0] - x, l[2] - z) < 40).sort((a, b) => hypot(a[0] - x, a[2] - z) - hypot(b[0] - x, b[2] - z)); real.forEach((l, i) => { const s = close[i]; if (s) { l.position.set(s[0], s[1] + 0.25, s[2]); l.intensity = 15 * s[3] * now.glow * flick * smooth(40, 26, hypot(s[0] - x, s[2] - z)); } else l.intensity = 0; });
    } };
}
