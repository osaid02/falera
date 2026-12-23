/* The flight: steering, drones, shots and the camera. step(dt, hand) moves it on and gives back the state that world.js draws.
   It also remembers the last seconds, exactly like Falera does with a real game, so they can be cut out and played again. */
(() => {
const { mix, clamp, hash } = window.makeWorld, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const KEEP = 8.2, RATE = 1 / 60;
/* Where the camera is. az: 0 behind the ship, half a turn in front of it. ahead: 1 looks down the canyon, 0 looks at the ship. */
const CHASE = { az: 0, far: 8.4, up: 2.15, ahead: 1, lift: .4, zoom: 1.5, side: 0 };
const blendView = (a, b, k) => Object.fromEntries(Object.keys(CHASE).map(n => [n, mix(a[n] ?? CHASE[n], b[n] ?? CHASE[n], k)]));

// plan: the seconds when the third shot has to hit, for the films. Without it the pilot shoots when it has a drone in front of it.
window.makeFlight = function (world, { start = 0, seconds = KEEP, plan = null, at = 0 } = {}) {
  const cx = z => world.cx(z);
  const me = { t: at, z: start, ox: 0, y: 5.4, vx: 0, vy: 0, bank: 0, pitch: 0, yaw: 0, speed: 42, hot: 1, camX: 0, camY: 5.4, wide: 0, score: 0, streak: 0, lastKill: -9, throttle: 1, sway: 1, peace: false, view: CHASE, follow: .86, followY: 1 };
  let wave = 0, born = at - 1.2, drones = [], bolts = [], booms = [], trail = [], shots = 0, nextShot = 0, serial = 1, memory = [], kept = -1e9, aimed = null; const heard = [];
  const cues = plan ? plan.flatMap(k => [.45, .31, .17].map(d => k - d)) : null; if (plan) born = plan[0] - 2.7;
  const spot = (d, t, z) => { const lead = 33 + d.i * 8.5 + Math.sin(t * .8 + d.i * 2) * 5 + 130 * (1 - ease((t - d.born) / 2.4)), far = z + lead; return [cx(far) + Math.sin(t * 1.35 + d.i * 2.4 + d.wave) * 6.2, 6.4 + d.i * 1.05 + Math.sin(t * 1.9 + d.i + d.wave) * 2.1, far]; };
  const spawn = () => { wave++; born = me.t; drones = [0, 1, 2].map(i => ({ id: wave * 10 + i, i, wave, born: me.t, hp: 3, hit: 0 })); };
  const now = () => ({ x: cx(me.z) * .97 + me.ox, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, bank: me.bank });
  function shoot(target, hits) {
    const side = shots++ % 2 ? 1 : -1, long = .17, m = world.pose(now()), a = [0, 1, 2].map(i => m[i] * 2.98 * side + m[4 + i] * -.16 + m[8 + i] * .5 + m[12 + i]);
    let b; if (target) { const q = spot(target, me.t + long, me.z + me.speed * long), miss = hits ? 0 : 1; b = [q[0] + miss * (hash(shots) - .5) * 6, q[1] + miss * (hash(shots + 9) - .5) * 5, q[2] + miss * 14]; } else b = [cx(me.z + 90) + me.ox, me.y + .8, me.z + 90 + me.speed * long];
    bolts = [...bolts.filter(x => me.t - x.t < x.long + .05), { t: me.t, long: target ? long : .3, a, b, z: me.z, target: hits ? target : null }]; heard.push({ t: me.t, name: 'shot', side: side * .25 });
  }
  function hit(d) {
    d.hp--; d.hit = me.t; if (d.hp > 0) return; const [x, y, z] = spot(d, me.t, me.z); drones = drones.filter(q => q !== d); const last = !drones.length;
    me.streak = me.t - me.lastKill < 4.2 ? me.streak % 3 + 1 : 1; me.lastKill = me.t; me.score += 2500; booms = [...booms.filter(b => me.t - b.t < 3), { id: serial++, t: me.t, x, y, z, v: me.speed * .84, big: last ? 1.4 : 1 }]; heard.push({ t: me.t, name: 'boom', big: last ? 1.35 : 1, side: clamp((x - cx(z)) / 9, -1, 1) * .5, streak: me.streak });
    me.onkill?.(me.streak); if (last) born = me.t + 1.1;
  }
  me.step = (dt, hand = {}) => {
    dt = Math.min(dt, .05); me.t += dt; const want = 42 * me.throttle * (hand.boost ? 1.45 : 1), smooth = k => 1 - Math.exp(-dt * k); me.speed += (want - me.speed) * smooth(2.4); me.z += me.speed * dt; me.wide += ((hand.boost ? 1 : 0) - me.wide) * smooth(3.5);
    const t = me.t, calmly = Math.min(1, me.speed / 30); if (!me.peace && !drones.length && t > born) spawn();
    const places = new Map(drones.map(d => [d, spot(d, t, me.z)])), offset = d => places.get(d)[0] - cx(places.get(d)[2]);
    let tx, ty; aimed = null;
    if (hand.on) {
      tx = clamp(hand.x, -1, 1) * 8.8; ty = mix(10.8, .7, clamp(hand.y * .5 + .5)); let best = 1;
      for (const d of drones) { if (t - d.born < 1.5) continue; const q = Math.hypot((offset(d) - me.ox) / 5, (places.get(d)[1] - me.y - 1) / 4.8); if (q < best) { best = q; aimed = d; } }
      if ((aimed || hand.fire) && t > nextShot) { nextShot = t + .125; shoot(aimed, !!aimed); }
    } else {
      const d = drones[0], age = d ? t - Math.max(d.born, me.lastKill) : 0; tx = Math.sin(t * 1.15) * 3.2 * me.sway + (d ? offset(d) * .5 : 0); ty = 5.6 + (Math.sin(t * 1.5) * .9 + Math.sin(t * .6) * 1.5) * me.sway; aimed = d && age > .9 ? d : null;
      if (cues) { if (d && cues.length && t >= cues[0] - 1e-6) { cues.shift(); shoot(d, true); } }
      else if (d && !me.peace && t - d.born > 2.1 && age > (d.i ? .35 : 1.4) && t > nextShot) { nextShot = t + .14; d.tries = (d.tries || 0) + 1; shoot(d, d.tries > 3); }
    }
    const stiff = hand.on ? 52 : 20, damp = 2 * Math.sqrt(stiff) * .92, ax = (tx - me.ox) * stiff - me.vx * damp, ay = (ty - me.y) * stiff - me.vy * damp; me.vx += ax * dt; me.vy += ay * dt; me.ox += me.vx * dt; me.y += me.vy * dt;
    const slope = z => (cx(z + 1) - cx(z - 1)) / 2, bend = (slope(me.z + 6) - slope(me.z - 6)) / 12 * me.speed * me.speed;
    me.bank += (clamp((me.vx * .075 + bend * .045) * mix(.35, 1, calmly), -1.2, 1.2) - me.bank) * smooth(9); me.yaw += (Math.atan(slope(me.z) + me.vx / 60) - me.yaw) * smooth(12); me.pitch += (clamp(me.vy / 42, -.4, .4) - me.pitch) * smooth(10); me.hot += (mix(.55, 1.12, me.speed / 42) - me.hot) * smooth(4);
    for (const b of bolts) if (b.target && !b.done && t - b.t >= b.long) { b.done = true; if (drones.includes(b.target)) hit(b.target); }
    const x = cx(me.z) * .97 + me.ox; me.camX += (me.ox - me.camX) * smooth(6.5); me.camY += (me.y - me.camY) * smooth(7.5);
    const v = me.view, pz = me.z - Math.cos(v.az) * v.far, p = [cx(pz) * .97 + me.camX * me.follow + Math.sin(v.az) * v.far, Math.max(1.3, mix(5.7, me.camY, me.followY) + v.up), pz];
    const down = [mix(x, cx(me.z + 34) + me.ox * .5, .55), me.y * .75 + me.camY * .25 + 1.1, me.z + 26], look = [x + v.side, me.y + v.lift, me.z].map((q, i) => mix(q, down[i], v.ahead));
    const shake = booms.reduce((s, b) => { const a = t - b.t; return s + (a > 0 && a < 1.2 ? Math.exp(-a * 4) * .5 * b.big : 0); }, 0) + me.wide * .05;
    const state = { t, x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, bank: me.bank, speed: me.speed, hot: me.hot, rush: clamp((me.speed - 14) / 34) + me.wide * .8, cam: { p: [p[0] + Math.sin(t * 71) * shake * .3, p[1] + Math.cos(t * 83) * shake * .3, p[2]], f: [look[0] - p[0], look[1] - p[1], look[2] - p[2]], roll: -.13 * me.bank * v.ahead, zoom: v.zoom * (1 - .14 * me.wide) }, bolts, booms: booms.filter(b => t - b.t < 3), drones: drones.map(d => { const [a, b, c] = places.get(d); return { id: d.id, x: a, y: b, z: c, turn: t * 2.6 + d.i, lean: Math.cos(t * 1.35 + d.i * 2.4 + d.wave) * .5, hit: d.hit, size: 1.3 }; }), aim: [cx(me.z + 52) + me.ox * 1.04, me.y + .9, me.z + 52], locked: aimed ? aimed.id : 0, streak: t - me.lastKill < 1.7 ? me.streak : 0, killAt: me.lastKill, score: me.score };
    const m = world.pose(state); trail = [...trail.slice(-13), { m, force: clamp(Math.abs(me.bank) * 1.5 - .35) }]; state.trail = trail;
    if (t - kept >= RATE * .98) { kept = t; memory.push(state); while (memory.length && memory[0].t < t - seconds - .1) memory.shift(); while (heard.length && heard[0].t < t - seconds - 1) heard.shift(); }
    me.state = state; return state;
  };
  // The last seconds, cut out. They can't change any more: this is what Falera calls a replay.
  me.cut = (long = seconds) => { const end = me.t, from = end - long; return makeReplay(world.id, memory.filter(s => s.t >= from - .04), from, long, heard.filter(x => x.t >= from - .02 && x.t <= end).map(x => ({ ...x, t: Math.max(0, x.t - from) }))); };
  me.back = ago => memory.length ? near(memory, me.t - ago) : me.state; me.heard = heard; me.warm = (time, hand) => { for (let i = 0; i < Math.round(time * 60); i++) me.step(1 / 60, hand); return me; };
  Object.defineProperty(me, 'remembers', { get: () => memory.length ? me.t - memory[0].t : 0 });
  return me;
};
const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
function near(list, t) { // the state at any moment, also between two remembered ones
  let a = 0, b = list.length - 1; if (t <= list[0].t) return list[0]; if (t >= list[b].t) return list[b]; while (b - a > 1) { const m = a + b >> 1; list[m].t <= t ? a = m : b = m; }
  const p = list[a], q = list[b], k = (t - p.t) / (q.t - p.t || 1), out = { ...p, t, cam: { p: lerp3(p.cam.p, q.cam.p, k), f: lerp3(p.cam.f, q.cam.f, k), roll: mix(p.cam.roll, q.cam.roll, k), zoom: mix(p.cam.zoom, q.cam.zoom, k) } };
  for (const n of ['x', 'y', 'z', 'yaw', 'pitch', 'bank', 'speed', 'hot', 'rush']) out[n] = mix(p[n], q[n], k);
  out.drones = p.drones.map(d => { const e = q.drones.find(x => x.id === d.id) || d; return { ...d, x: mix(d.x, e.x, k), y: mix(d.y, e.y, k), z: mix(d.z, e.z, k), turn: mix(d.turn, e.turn, k), lean: mix(d.lean, e.lean, k) }; }); return out;
}
// A replay: the same seconds of a flight, again and again. hits: when something blew up
const makeReplay = (id, list, from, long, heard) => ({ id, list, long, heard, hits: heard.filter(x => x.name === 'boom'), at: t => near(list, from + clamp(t, 0, long)) });
// A flight that is made up for the page: three takedowns, always at the same seconds, like in the films.
window.staged = (world, id, { start = 0, long = KEEP, hits = [4.2, 5.1, 6.3] } = {}) => { const was = world.id; world.set(id); const f = makeFlight(world, { start, seconds: long, plan: hits.map(x => x + 4) }); f.warm(4 + long); const r = f.cut(long); world.set(was); return r; };
Object.assign(window.makeFlight, { CHASE, blendView, ease });
})();
