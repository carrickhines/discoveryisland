// How a mayor moves, and how the camera follows him.
import { PLAYER, CAMERA } from './config.js';
import { sin, cos, hypot, atan2, exp, max, clamp, lerp, angleTo } from './util.js';
import { heightAt } from './terrain.js';
import { floorAt, solidsNear } from './scenery.js';

export function makePlayer(x, z, yaw = 0) {
  return { x, z, y: floorAt(x, z, 99, PLAYER.stepUp), vy: 0, vx: 0, vz: 0, yaw, pace: 0, air: false };
}

/** True if feet at height y could move from one spot to the other. */
function canStand(p, x, z) {
  const f = floorAt(x, z, p.y, PLAYER.stepUp);
  if (f < PLAYER.wade) return false;                                   // too deep: villagers can't swim yet, and neither can he
  const rise = f - p.y, run = hypot(x - p.x, z - p.z);
  if (rise > PLAYER.stepUp) return false;
  if (rise > 0.02 && f === heightAt(x, z) && !p.air) {                 // slope limit, judged a little further ahead so facets don't snag
    const k = 0.6 / max(run, 0.001), ahead = heightAt(p.x + (x - p.x) * k, p.z + (z - p.z) * k) - p.y;
    if (ahead / 0.6 > PLAYER.maxSlope) return false;
  }
  return true;
}

export function movePlayer(p, input, camYaw, dt) {
  const s = sin(camYaw), c = cos(camYaw), wx = c * input.x - s * input.y, wz = -s * input.x - c * input.y, k = 1 - exp(-dt * (p.air ? 4 : 11));
  p.vx = lerp(p.vx, wx * PLAYER.speed * (p.swift || 1), k); p.vz = lerp(p.vz, wz * PLAYER.speed * (p.swift || 1), k);
  const speed = hypot(p.vx, p.vz);
  if (hypot(input.x, input.y) > 0.05) p.yaw += angleTo(p.yaw, atan2(p.vx, p.vz)) * (1 - exp(-dt * 12));
  const ox = p.x, oz = p.z;
  let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
  for (const o of solidsNear(nx, nz)) {                                // slide around trees, houses and rocks
    if (o.off) continue;
    const dx = nx - o.x, dz = nz - o.z, r = o.r + PLAYER.radius, d = hypot(dx, dz);
    if (d < r && p.y < o.y + o.h && d > 0.0001) { nx = o.x + dx / d * r; nz = o.z + dz / d * r; }
  }
  if (canStand(p, nx, nz)) { p.x = nx; p.z = nz; }
  else if (canStand(p, nx, p.z)) { p.x = nx; p.vz *= 0.5; }
  else if (canStand(p, p.x, nz)) { p.z = nz; p.vx *= 0.5; }
  else { p.vx *= 0.4; p.vz *= 0.4; }
  const f = floorAt(p.x, p.z, p.y, PLAYER.stepUp);
  if (input.jump && !p.air) { p.vy = PLAYER.jump; p.air = true; }
  if (p.air) { p.vy -= PLAYER.gravity * dt; p.y += p.vy * dt; if (p.y <= f && p.vy <= 0) { p.y = f; p.vy = 0; p.air = false; } }
  else if (f < p.y - 0.7) { p.air = true; p.vy = 0; }                  // walked off an edge
  else p.y = lerp(p.y, f, 1 - exp(-dt * 22));
  const real = hypot(p.x - ox, p.z - oz) / max(dt, 0.0001);
  p.pace = lerp(p.pace, clamp(Math.min(speed, real) / PLAYER.speed), 1 - exp(-dt * 12));
}

export function makeCamera(p) {
  const cam = { yaw: p.yaw + Math.PI, pitch: CAMERA.pitch, dist: CAMERA.distance, x: p.x, y: p.y + CAMERA.height, z: p.z };
  cam.update = (input, dt) => {
    cam.yaw -= input.lookX * 0.0052; cam.pitch = clamp(cam.pitch + input.lookY * 0.004, -0.12, 1.25);
    if (!input.looking) {                                              // drift round behind him, so one thumb is enough
      cam.yaw -= input.x * dt * 1.15 * (input.y > -0.5 ? 1 : 0.3);
      cam.pitch = lerp(cam.pitch, cam.tilt ?? CAMERA.pitch, (1 - exp(-dt * 0.7)) * p.pace);
    }
    const k = 1 - exp(-dt * 14); cam.x = lerp(cam.x, p.x, k); cam.z = lerp(cam.z, p.z, k); cam.y = lerp(cam.y, p.y + CAMERA.height + (cam.lift || 0), 1 - exp(-dt * 9));
    const dx = sin(cam.yaw) * cos(cam.pitch), dy = sin(cam.pitch), dz = cos(cam.yaw) * cos(cam.pitch);
    const far = cam.indoors ? 6.2 : CAMERA.distance; let clear = far;
    for (let d = CAMERA.minDistance; d <= far; d += 0.55) {
      const x = cam.x + dx * d, y = cam.y + dy * d, z = cam.z + dz * d;
      if (solidsNear(x, z).some((o) => !o.off && !o.thin && (hypot(x - o.x, z - o.z) < o.r + 0.15 && y < o.y + o.h) || (!o.off && o.cr && hypot(x - o.x, y - o.cy, z - o.z) < o.cr))) { clear = max(CAMERA.minDistance, d - 0.6); break; }
    }
    cam.dist = lerp(cam.dist, clear, 1 - exp(-dt * (clear < cam.dist ? 9 : 2.2)));
    const x = cam.x + dx * cam.dist, z = cam.z + dz * cam.dist;
    cam.px = x; cam.pz = z; cam.py = max(cam.y + dy * cam.dist, heightAt(x, z) + 0.7, 0.6);
  };
  cam.update({ x: 0, y: 0, lookX: 0, lookY: 0 }, 9);                   // start clear of trees and roofs
  return cam;
}
