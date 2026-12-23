/* What the game shows over its picture: the drone it aims at, the score, the speed and the takedowns.
   box: the part of the picture that may hold words, from 0 to 1 */
window.drawHud = (x, s, world, { box = [.035, .05, .965, .95], big = 1, words = true, own = false, hero = false, score = true, meter = true, at = .2 } = {}) => {
  const W = x.canvas.width, H = x.canvas.height, u = Math.min(H / 720 * big, (box[2] - box[0]) * W / 430), tone = world.world.c[6]; let [l, t, r, b] = [box[0] * W, box[1] * H, box[2] * W, box[3] * H]; const font = (size, weight = 800) => `italic ${weight} ${Math.round(size * u)}px Manrope, Bahnschrift, Arial, sans-serif`;
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = '#000a'; x.shadowBlur = 8 * u;
  for (const d of s.drones) { // corners around the drones. The one in reach gets bright ones
    const q = world.where([d.x, d.y, d.z]); if (!q || q[2] > 150) continue; const on = s.locked === d.id, size = clampTo(1500 / q[2], 17, 74) * u * (on ? 1 : 1.12), a = q[0] * W, c = q[1] * H, k = size * .42; x.strokeStyle = on ? '#fff' : '#ffffff70'; x.lineWidth = (on ? 3 : 1.6) * u;
    x.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.moveTo(a + i * size, c + j * (size - k)); x.lineTo(a + i * size, c + j * size); x.lineTo(a + i * (size - k), c + j * size); } x.stroke();
    if (on) { x.font = font(14, 700); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(Math.round(q[2]) + ' m', a + size + 8 * u, c + size); }
  }
  const aim = world.where(s.aim); if (aim && own) { const a = aim[0] * W, c = aim[1] * H; x.strokeStyle = '#ffffffd0'; x.lineWidth = 2 * u; x.beginPath(); x.arc(a, c, 13 * u, 0, 6.3); x.stroke(); x.fillStyle = tone; x.beginPath(); x.arc(a, c, 3 * u, 0, 6.3); x.fill(); }
  if (words) {
    x.fillStyle = '#fff'; x.font = font(34); if (hero) { x.textAlign = 'center'; if (!s.streak && hero !== 'new') x.fillText(s.score.toLocaleString('en-US'), (l + r) / 2, t + 48 * u); [l, r, b] = [l + 24 * u, r - 24 * u, b - 24 * u]; } else if (score) { x.textAlign = 'right'; x.fillText(s.score.toLocaleString('en-US'), r, t + 30 * u); } if (meter) { x.textAlign = 'right'; x.font = font(46); x.fillText(String(Math.round(s.speed * 11.4)), r - 52 * u, b); x.font = font(15, 700); x.fillText('KM/H', r, b - 2 * u); }
    x.textAlign = 'left'; x.font = font(15, 700); x.fillText('SHIELD', l, b - 20 * u); for (let i = 0; i < 12; i++) { x.fillStyle = i < 10 ? tone : '#ffffff40'; x.beginPath(); x.moveTo(l + i * 15 * u + 4 * u, b - 12 * u); x.lineTo(l + i * 15 * u + 15 * u, b - 12 * u); x.lineTo(l + i * 15 * u + 11 * u, b); x.lineTo(l + i * 15 * u, b); x.fill(); }
  }
  if (s.streak) { const age = s.t - s.killAt, k = age < .16 ? 1.7 - age / .16 * .7 : 1, a = age < .08 ? age / .08 : age > 1.35 ? 1 - (age - 1.35) / .35 : 1; x.save(); x.globalAlpha = Math.max(0, a); x.translate((l + r) / 2, t + (b - t) * at); x.scale(k, k); x.textAlign = 'center'; x.shadowBlur = 24 * u; x.fillStyle = '#fff'; x.font = font(s.streak > 1 ? 58 : 50); const text = ['', 'TAKEDOWN', 'DOUBLE TAKEDOWN', 'TRIPLE TAKEDOWN'][s.streak]; const room = (r - l) * .94, wide = x.measureText(text).width; if (wide > room) x.scale(room / wide, room / wide); x.fillText(text, 0, 0); x.fillStyle = tone; x.font = font(24); x.fillText('+2,500', 0, 34 * u); x.restore(); }
  x.restore();
};
function clampTo(v, a, b) { return Math.min(b, Math.max(a, v)); }
