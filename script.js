const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (calm) document.documentElement.classList.add('calm');
const icon = (button, name) => button.querySelector('use').setAttribute('href', '#i-' + name);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const begun = performance.now();
const stamp = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');

/* What the visitor did, for the part near the end. It never leaves the page. */
const did = []; let listed = false;
function note(name, picture) { if (did.some(x => x.name === name)) return; did.push({ at: performance.now() - begun, name, picture }); if (listed) keepLog(); }
note('You opened the page');

/* Small sounds for pressing, muting and saving. Nothing is heard before a click or a key. */
let heard = false, wanted = true, box;
function sound(name, loud, side = 0, speed = 1, also) {
  if (!heard || !wanted || !samples[name]) return;
  box ??= new AudioContext();
  const s = box.createBufferSource(), g = box.createGain(), p = box.createStereoPanner();
  s.buffer = samples[name]; s.playbackRate.value = speed; g.gain.value = loud; p.pan.value = side;
  s.connect(g).connect(p).connect(box.destination); if (also) p.connect(also);
  s.start();
}
// Scrolling fast can report several changes at once. Only the last one is true.
const watchView = (element, amount, seen) => new IntersectionObserver(list => seen(list.at(-1).isIntersecting), { threshold: amount }).observe(element);
const fx = { key: () => sound('key', .3), hush: () => sound('hush', .28), save: () => sound('saved', .16) };

// The ring in the message about a saved replay, drawn like the app does it (recorder/Overlay.cs)
for (const ring of document.querySelectorAll('.lit')) ring.innerHTML = [...Array(32)].map((_, i) => {
  const turn = i * Math.PI / 16 - Math.PI / 2, loud = Math.abs(Math.sin(i * 1.7) * Math.cos(i * .6)), at = far => 'xy'.split('').map((_, k) => (far * (k ? Math.sin(turn) : Math.cos(turn))).toFixed(2));
  const line = (far, name) => { const [a, b] = at(15.2), [c, d] = at(far); return `<line class="${name}" style="--i:${i}" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`; };
  return line(17.5, 'off') + line(20.2 + 4.1 * loud, 'on');
}).join('') + '<path pathLength="1" d="M-5.9 .55-1.65 4.8 6.25-4.4"/>';

const root = document.documentElement, rewind = $('rewind'), LONG = 8.2, { world, paper } = window.FALERA_LIVE;
// The story and the cards use films of the same game. Big screens get the sharp ones.
const sharp = Math.max(innerWidth, innerHeight) * devicePixelRatio >= 1300 && Math.min(innerWidth, innerHeight) >= 600 && !navigator.connection?.saveData;
const movieOf = (kind, id) => `media/${kind}-${id}${sharp ? '-hd' : ''}.mp4`;
function smoothTexture(gl) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
}

/* Five games to pick from. The canyon is the same one, so changing the game in the middle of a flight is fine. */
const games = [['canyon', 'Canyon Run'], ['frost', 'Frostline'], ['moss', 'Greenwake'], ['rose', 'Salt Flats'], ['night', 'Low Orbit']].map(([id, name]) => ({ id, name, still: `media/still-${id}.jpg` }));
let playing = games[0], turning = !calm; // turning: the games take turns until the visitor does something
const sky = $('back').getContext('2d', { alpha: false }), wipe = $('wipe').getContext('2d', { alpha: false }), near2 = $('ship').getContext('2d'), marks = $('hud').getContext('2d'), stripPen = $('strip').getContext('2d');
for (const one of games) {
  one.button = document.createElement('button'); one.button.title = one.name; one.button.setAttribute('aria-label', one.name); one.button.style.backgroundImage = `url(${one.still})`;
  one.button.innerHTML = `<span>${one.name}</span>`;
  one.button.onclick = () => { turning = false; pickGame(one); if (!root.classList.contains('locked')) follow(); note('You picked ' + one.name, one.still); };
  $('games').append(one.button);
}
function named() {
  for (const one of games) one.button.setAttribute('aria-pressed', one === playing);
  for (const place of document.querySelectorAll('.which')) place.textContent = playing.name;
  root.style.setProperty('--strip', `url(media/strip-${playing.id}.jpg)`); root.dataset.game = playing.id;
}
function pickGame(one) {
  if (one === playing) return;
  playing = one; named(); const layer = $('wipe'), edge = $('edge'), how = { duration: calm ? 1 : 850, easing: 'cubic-bezier(.7, 0, .2, 1)' };
  if (onStage && flight.drawn) {
    layer.width = $('back').width; layer.height = $('back').height; wipe.drawImage($('back'), 0, 0); layer.getAnimations().forEach(x => x.cancel());
    layer.style.clipPath = 'inset(100%)'; layer.animate([{ clipPath: 'polygon(0 0, 130% 0, 100% 100%, -30% 100%)' }, { clipPath: 'polygon(0 0, -6% 0, -36% 100%, -30% 100%)' }], how);
    edge.animate([{ transform: 'translateX(130%)', opacity: 1 }, { transform: 'translateX(-6%)', opacity: 1 }], how);
  }
  flight.redraw = true;
}
// The story gets the same game, and people who come to the editor without a clip of their own get a good one.
function follow(now = false) {
  const load = () => { if (!tape.own && tape.replay?.id !== playing.id) tape.load(staged(world, playing.id, { start: 900 })); }; if (now) load();
  if (rewind.dataset.game === playing.id) return; rewind.dataset.game = playing.id;
  rewind.poster = playing.still; rewind.src = movieOf('rewind', playing.id); $('shrunk').style.backgroundImage = `url(${playing.still})`; reel.load(`media/reel-${playing.id}.jpg`);
  if (!now) setTimeout(load, 60); // later, because a press on the button brings the visitor's own clip right after this
}

/* The clip in the editor. It behaves like a video, but the game draws it: it is the visitor's own flight, played again. */
const clip = document.createElement('canvas'), clipPen = clip.getContext('2d', { alpha: false }); clip.id = 'clip'; clip.setAttribute('role', 'img'); clip.setAttribute('aria-label', 'Your clip'); $('clip').replaceWith(clip);
const tape = {
  replay: null, own: false, time: 0, going: false, drawn: -1, player: makeReplayPlayer(), eye: null, words: true,
  load(replay, own = false) {
    tape.replay = replay; tape.own = own; tape.time = 0; tape.drawn = -1; clip.dataset.game = replay.id; tape.bare = true; tape.pictures();
    replaySound(replay).then(({ sound, level }) => { if (tape.replay === replay) { tape.player.load(sound); tracks.Game.level = level; barsOf(tracks.Game); } });
  },
  strip(sheet) { sheet.toBlob(b => { URL.revokeObjectURL(tape.stripAt); tape.stripAt = URL.createObjectURL(b); $('trim').style.backgroundImage = `url(${tape.stripAt})`; }, 'image/jpeg', .85); },
  pictures() { // eighteen of them, for the trim bar. The strip under the game already has them for the visitor's own clip: drawing them again made the page stand still for a third of a second
    if (!tape.bare || !tape.replay || !world.compiled()) return; tape.bare = false; const replay = tape.replay, pictures = document.createElement('canvas'), pen = pictures.getContext('2d', { alpha: false }); pictures.width = 2880; pictures.height = 90; pen.imageSmoothingQuality = 'high'; const start = replay.list[0].t, has = tape.own && shots2.length > 16 && shots2[0].t < start + 1; if (has) { for (let i = 0; i < 18; i++) { const t = start + (i + .5) / 18 * LONG; pen.drawImage(shots2.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a).c, i * 160, 0); } return tape.strip(pictures); } const was = world.id; world.set(replay.id);
    for (let i = 0; i < 18; i++) { world.draw(replay.at((i + .5) / 18 * LONG), { w: 480, h: 270 }); world.copy(pen, i * 160, 0, 160, 90); } world.set(was);
    tape.strip(pictures);
  },
  // Where the game may show: above the timeline and next to the words
  room() {
    const box = clip.getBoundingClientRect(), wide = innerWidth > 900; if (!wide) return { shift: [0, 0], box: [.035, .05, .965, .95], big: 1.5, zoom: 1 };
    const l = $('steps').getBoundingClientRect().right - box.left, t = 84, r = box.width - 36, b = demo.getBoundingClientRect().top - box.top; return { shift: [(l + r) / box.width - 1, 1 - (t + b) / box.height], box: [l / box.width, t / box.height, r / box.width, (b - 16) / box.height], big: .92, zoom: clamp((b - t) / box.height * 1.32, .5, 1) };
  },
  draw() {
    if (!tape.replay || !world.compiled()) return; tape.pictures(); const size = clip.clientWidth, tall = clip.clientHeight; if (!size) return;
    const scale = pixels(size, tall), w = Math.round(size * scale), h = Math.round(tall * scale), room = tape.eye || tape.room();
    const same = clip.width === w && clip.height === h; if (same && tape.drawn === tape.time && !tape.eye || world.busy()) return; if (!same) { clip.width = w; clip.height = h; } tape.drawn = tape.time;
    if (world.id !== tape.replay.id) world.set(tape.replay.id); const s0 = tape.replay.at(tape.time), s = room.round === undefined ? s0 : { ...s0, rush: 0, cam: roundIt(s0, room.round) }; world.draw(s, { w, h, shift: room.shift, zoom: room.zoom, rich: room.rich }); world.copy(clipPen); if (tape.words) drawHud(clipPen, s, world, { box: room.box, big: room.big, score: innerWidth <= 900 });
  },
  tick(gone) { if (!tape.going) return; tape.time += gone; if (tape.time >= LONG) { tape.time = LONG; tape.going = false; clip.onended?.(); } },
};
Object.defineProperties(clip, {
  currentTime: { get: () => tape.time, set: t => { tape.time = clamp(Number(t) || 0, 0, LONG); } }, paused: { get: () => !tape.going }, seeking: { value: false }, readyState: { get: () => tape.replay ? 4 : 0 },
  muted: { value: true, writable: true }, volume: { value: 1, writable: true },
});
clip.play = async () => { if (tape.replay) tape.going = true; }; clip.pause = () => { tape.going = false; };

/* The game at the top. It flies by itself until the visitor takes over, and it keeps the last seconds, like Falera does with a real game. */
const hero = document.querySelector('.hero'), film = $('film'), seek = $('seek'), gameSound = makeGameSound(), touch = matchMedia('(pointer: coarse)').matches;
const flight = Object.assign(makeFlight(world, { start: 420, seconds: LONG }), { follow: .34, followY: .55, drawn: false, redraw: true }); flight.warm(13);
const pilot = { on: false, x: 0, y: 0, fire: false, boost: false }; let handAt = -1e9, held2 = false, flown = 0, ago = 0, winding = false, heardTo = flight.state.t, look1 = { shift: [0, 0], zoom: 1 }, own = 0;
// How many points the picture has. A slow graphics card gets fewer, and in the end no reflections, so the game stays smooth.
const card = world.card?.() || '', levelsOf = [1, .86, .74, .62, .52], began = performance.now(); let level = touch ? 3 : /intel|uhd|iris|vega|radeon\(tm\) graphics/i.test(card) ? 2 : 0, seenPictures = 0, seenTime = 0;
const pixels = (w, h) => { const most = touch ? 1.6e6 : 3.4e6, dots = Math.min(devicePixelRatio || 1, 2) * levelsOf[level]; return Math.min(dots, Math.sqrt(most / Math.max(1, w * h))); };
let tooSlow = 0; if (root.classList.contains('lite')) level = Math.max(level, 1);
function pace(gone) {
  if (gone > .2 || performance.now() - began < 2500) return; seenPictures++; seenTime += gone; if (seenTime < 1.3) return;
  const rate = seenPictures / seenTime; seenPictures = seenTime = 0; if (rate < 40 && level > 1) lighten();
  // Nothing left to make lighter and still very slow: from now on the films instead of the live game. Only at the top, so nobody loses a clip
  if (rate < 18 && level === levelsOf.length - 1 && !document.hidden && ++tooSlow > 2) { try { sessionStorage.setItem('falera-film', 1); if (scrollY < 40 && !root.classList.contains('clipped')) return location.reload(); } catch { } }
  if (rate > 50 || level === levelsOf.length - 1 && !world.options.mirror) return;
  if (level < levelsOf.length - 1) level++; else if (world.options.shade) world.options.shade = false; else world.options.mirror = false;
}
// A graphics card with nothing to draw falls asleep, and an Intel one needs up to a second to wake up: the page froze when the game came back (measured on 2026-12-23). A tiny picture twice a second keeps it awake.
function wakeCard() { if (!calm && world.compiled() && performance.now() - world.drawn > 450) world.draw(flight.state, { w: 64, h: 36 }); }
let running = !calm, onStage = true, heroLoud = true, blocked = !navigator.userActivation?.hasBeenActive; // Browsers forbid sound until the first click or key
function stage() {
  gameSound.on(running && onStage && !document.hidden && heroLoud && !blocked); hearing();
  icon($('toggle'), running ? 'pause' : 'play'); $('toggle').setAttribute('aria-label', running ? 'Pause the game' : 'Play the game');
}
function hearing() {
  const on = heroLoud && !blocked; icon($('hero-sound'), on ? 'on' : 'off'); $('ask').hidden = !blocked || !running;
  $('hero-sound').setAttribute('aria-label', on ? 'Turn the game’s sound off' : 'Turn the game’s sound on');
}
$('toggle').onclick = () => { turning = false; running = !running; stage(); };
$('hero-sound').onclick = () => { if (blocked) blocked = false; else heroLoud = !heroLoud; stage(); };
watchView(hero, .25, seen => { onStage = seen; flight.redraw = true; stage(); });
if (touch) $('ask').textContent = 'Tap anywhere for sound';
const firstTouch = event => { if (blocked && event.isTrusted && !['Escape', 'Tab'].includes(event.key) && !event.target.closest?.('#hero-sound')) { blocked = false; stage(); } };
addEventListener('pointerup', firstTouch, true); addEventListener('keydown', firstTouch, true);

// Steering: the ship goes where the mouse is. On a phone, where the finger is.
function steer(event) {
  const r = hero.getBoundingClientRect(), wide = r.width / r.height, x = (event.clientX - r.left) / r.width * 2 - 1 - look1.shift[0], y = 1 - (event.clientY - r.top) / r.height * 2 - look1.shift[1];
  pilot.x = clamp(x / (.94 / wide * look1.zoom), -1, 1); pilot.y = clamp(-(y / look1.zoom + .34) * 2.2, -1, 1); if (!pilot.on && running) { pilot.on = true; turning = false; } handAt = performance.now();
}
if (!calm) {
  hero.addEventListener('pointermove', event => { if (event.pointerType !== 'touch' || held2) steer(event); });
  hero.addEventListener('pointerleave', () => { if (!held2) handAt = Math.min(handAt, performance.now() - 3500); });
  hero.addEventListener('pointerdown', event => {
    if (event.button || event.target.closest('button, a, input, .player') || event.pointerType === 'touch' && !event.target.closest('#finder')) return;
    held2 = true; pilot.fire = pilot.boost = true; steer(event); try { hero.setPointerCapture(event.pointerId); } catch {}
  });
  for (const end of ['pointerup', 'pointercancel']) hero.addEventListener(end, () => { held2 = pilot.fire = pilot.boost = false; });
  $('fly').textContent = touch ? 'Drag here to fly' : 'Move your mouse to fly';
} else $('fly').remove();
flight.onkill = streak => {
  if (pilot.on) { own++; note(streak > 1 ? `You got a ${streak > 2 ? 'triple' : 'double'} takedown` : 'You got a takedown', playing.still); }
  hero.classList.remove('hit'); void hero.offsetWidth; hero.classList.add('hit');
};

// The strip below the game holds its last seconds. New pictures come in on the right, and the oldest ones fall off on the left.
const each = LONG / 18, shots2 = []; let nextShot = 0;
function shootStrip(t) {
  const old = shots2.length > 20 ? shots2.shift().c : null, c = old || document.createElement('canvas'), pen = c.getContext('2d', { alpha: false }); if (!old) { c.width = 160; c.height = 90; } pen.imageSmoothingQuality = 'high';
  const W = world.w, H = world.h, h = H * .86, w = Math.min(W, h * 16 / 9); pen.drawImage(paper, clamp((look1.shift[0] + 1) / 2 * W - w / 2, 0, W - w), paper.height - H + clamp((1 - look1.shift[1]) / 2 * H - h / 2, 0, H - h), w, h, 0, 0, 160, 90);
  shots2.push({ t, c });
}
function drawStrip(end) {
  const c = $('strip'), dots = Math.min(devicePixelRatio || 1, 2), W = Math.round(c.clientWidth * dots), H = Math.round(c.clientHeight * dots); if (!W) return; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const k = W / LONG, wide = each * k; stripPen.clearRect(0, 0, W, H); for (const { t, c: p } of shots2) { const x = W - (end - t) * k; if (x > -wide) { const crop = Math.min(1, wide / H / (16 / 9)), tall = Math.min(1, 16 / 9 / (wide / H)); stripPen.drawImage(p, 80 - 80 * crop, 45 - 45 * tall, 160 * crop, 90 * tall, x, 0, wide + 1, H); } }
  for (const { t, name } of flight.heard) if (name === 'boom') { const x = W - (end - t) * k, y = H * .5, r = 11 * dots; if (x < -r) continue; stripPen.fillStyle = '#fff'; stripPen.fillRect(x - dots, 0, 2 * dots, H); stripPen.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * .38 : r; stripPen.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } stripPen.closePath(); stripPen.fillStyle = '#ff5549'; stripPen.strokeStyle = '#fff'; stripPen.lineWidth = 2 * dots; stripPen.stroke(); stripPen.fill(); }
}
// Dragging the strip winds the real game back. Letting go runs it forward again.
let backAgain; seek.max = LONG; seek.value = LONG;
seek.oninput = () => { turning = false; winding = true; ago = LONG - seek.value; flight.redraw = true; clearTimeout(backAgain); if (!held3) backAgain = setTimeout(() => { winding = false; }, 1300); note('You went back in time', playing.still); };
let held3 = false; seek.addEventListener('pointerdown', () => { held3 = true; clearTimeout(backAgain); }); for (const end of ['pointerup', 'pointercancel']) seek.addEventListener(end, () => { held3 = false; clearTimeout(backAgain); backAgain = setTimeout(() => { winding = false; }, 350); });

function fitGame() {
  const r = hero.getBoundingClientRect(); if (!r.width) return; const f = $('finder').getBoundingClientRect(), g = $('aim')?.offsetParent ? $('aim').getBoundingClientRect() : { left: f.left + f.width / 2, top: f.top + f.height * .44 }, q = $('readout')?.offsetParent ? $('readout').getBoundingClientRect() : f, wide = r.width / r.height, dots = pixels(r.width, r.height), w = Math.round(r.width * dots), h = Math.round(r.height * dots), clear = Math.min(devicePixelRatio || 1, 2);
  look1 = { w, h, shift: [(g.left - r.left) / r.width * 2 - 1, 1 - (g.top - r.top) / r.height * 2], zoom: clamp(wide / 1.15, .5, 1), box: [(q.left - r.left) / r.width, (q.top - r.top) / r.height, (q.right - r.left) / r.width, (q.bottom - r.top) / r.height] };
  if ($('back').width !== w || $('back').height !== h) { for (const id of ['back', 'ship']) { $(id).width = w; $(id).height = h; } }
  const a = Math.round(r.width * clear), b = Math.round(r.height * clear); if ($('hud').width !== a || $('hud').height !== b) { $('hud').width = a; $('hud').height = b; } fitted = [innerWidth, innerHeight, level, devicePixelRatio, r.height].join();
}
let fitted = '', late = 0; new ResizeObserver(() => { fitted = ''; }).observe(hero); document.fonts?.ready.then(() => { fitted = ''; });
function fly(gone) {
  late = Math.min(.25, late + gone); if (!world.compiled() || world.busy()) return; gone = late; late = 0; if (world.id !== playing.id) world.set(playing.id);
  if (!flight.drawn) { // the strip is full from the start
    for (let i = 0; i < 18; i++) { const back = LONG - i * each; world.draw(flight.back(back), { w: 480, h: 270 }); const was = look1; look1 = { shift: [0, 0] }; shootStrip(flight.state.t - back); look1 = was; } nextShot = flight.state.t; flight.drawn = true; root.classList.add('game-ready');
  }
  if (!fitted) fitGame(); else if (fitted !== [innerWidth, innerHeight, level, devicePixelRatio, hero.offsetHeight].join() && !fitted.startsWith([innerWidth, innerHeight, level, devicePixelRatio].join())) fitGame();
  if (pilot.on && !held2 && performance.now() - handAt > 5000) pilot.on = false;
  if (running && !winding && ago <= 0) {
    flight.step(gone, pilot); for (const x of flight.heard) if (x.t > heardTo) gameSound.say(x); heardTo = flight.state.t; gameSound.speed(flight.state.speed / 42); if (pilot.on) flown += gone; pace(gone);
    if (turning && flight.state.t - flight.since > 9 && !document.hidden) { flight.since = flight.state.t; pickGame(games[(games.indexOf(playing) + 1) % games.length]); world.set(playing.id); if (!root.classList.contains('locked')) follow(); }
  } else if (!winding && ago > 0) ago = Math.max(0, ago - gone * 11); else if (!flight.redraw) return;
  flight.redraw = false; const s = ago > 0 ? flight.back(ago) : flight.state, over = innerWidth > 900 || innerWidth > innerHeight;
  world.draw(s, { w: look1.w, h: look1.h, shift: look1.shift, zoom: look1.zoom, front: over ? near2 : null }); world.copy(sky); if (!over) near2.clearRect(0, 0, 1, 1);
  if (ago <= 0 && flight.state.t >= nextShot) { shootStrip(nextShot); nextShot += each; } drawStrip(flight.state.t);
  const c = $('hud'); marks.clearRect(0, 0, c.width, c.height); drawHud(marks, s, world, { box: look1.box, words: (look1.box[3] - look1.box[1]) * hero.offsetHeight > 130, big: (devicePixelRatio > 1 ? 1 : 1.05) * (innerWidth > 900 ? 1 : .62), hero: flown > 1.6 || touch ? true : 'new', at: innerWidth > 900 ? .2 : .42, own: pilot.on && ago <= 0 });
  film.style.setProperty('--p', 1 - ago / LONG); if (!winding) seek.value = LONG - ago; $('clock').textContent = ago > .04 ? '−' + ago.toFixed(1) + ' s' : stamp(s.t * 1000) + '.' + String(Math.floor(s.t * 100) % 100).padStart(2, '0'); $('fly')?.classList.toggle('gone', flown > 1.6);
}
flight.since = flight.state.t;

/* The story: scrolling plays the moment, stops it, then winds it back */
const story = $('story'), frame = $('frame'), lines = [...$('lines').children], keys = document.querySelector('.big'), back2 = frame.querySelector('.back');
const part = (x, a, b) => clamp((x - a) / (b - a));
const span = 3.7, times = [[.02, .27], [.31, .5], [.575, .745], [.8, 1.1]];
let now = 0, spot = 0, caught = false, storyAt = 0;
// Writes a style only when it changed, so the browser has nothing to do on quiet pictures.
const kept = new WeakMap();
function put(element, name, value) {
  let old = kept.get(element); if (!old) kept.set(element, old = {}); value = String(value); if (old[name] === value) return;
  old[name] = value; element.style.setProperty(name, value);
}
// Forwards the video really plays, up to four times faster when you scroll on, and it doesn't stop when you do. Jumping from picture to picture looks choppy.
// Only winding back jumps, softened by the clock and not by the picture: screens show 60 of them a second, or 144, or more.
function wind(x, gone) {
  if (rewind.readyState < 2) return;
  if (x > .52 && x < .79) {
    if (!rewind.paused) rewind.pause();
    now += (spot - now) * (1 - Math.exp(-gone / 130));
    if (!rewind.seeking && Math.abs(rewind.currentTime - now) > .016) rewind.currentTime = now;
    return;
  }
  if (rewind.seeking) return;
  now = rewind.currentTime;
  if (now >= span - .03) {
    if (x < .29 || x > .79) rewind.currentTime = now = 0; else { if (!rewind.paused) rewind.pause(); return; } // "And nobody was recording."
  }
  const speed = Math.round(clamp((spot - now) * 3, 1, 4) * 4) / 4;
  if (rewind.playbackRate !== speed) rewind.playbackRate = speed;
  if (rewind.paused) rewind.play().catch(() => {});
}
rewind.addEventListener('loadeddata', () => { if (storyAt) rewind.currentTime = now = spot; });
const soft = x => x * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t;
// While it winds back, the picture is one of sixteen on a big reel that turns the wrong way.
const reel = (() => {
  const canvas = $('reel'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true }), many = 16; let ready = false;
  if (!gl) return { load() {}, draw() { return false; } };
  const program = gl.createProgram(), places = {}, set = (name, ...v) => gl['uniform' + v.length + 'f'](places[name] ??= gl.getUniformLocation(program, name), ...v);
  for (const [type, code] of [[gl.VERTEX_SHADER, `#version 300 es
in vec3 a;uniform float turn,wide,tall,tilt,far,shape,up;out vec2 q;out float deep;flat out float i;
void main(){float c=fract(a.x/${many}.-turn+.5)-.5,g=(c+(a.y-.5)*wide/6.28318)*6.28318;vec3 p=vec3(sin(g),(a.z-.5)*tall,cos(g));q=a.yz;i=a.x;deep=p.z;
float s=sin(tilt),k=cos(tilt);vec3 v=vec3(p.x,p.y*k-p.z*s,p.y*s+p.z*k);float d=far-v.z;gl_Position=d<.04?vec4(9,9,9,1):vec4(v.x*3./shape,v.y*3.+up*d,0,d);}`], [gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;in vec2 q;in float deep;flat in float i;uniform sampler2D t;uniform float shape,part,show;out vec4 o;
void main(){if((deep<0.)!=(part<.5))discard;vec2 z=vec2(shape,1.),e=abs((q-.5)*z)-z*.5+.05;float d=length(max(e,0.))+min(max(e.x,e.y),0.)-.05,w=fwidth(d),al=1.-smoothstep(-w,w*.4,d);
vec2 u=q-.5;float s=shape/1.7778;u*=s<1.?vec2(s,1.):vec2(1.,1./s);u=clamp(u+.5,.004,.996);if(!gl_FrontFacing)u.x=1.-u.x;
vec3 c=texture(t,vec2((mod(i,4.)+u.x)/4.,(floor(i/4.)+1.-u.y)/4.)).rgb;c*=mix(.2,.86,smoothstep(-1.,1.,deep));o=vec4(c,1)*al*show;}`]]) { const part = gl.createShader(type); gl.shaderSource(part, code); gl.compileShader(part); if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(part)); gl.attachShader(program, part); }
  gl.linkProgram(program); gl.useProgram(program);
  const points = []; for (let i = 0; i < many; i++) for (let n = 0; n < 8; n++) { const l = n / 8, r = (n + 1) / 8; points.push(i, l, 0, i, r, 0, i, l, 1, i, l, 1, i, r, 0, i, r, 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); smoothTexture(gl);
  return {
    load(address) { const pictures = new Image(); pictures.onload = () => { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pictures); ready = true; } catch { ready = false; } }; pictures.src = address; },
    // 'size' is how much of the screen the picture in front fills. The reel is placed so its front picture has exactly that size.
    draw(turn, size, out) {
      canvas.style.opacity = ready ? clamp(out * 2.4) : 0; if (!ready || out <= 0) return ready;
      const sharp = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * sharp), h = Math.round(canvas.clientHeight * sharp); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const shape = w / h, wide = 6.28318 / many * .93, tilt = .3 * out, near = wide / 2 * 3 / (shape * size);
      set('turn', turn); set('wide', wide); set('tall', wide / shape); set('tilt', tilt); set('far', near + Math.cos(tilt)); set('shape', shape); set('up', Math.sin(tilt) * 3 / near); set('show', 1);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const part of [0, 1]) { set('part', part); gl.drawArrays(gl.TRIANGLES, 0, many * 48); }
      return true;
    },
  };
})();
let storySeen = false, screenSeen = false;
watchView(story, 0, seen => {
  storySeen = seen;
  if (!seen) { rewind.pause(); storyAt = 0; }
});
watchView($('screen'), 0, seen => { screenSeen = seen; });
function tell() {
  const tall = story.offsetHeight, top = tall && story.getBoundingClientRect().top, room = tall - innerHeight, time = performance.now();
  if (!tall || top > innerHeight || top < -tall) { if (!rewind.paused) rewind.pause(); storyAt = 0; return; } // put away after a clip, or not on the screen
  const x = clamp(-top / room);
  spot = x < .52 ? part(x, 0, .3) * span : span - part(x, .52, .78) * (span - .25);
  if (x > .8) spot = .25 + part(x, .8, 1) * .55;
  wind(x, storyAt ? Math.min(100, time - storyAt) : 16); storyAt = time;
  const hits = now < .85 || x > .79 || top > innerHeight * .35 ? '' : now < 1.72 ? 'Takedown' : now < 2.92 ? 'Double takedown' : 'Triple takedown';
  if ($('feat').textContent !== hits) { $('feat').textContent = hits; $('feat').classList.remove('hit'); void $('feat').offsetWidth; $('feat').classList.add('hit'); }
  const grey = part(x, .29, .35) * (1 - part(x, .53, .6));
  put($('moment'), 'filter', grey ? `grayscale(${grey}) brightness(${1 - grey * .45})` : 'none');
  put(back2, 'opacity', part(x, .52, .56) * (1 - part(x, .74, .79)));
  const small = part(x, .84, 1), out = soft(part(x, .5, .6)) * (1 - soft(part(x, .73, .81))), gate = innerWidth < 900 ? .56 : .42;
  const size = reel.draw(now / 3.733, 1 - out * (1 - gate), out) ? 1 - out * (1 - gate) : 1;
  put(frame, '--z', size * (1 - small * .14)); put(frame, '--r', small * 34 + (1 - size) * 60 + 'px'); put(frame, '--shade', 1 - out); frame.classList.toggle('gate', size < .9);
  lines.forEach((line, i) => {
    const [a, b] = times[i], on = i ? part(x, a, a + .035) : part(top, innerHeight * .5, innerHeight * .1);
    const off = part(x, b - .035, b);
    put(line, 'opacity', on * (1 - off)); put(line, 'transform', `translateY(${(1 - on) * 34 - off * 34}px)`);
  });
  const press = x > .88;
  keys.classList.toggle('down', press && x < .92);
  $('story-saved').classList.toggle('on', x > .91);
  if (press && !caught) { caught = true; note('You saw it get saved', playing.still); }
  if (!press) caught = false;
}

/* The guide: trim, mute, save. The page shows it first, then it is the visitor's turn. */
const demo = $('demo'), from = $('from'), to = $('to'), full = 8.2;
// How loud each track really is, measured from the files, one letter for each twentieth of a second.
const tracks = {
  Game: { tone: '#ffb438', level: '012445787887677767667665667676766667766566776666766866766676766667676679a977aa997ba9nmqrtqlhgeccc99ba9mkmqulpkgbbecaa6aa978ba8rruszxtllifcdc996778767676566654421100' },
  Microphone: { tone: '#3fd79b', voice: $('friend'), level: '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000azjd9sga8pga864322100jha7vpfalrfa754321101eb865ljc865yid975310000000000000000' },
  Discord: { tone: '#8f9aff', voice: $('me'), level: '00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000' },
};
// Where the noise is on the microphone, in seconds. The recording of the knocks is called friend.m4a, because it was on a friend’s side before.
const NOISE = [4.3, 7.4];
for (const [name, track] of Object.entries(tracks)) {
  const row = document.createElement('div');
  row.className = 'row'; row.dataset.row = name; row.style.setProperty('--tone', track.tone);
  const count = track.level.length;
  const bars = [...track.level].map((letter, i) => { const tall = 1.5 + parseInt(letter, 36) * .88; const at = i / count * full; return `<rect${name === 'Microphone' && at > NOISE[0] - .05 && at < NOISE[1] ? ' class="bad"' : ''} x="${i * 4 + .9}" y="${20 - tall / 2}" width="2.3" height="${tall}" rx="1"/>`; }).join('');
  row.innerHTML = `<button aria-pressed="false" aria-label="Mute all of ${name}"><svg><use href="#i-on"/></svg>${name}</button><div class="lane"><svg viewBox="0 0 ${count * 4} 40" preserveAspectRatio="none" aria-hidden="true">${bars}</svg></div>`;
  Object.assign(track, { row, lane: row.lastChild, button: row.firstChild, off: false, quiet: [] });
  track.button.onclick = () => { setOff(track, !track.off); fx.hush(); if (name === 'Microphone' && track.off) muted(); };
  track.lane.onpointerdown = event => {
    if (event.button) return;
    if (raw) before(false);
    const old = event.target.closest('.hush');
    const at = e => { const r = track.lane.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width) * full; };
    const start = at(event);
    let piece;
    track.lane.setPointerCapture(event.pointerId);
    track.lane.onpointermove = e => {
      const end = at(e);
      if (!piece && Math.abs(end - start) < .1) return;
      piece ??= hush(track, start, end);
      size(piece, start, end);
    };
    const stop = e => {
      track.lane.onpointermove = track.lane.onpointerup = track.lane.onpointercancel = null;
      if (e.type === 'pointercancel') { if (piece) drop(track, piece); return; }
      if (!piece) { if (old) drop(track, track.quiet.find(x => x.box === old)); return; }
      if (piece.b - piece.a < .25) return drop(track, piece);
      fx.hush();
      if (name === 'Microphone' && covered(track)) muted();
    };
    track.lane.onpointerup = track.lane.onpointercancel = stop;
  };
  $('rows').append(row);
}
// The game's row shows the sound of the clip that is in the editor
function barsOf(track) { track.lane.querySelector('svg').innerHTML = [...track.level].map((letter, i) => { const tall = 1.5 + parseInt(letter, 36) * .88; return `<rect x="${i * 4 + .9}" y="${20 - tall / 2}" width="2.3" height="${tall}" rx="1"/>`; }).join(''); }
const mark = document.createElement('div');
mark.className = 'noise'; mark.innerHTML = '<span>Mom</span>';
mark.style.left = NOISE[0] / full * 100 + '%'; mark.style.width = (NOISE[1] - NOISE[0]) / full * 100 + '%';
tracks.Microphone.lane.append(mark);
const talk = { friend: tracks.Microphone, me: tracks.Discord };
function setOff(track, off) {
  track.off = off; track.row.classList.toggle('off', off);
  track.button.setAttribute('aria-pressed', off); icon(track.button, off ? 'off' : 'on');
}
function hush(track, a, b) {
  const piece = { a, b, box: document.createElement('div') };
  piece.box.className = 'hush'; piece.box.textContent = 'Muted'; piece.box.title = 'Click to bring the sound back';
  track.lane.append(piece.box); track.quiet.push(piece);
  return piece;
}
function size(piece, a, b) {
  piece.a = Math.min(a, b); piece.b = Math.max(a, b);
  piece.box.style.left = piece.a / full * 100 + '%'; piece.box.style.width = (piece.b - piece.a) / full * 100 + '%';
}
function drop(track, piece) { if (!piece) return; piece.box.remove(); track.quiet = track.quiet.filter(x => x !== piece); }
// Before and after: "before" plays the whole replay with nothing muted.
let raw = false;
function before(on) {
  raw = on; demo.classList.toggle('raw', on);
  $('was').setAttribute('aria-pressed', on); $('is').setAttribute('aria-pressed', !on);
}
const first = () => raw ? 0 : Number(from.value), final = () => raw ? full : Number(to.value);
$('was').onclick = () => { before(true); clip.currentTime = 3.9; play(); note('You heard the difference'); };
$('is').onclick = () => { before(false); clip.currentTime = first(); play(); };
const silent = (track, t) => raw ? false : track.off || track.quiet.some(x => t >= x.a && t <= x.b);
// At least half of the noise inside the cut has to be gone.
function covered(track) {
  let said = 0, gone = 0;
  for (let t = NOISE[0]; t < NOISE[1]; t += .1) if (t >= from.value && t <= to.value) { said++; gone += silent(track, t); }
  return !said || gone / said > .5;
}
const muted = () => { note('You muted the noise'); done(2); };

let step = 1, showing = 0, shown = false, explained = false; // showing is the number of the running demonstration, 0 for none
const tips = {
  watch: ['Keep the best part.', 'Hear Mom knocking? We can mute that.', 'Noise gone. Now save it.'],
  yours: ['Your turn. Drag a red handle.', 'That’s Mom knocking. Hold and slide across it.', 'Noise gone. Now save it.'],
};
function show() {
  demo.dataset.step = showing ? 0 : step; demo.classList.toggle('noisy', step === 2);
  [...$('steps').children].forEach((item, i) => { item.className = i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''; });
  $('save-clip').textContent = step < 4 ? 'Save clip' : 'Saved';
  $('save-clip').classList.toggle('ok', step > 3);
  $('tip').textContent = step < 4 ? tips[showing ? 'watch' : 'yours'][step - 1] : showing ? 'That’s it. Try it, or keep going.' : 'You made a clip!';
  $('mine').textContent = showing ? 'Let me try' : 'Show me';
  $('compare').hidden = showing || step < 4;
  // Once it has all been explained, the way on is always there.
  $('next').hidden = step < 4 && !explained || showing && !explained;
}
// Doing a later step early is fine, so it only ever moves forward.
function done(number) { if (number >= step) { step = number + 1; show(); } }
function range() {
  $('trim').style.setProperty('--a', from.value / full);
  $('trim').style.setProperty('--b', to.value / full);
  $('length').textContent = (to.value - from.value).toFixed(1) + ' s';
}
for (const handle of [from, to]) {
  handle.oninput = () => {
    if (raw) before(false);
    if (handle === from) from.value = Math.min(from.value, to.value - 1); else to.value = Math.max(to.value, Number(from.value) + 1);
    clip.pause();
    clip.currentTime = Math.min(handle.value, full - .1);
    range();
  };
  handle.onchange = () => { note('You trimmed a clip'); done(1); clip.currentTime = Number(from.value); play(); };
}

/* Sound of the clip. The game's sound is in the video, and the two other tracks follow it. */
const loud = () => heard && wanted;
function label() {
  icon($('sound'), loud() ? 'on' : 'off');
  $('sound').querySelector('span').textContent = loud() ? 'Sound on' : 'Turn the sound on';
}
function voices() {
  const t = clip.currentTime, noisy = t > NOISE[0] - .1 && t < NOISE[1] && !silent(tracks.Microphone, t);
  // The noise drowns the game, and the game comes back once it is muted.
  clip.volume = clamp(clip.volume + ((noisy ? .45 : 1) - clip.volume) * .12);
  const going = !clip.paused && !clip.seeking && loud();
  clip.muted = !loud() || silent(tracks.Game, t);
  for (const track of Object.values(talk)) {
    const voice = track.voice;
    voice.muted = silent(track, t);
    if (!going) { if (!voice.paused) voice.pause(); continue; }
    if (Math.abs(voice.currentTime - t) > .18 && !voice.seeking) voice.currentTime = t;
    if (voice.paused && t < full - .15) voice.play().catch(() => {});
  }
}
// The picture says it too, for people with the sound off.
let saying = '';
function captions() {
  const t = clip.currentTime, now = t < NOISE[0] || t > NOISE[1] ? '' : silent(tracks.Microphone, t) ? 'Noise muted' : 'Mom is knocking';
  if (now === saying) return;
  saying = now;
  $('says').hidden = !now; $('says').classList.toggle('gone', now === 'Noise muted');
  $('says').querySelector('use').setAttribute('href', now === 'Noise muted' ? '#i-off' : '#i-on');
  $('says').querySelector('span').textContent = now;
}
// Each row's little speaker beats with its own sound.
function levels() {
  if (!near) return;
  for (const track of Object.values(tracks)) {
    const spot = Math.min(track.level.length - 1, Math.floor(clip.currentTime / full * track.level.length)), v = clip.paused || silent(track, clip.currentTime) ? 0 : parseInt(track.level[spot], 36) / 35;
    track.row.style.setProperty('--v', v.toFixed(2));
  }
}
let near = false;
// The clip may only run while it is on screen, in the open tab, with the video below stopped.
const awake = () => near && !document.hidden && $('movie').paused;
function play() {
  if (!awake()) return;
  clip.play().catch(error => {
    if (error.name !== 'NotAllowedError') return; // a pause right after a play is not a problem
    heard = false; label(); clip.muted = true; clip.play().catch(() => {});
  });
}
const allow = event => { if (heard || !event.isTrusted || event.target.closest?.('#sound')) return; heard = true; label(); };
addEventListener('pointerup', allow, true);
addEventListener('keydown', event => { if (event.key !== 'Escape' && event.key !== 'Tab') allow(event); }, true);
$('sound').onclick = () => { if (heard) wanted = !wanted; else { heard = wanted = true; } label(); play(); };
clip.onended = () => { clip.currentTime = first(); play(); };
watchView(clip, .3, seen => { near = seen; if (near && (!calm || shown)) play(); else clip.pause(); });
document.addEventListener('visibilitychange', () => { stage(); if (document.hidden) { clip.pause(); movie.pause(); voices(); } else if (!calm || shown) play(); });

$('save-clip').onclick = () => { if (step > 3) return; fx.save(); if (!showing) note('You saved a clip', playing.still); done(3); };
function reset() {
  step = 1; before(false);
  from.value = 0; to.value = full;
  for (const track of Object.values(tracks)) { setOff(track, false); while (track.quiet.length) drop(track, track.quiet[0]); }
  range(); show();
  clip.currentTime = 0;
  play();
}
const hand = $('hand');
let runs = 0, handX = 0, handY = 0;
// The hand does the three steps once. A click or key inside the editor stops it at once.
async function watch() {
  shown = true;
  if (calm) return yours();
  const run = showing = ++runs;
  reset();
  const check = () => { if (run !== showing) throw 'stopped'; };
  // It waits for people who scroll away, and goes on when they are back.
  const here = async () => { while (!awake()) { await new Promise(go => setTimeout(go, 150)); check(); } };
  const wait = async ms => { await new Promise(go => setTimeout(go, ms)); check(); await here(); };
  const at = (element, x = .5) => {
    const b = element.getBoundingClientRect(), home = demo.getBoundingClientRect();
    return [b.left - home.left + b.width * x, b.top - home.top + b.height * .55];
  };
  const put = () => { hand.style.transform = `translate(${handX - 8}px, ${handY - 3}px)`; };
  const glide = async ([x, y], time, also) => {
    await here();
    const x0 = handX, y0 = handY, start = performance.now();
    for (let p = 0; p < 1;) {
      await new Promise(requestAnimationFrame); check();
      p = Math.min(1, (performance.now() - start) / time);
      const ease = p * p * (3 - 2 * p);
      handX = x0 + (x - x0) * ease; handY = y0 + (y - y0) * ease; put();
      also?.(ease);
    }
  };
  try {
    [handX, handY] = at(clip); put();
    await wait(2100); // a moment to look around
    hand.classList.add('on');
    await glide(at($('trim'), 0), 700); await wait(150);
    await glide(at($('trim'), 4.1 / full), 1300, p => { from.value = 4.1 * p; clip.pause(); clip.currentTime = Number(from.value); range(); });
    await wait(200);
    clip.currentTime = 4.1; play(); done(1);
    await wait(2400); // long enough to hear the noise and read what it is
    const lane = tracks.Microphone.lane;
    await glide(at(lane, 4.2 / full), 700); await wait(200);
    const piece = hush(tracks.Microphone, 4.2, 4.2);
    await glide(at(lane, 7.4 / full), 1300, p => size(piece, 4.2, 4.2 + 3.2 * p));
    fx.hush(); clip.currentTime = 4.1; play();
    await wait(2600); done(2);
    await glide(at($('save-clip')), 800); await wait(250);
    $('save-clip').click(); await wait(600);
    hand.classList.remove('on');
    explained = true; show();
  } catch (reason) { if (reason !== 'stopped') throw reason; }
}
function yours() { showing = 0; if (calm) explained = true; shown = true; hand.classList.remove('on'); reset(); }
// Touching the editor takes over from where the hand was.
const takeOver = event => { if (showing && event.isTrusted && !event.target.closest('.tip, .sound')) { showing = 0; hand.classList.remove('on'); if (step > 3) reset(); else show(); } };
demo.addEventListener('pointerdown', takeOver, true);
demo.addEventListener('keydown', event => { if (event.key !== 'Tab') takeOver(event); }, true);
$('mine').onclick = () => showing ? yours() : watch();
// People who scroll here on their own get shown too.
watchView(demo, .6, seen => { if (seen && !shown && !flying) watch(); });

/* Alt + F8: the game stops, winds back, and the editor builds itself around it */
let flying = false, hide;
function save() {
  if (flying) return; flying = true; turning = false; movie.pause();
  const top = !root.classList.contains('clipped') && scrollY < innerHeight * .6, shot = document.createElement('canvas'), from = look1, strip = film.getBoundingClientRect(); shot.width = 1280; shot.height = 720;
  let picture = playing.still;
  if (top) {
    const c = $('back'), h = c.height, w = Math.min(c.width, h * 16 / 9), x = clamp((look1.shift[0] + 1) / 2 * c.width - w / 2, 0, c.width - w); if (flight.drawn) { shot.getContext('2d').drawImage(c, x, 0, w, h, 0, 0, 1280, 720); picture = shot.toDataURL('image/jpeg', .75); }
    ago = 0; world.set(playing.id); tape.load(flight.cut(LONG), true);
  } else { if (!tape.replay) follow(true); if (tape.drawn >= 0) { shot.getContext('2d').drawImage(clip, 0, 0, 1280, 720); picture = shot.toDataURL('image/jpeg', .75); } }
  const hits = tape.replay.hits.length; note('You kept the last 8 seconds', picture); keepClip(playing, '8 s', picture);
  setTimeout(fx.key); setTimeout(fx.save, 160); $('toast').hidden = false; clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, 2600);
  // The game and the story are over once there is a clip, so there is nothing to scroll back up to. The logo brings them back.
  root.classList.add('cut', 'clipped'); $('demo').dataset.hits = hits; scrollTo(0, scrollY + $('guide').getBoundingClientRect().top); requestAnimationFrame(() => root.classList.remove('cut')); $('guide-title').focus({ preventScroll: true });
  const end = () => { flying = false; tape.eye = null; root.classList.remove('arriving', 'winding'); watch(); };
  if (calm) return end();
  $('tip').textContent = 'Got it. Your last 8 seconds.'; freeze(); tape.going = false; tape.time = LONG; root.classList.add('arriving'); near = true;
  $('flash').animate([{ opacity: .9 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  if (top && innerWidth > 900) { // the strip under the game becomes the timeline of the editor
    const b = $('trim').getBoundingClientRect(); $('trim').animate([{ transformOrigin: '0 0', transform: `translate(${strip.left - b.left}px, ${strip.top - b.top}px) scale(${strip.width / b.width}, ${strip.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 800, delay: 60 + HOLD * 1000, easing: 'cubic-bezier(.3, .9, .2, 1)', fill: 'backwards' });
  }
  const to = tape.room(), begin = performance.now(), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, a = top && innerWidth > 900 ? from : to;
  (function go() {
    const t0 = (performance.now() - begin) / 1000, t = t0 - HOLD, k = ease(t / .9), back = ease((t - .35) / 1.35), still = clamp(t0 / HOLD), mid = ease(t0 / .5) * (1 - k); root.classList.toggle('frozen', t0 < HOLD); root.classList.toggle('winding', back > 0 && back < 1);
    tape.eye = { shift: [mix(a.shift[0], to.shift[0], k), mix(a.shift[1], to.shift[1], k)], zoom: mix(a.zoom, to.zoom, k), box: to.box, big: to.big, rich: mix(1.04, .42, ease(t0 / .3) * (1 - ease((t0 - HOLD + .35) / .5))) }; if (still < 1) tape.eye.round = still; tape.eye.shift = tape.eye.shift.map((x, i) => mix(x, [0, -.06][i], mid)); tape.words = t > .5; tape.time = (LONG - .24 * still) * (1 - back);
    if (back < 1) requestAnimationFrame(go); else { tape.words = true; end(); }
  })();
}
$('press').onclick = () => { unlock(); save(); };
addEventListener('keydown', event => { if (event.altKey && event.key === 'F8') { event.preventDefault(); unlock(); if (!event.repeat) save(); } });

/* The first screen stays put until the visitor clips the game, or picks somewhere to go. */
const button = $('press');
let quiet;
function nudge() {
  if (quiet) return;
  quiet = setTimeout(() => { quiet = 0; $('first').classList.remove('on'); button.classList.remove('nudge'); }, 1600);
  $('first').textContent = 'Clip the game first. Then keep going.';
  $('first').classList.add('on'); button.classList.add('nudge');
}
const down = event => { if (['ArrowDown', 'PageDown', 'End'].includes(event.key) && event.target.id !== 'seek' || event.key === ' ' && event.target === document.body) nudge(); };
const wheel = event => { if (event.deltaY > 0) nudge(); };
const leave = event => { if (event.target.closest('a[href^="#"]')) unlock(); };
const wander = event => { if (!event.target.closest('header, .hero')) unlock(); }; // the Tab key
const moved = () => { if (scrollY > 2) unlock(); }; // a reload part way down, or the browser's own search
const fits = () => { if (button.getBoundingClientRect().bottom > innerHeight - 8) unlock(); };
const watched = [['wheel', wheel], ['touchmove', event => { if (!event.target.closest?.('#finder')) nudge(); }], ['keydown', down], ['click', leave], ['focusin', wander], ['scroll', moved], ['resize', fits]];
for (const home of document.querySelectorAll('a[href="#top"]')) home.addEventListener('click', event => {
  if (!root.classList.contains('clipped')) return;
  event.preventDefault(); root.classList.add('cut'); root.classList.remove('clipped'); scrollTo(0, 0); requestAnimationFrame(() => root.classList.remove('cut'));
});
function unlock() {
  if (!root.classList.contains('locked')) return;
  root.classList.remove('locked'); $('first').classList.remove('on'); follow();
  for (const [name, act] of watched) removeEventListener(name, act, true);
}
if (!location.hash && scrollY < 3) {
  root.classList.add('locked');
  for (const [name, act] of watched) addEventListener(name, act, { capture: true, passive: true });
  fits();
} else follow();

/* Falera's "Download" button on Discord links to #get, the part about getting it. */
function answer() {
  if (location.hash === '#get') $('get').scrollIntoView({ behavior: 'instant' });
}
addEventListener('load', answer); answer();
if (location.hash === '#get') { // the parts above it are still finding their size
  const stay = new ResizeObserver(answer), stop = () => stay.disconnect(); stay.observe(document.body); setTimeout(stop, 4000);
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(type, stop, { once: true, passive: true });
}
// Parts can still grow while the page scrolls down to it, so it is put right at the end.
for (const link of document.querySelectorAll('a[href="#get"]')) link.addEventListener('click', () => addEventListener('scrollend', () => { if (Math.abs($('get').getBoundingClientRect().top) < 200) answer(); }, { once: true }));
const why = () => { $('warn').open = true; $('warn').scrollIntoView({ block: 'center' }); };
for (const link of document.querySelectorAll('a[href="#warn"]')) link.addEventListener('click', event => { event.preventDefault(); why(); });
if (location.hash === '#warn') addEventListener('load', why);

/* The video */
const movie = $('movie');
$('movie-play').onclick = () => { $('movie-play').hidden = true; movie.controls = true; movie.play().catch(() => {}); movie.focus(); note('You watched the video', 'media/film.jpg'); };
watchView(movie, .3, seen => { if (!seen) movie.pause(); });
movie.onplay = () => clip.pause();
movie.onpause = () => { if (!calm || shown) play(); };

/* Size limit. It changes by itself until the visitor picks one. */
let sized = false, sizeSeen = false;
const sizes = [...$('size').querySelectorAll('button')];
cardStack.watch($('size'), .6, seen => { sizeSeen = seen; });
if (!calm) setInterval(() => { if (sizeSeen && !sized && !document.hidden) sizeTo(sizes[(sizes.findIndex(x => x.getAttribute('aria-pressed') === 'true') + 1) % sizes.length]); }, 2600);
for (const button of sizes) button.onclick = () => { sized = true; sizeTo(button); };
function sizeTo(button) {
  for (const other of $('size').querySelectorAll('button')) other.setAttribute('aria-pressed', other === button);
  const size = Number(button.dataset.size);
  $('size').style.setProperty('--s', size / 64);
  $('size-now').textContent = size === 64 ? '64 MB, untouched' : `Under ${size} MB`;
}

/* Cover something up */
const blur = $('blur'), cover = $('cover');
let held = false; // true once the visitor has moved the box
function coverAt(x, y) {
  const c = cover.getBoundingClientRect();
  blur.style.left = clamp(x, 0, 1 - blur.offsetWidth / c.width) * 100 + '%'; blur.style.top = clamp(y, 0, 1 - blur.offsetHeight / c.height) * 100 + '%';
  const b = blur.getBoundingClientRect(), t = $('text').getBoundingClientRect();
  const both = Math.max(0, Math.min(b.right, t.right) - Math.max(b.left, t.left)) * Math.max(0, Math.min(b.bottom, t.bottom) - Math.max(b.top, t.top));
  const hidden = both > t.width * t.height * .85;
  const tip = hidden ? 'Nobody will ever know.' : held ? 'Drag the box over the message.' : 'You can move this box. Watch.';
  if ($('cover-tip').textContent !== tip) $('cover-tip').textContent = tip;
  blur.classList.toggle('known', held || hidden);
  if (hidden && held) note('You hid Mom’s message', 'media/frost.jpg');
}
const take = () => { held = true; $('cover-hand').classList.remove('on'); blur.classList.remove('yours'); blur.classList.add('known'); };
blur.onpointerdown = event => {
  take();
  blur.setPointerCapture(event.pointerId);
  const b = blur.getBoundingClientRect(), dx = event.clientX - b.left, dy = event.clientY - b.top;
  blur.onpointermove = e => { const c = cover.getBoundingClientRect(); coverAt((e.clientX - dx - c.left) / c.width, (e.clientY - dy - c.top) / c.height); };
  blur.onpointerup = blur.onpointercancel = () => { blur.onpointermove = null; };
};
for (const button of $('how').children) button.onclick = () => {
  for (const other of $('how').children) other.setAttribute('aria-pressed', other === button);
  blur.classList.toggle('solid', button.dataset.how === 'solid');
};
blur.onkeydown = event => {
  const way = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06] }[event.key];
  if (!way) return;
  event.preventDefault(); take();
  coverAt(blur.offsetLeft / cover.clientWidth + way[0], blur.offsetTop / cover.clientHeight + way[1]);
};

// The first time it comes into view, the box covers the message by itself, goes back, and it is the visitor's turn.
let coverSeen = false, coverVisible = false, resumeCover;
cardStack.watch(cover, .7, async seen => {
  coverVisible = seen;
  if (seen) resumeCover?.();
  if (!seen || coverSeen || held) return;
  coverSeen = true;
  const pointer = $('cover-hand'), pause = ms => new Promise(go => setTimeout(go, ms));
  const go = async ([x0, y0], [x1, y1], time) => {
    let start = performance.now();
    for (let p = 0; p < 1 && !held;) {
      await new Promise(requestAnimationFrame);
      if (!coverVisible && !held) {
        const away = performance.now();
        await new Promise(resolve => { resumeCover = resolve; });
        resumeCover = null;
        start += performance.now() - away;
      }
      if (held) return;
      p = Math.min(1, (performance.now() - start) / time);
      const ease = p * p * (3 - 2 * p), x = x0 + (x1 - x0) * ease, y = y0 + (y1 - y0) * ease;
      coverAt(x, y);
      pointer.style.transform = `translate(${blur.offsetLeft + blur.offsetWidth * .72}px, ${blur.offsetTop + blur.offsetHeight * .62}px)`;
      if (x0 === x1 && y0 === y1) return pause(time); // The hand is waiting. No need to move the box again.
    }
  };
  if (!calm) {
    const w = cover.clientWidth, h = cover.clientHeight, text = $('text');
    const from = [blur.offsetLeft / w, blur.offsetTop / h], to = [(text.offsetLeft + text.offsetWidth / 2 - blur.offsetWidth / 2) / w, (text.offsetTop + text.offsetHeight / 2 - blur.offsetHeight / 2) / h];
    await go(from, from, 900);
    if (!held) pointer.classList.add('on');
    await go(from, from, 700); await go(from, to, 1200); if (!held) await pause(1500); await go(to, from, 900);
    pointer.classList.remove('on');
  }
  if (held) return;
  blur.classList.add('yours');
  $('cover-tip').textContent = 'Your turn. Cover the message.';
});

/* The Discord status, in the same words the app sends */
const moods = [
  { pick: 'Playing Low Orbit', name: 'Low Orbit with Falera', line: 'Clipping Low Orbit', art: 'orbit', world: 'orbit', film: 'night', since: 41 },
  { pick: 'Recording Salt Flats', name: 'Salt Flats with Falera', line: 'Recording Salt Flats', art: 'rose', world: 'rose', film: 'rose', since: 1284 },
  { pick: 'Game name hidden', name: 'A game with Falera', line: 'Clipping a game', art: 'logo', world: 'moss', film: 'moss', since: 367, plain: true },
  { pick: 'No game open', name: 'Screen Recording with Falera', line: 'Clipping Screen Recording', art: 'screen', world: 'frost', film: 'frost', since: 95 },
];
const file = name => ({ logo: 'media/logo.png', screen: 'media/screen.png' })[name] || `media/${name}.jpg`;
let worldSeen = false, mood = moods[0], moodAt = performance.now(), chosen = false;
for (const item of moods) {
  item.button = document.createElement('button'); item.button.textContent = item.pick;
  item.button.onclick = () => { chosen = true; setMood(item); note('You tried the Discord status', 'media/orbit.jpg'); };
  item.back = document.createElement('video'); Object.assign(item.back, { muted: true, loop: true, playsInline: true, preload: 'none', poster: file(item.world) }); item.back.tabIndex = -1;
  $('moods').append(item.button); $('worlds').append(item.back);
}
function setMood(item) {
  mood = item; moodAt = performance.now();
  for (const other of moods) { other.button.setAttribute('aria-pressed', other === item); other.back.classList.toggle('on', other === item); }
  $('a-name').textContent = item.name; $('a-line').textContent = item.line;
  $('a-art').src = file(item.art); $('a-badge').hidden = !!item.plain;
  $('banner').style.backgroundImage = `url(${file(item.world)})`;
  behind();
  $('activity').classList.remove('swap'); void $('activity').offsetWidth; $('activity').classList.add('swap');
  clock();
}
// Only the game that is showing runs, and only while it can be seen.
function behind() {
  for (const { back, film } of moods) {
    if (!calm && worldSeen && !document.hidden && back === mood.back) { if (!back.getAttribute('src')) back.src = `media/game-${film}.mp4`; back.play().catch(() => {}); } else back.pause();
  }
}
const clock = () => { $('a-time').textContent = stamp(item_time()); };
const item_time = () => mood.since * 1000 + performance.now() - moodAt;
setMood(mood);
setInterval(clock, 500);
watchView($('discord'), .15, on => { worldSeen = on; behind(); });
document.addEventListener('visibilitychange', behind);
let seen = false;
watchView($('profile'), .6, on => { seen = on; });
if (!calm) setInterval(() => { if (seen && !chosen && !document.hidden) setMood(moods[(moods.indexOf(mood) + 1) % moods.length]); }, 4200);

/* What this page kept. The list is always up to date, so it never grows and pushes the page around when someone reaches it. */
function keepLog() {
  const list = [did[0], ...did.slice(1).slice(-4), { at: performance.now() - begun, name: 'You got here' }];
  $('log').replaceChildren(...list.map(({ at, name, picture }) => {
    const item = document.createElement('li'), time = document.createElement('time');
    time.textContent = stamp(at);
    if (picture) item.style.backgroundImage = `linear-gradient(#0c0d1499, #0c0d1440), url("${picture}")`;
    item.append(time, name); return item;
  }));
}
watchView($('kept'), .15, seen => { if (seen) keepLog(); });
listed = true; keepLog();

/* Films inside the cards. Each one loads when it is almost on screen and runs only while it can be seen. */
// Puts a picture that the live game can draw in the place of a film
window.ownPicture = film => { if (film.after2) return film.after2; const c = document.createElement('canvas'); c.width = 640; c.height = 360; c.className = 'own'; c.readyState = 4; film.after2 = c; film.after(c); film.hidden = true; film.style.display = 'none'; return c; };
for (const one of document.querySelectorAll('.cover video, #corner-game')) window.ownPicture(one);
const live = [...document.querySelectorAll('video[data-live]:not([hidden])')];
for (const one of live) new IntersectionObserver(list => {
  one.dataset.on = list.at(-1).isIntersecting ? 1 : '';
  if (calm) return;
  if (one.dataset.on && !document.hidden) { if (!one.getAttribute('src')) one.src = sharp && 'sharp' in one.dataset ? one.dataset.live.replace('.mp4', '-hd.mp4') : one.dataset.live; one.play().catch(() => {}); } else one.pause();
}, { rootMargin: '15%' }).observe(one);
document.addEventListener('visibilitychange', () => { for (const one of live) if (document.hidden) one.pause(); else if (one.dataset.on && !calm) one.play().catch(() => {}); });

/* The Replay page of the app, running. The ring is the sound of the last minute, and new sound is written over the oldest. */
const pen = $('ticks').getContext('2d'), many = 90, tones = { Game: '#ffb438', Microphone: '#3fd79b', Discord: '#8f9aff', Spotify: '#ec7be0' };
const levelsNow = { Game: 0, Microphone: 0, Discord: 0, Spotify: 0 };
const wave = (t, a, b) => Math.abs(Math.sin(t * a) * Math.sin(t * b + 1)) ;
const listen = t => {
  levelsNow.Game = .42 + .5 * wave(t, 2.3, 5.1); levelsNow.Microphone = wave(t, .31, .17) > .5 ? .35 + .6 * wave(t, 6.1, 3.3) : .03;
  levelsNow.Discord = wave(t + 9, .23, .41) > .52 ? .4 + .55 * wave(t, 5.3, 2.9) : .03; levelsNow.Spotify = wave(t + 4, .19, .29) > .75 ? .5 + .4 * wave(t, 4.1, 2) : .02;
  return Object.keys(levelsNow).reduce((a, b) => levelsNow[b] > levelsNow[a] ? b : a);
};
const ticks = Array.from({ length: many }, (_, i) => { const who = listen(i * .37); return { who, v: levelsNow[who] }; });
let writing = 0, wrote = 0, liveSeen = false, flash = 0, recording = 0;
$('meters').innerHTML = ['Game', 'Microphone', 'Discord'].map(name => `<div style="--tone:${tones[name]}"><b>${name}</b><span><i></i></span></div>`).join('');
const bars = [...$('meters').querySelectorAll('i')];
cardStack.watch($('live'), .1, seen => { liveSeen = seen; });
function drawTicks() {
  pen.clearRect(0, 0, 520, 520); pen.lineCap = 'round'; pen.lineWidth = 8;
  ticks.forEach(({ who, v }, i) => {
    const age = (writing - i + many) % many / many, a = i / many * Math.PI * 2 - Math.PI / 2, r = 186, long = 14 + v * 50 + (age < .02 ? 8 : 0);
    pen.globalAlpha = age > .97 ? .12 : 1 - age * .5; pen.strokeStyle = flash > 0 ? '#55dfa8' : tones[who];
    pen.beginPath(); pen.moveTo(260 + Math.cos(a) * r, 260 + Math.sin(a) * r); pen.lineTo(260 + Math.cos(a) * (r + long), 260 + Math.sin(a) * (r + long)); pen.stroke();
  });
  pen.globalAlpha = 1;
}
drawTicks();
let quick = 95; // how long one line of the ring takes. Longer replays fill more slowly
for (const button of $('keep').children) button.onclick = () => {
  for (const other of $('keep').children) other.setAttribute('aria-pressed', other === button);
  $('dial-time').textContent = button.dataset.time; quick = { '0:15': 45, '0:30': 65, '1:00': 95, '2:00': 150, '5:00': 230 }[button.dataset.time];
  note('You chose the replay length');
};
let hideToast;
function told(title, words) { const [b, i] = $('toast').querySelectorAll('b, i'); b.textContent = title; i.textContent = words; $('toast').hidden = false; clearTimeout(hide); clearTimeout(hideToast); hideToast = setTimeout(() => { $('toast').hidden = true; b.textContent = 'Replay saved'; i.textContent = playing.name; }, 2600); }
$('dial-save').onclick = () => { fx.key(); setTimeout(fx.save, 160); flash = 1; const long = $('dial-time').textContent; told('Replay saved', `${playing.name}, the last ${long}`); note('You saved a replay', playing.still); keepClip(playing, long); };
$('record').onclick = () => {
  fx.key(); const on = !recording;
  if (on) { recording = performance.now(); note('You pressed Record'); } else { const long = stamp(performance.now() - recording); recording = 0; told('Recording saved', `${playing.name}, ${long}`); keepClip(playing, long, playing.still, 'Recording'); }
  $('record').setAttribute('aria-pressed', on); $('record-text').textContent = on ? 'Stop recording' : 'Record the match'; $('record-time').textContent = '0:00';
};

/* The Clips page, running. Clips made on this page land here too. */
const shelf = [
  { name: 'Triple takedown', game: 'canyon', long: '6 s', size: '21 MB', day: 'Today', at: '11:36 PM', tag: 'Edited' },
  { name: 'Low Orbit', game: 'night', long: '1:00', size: '6.1 MB', day: 'Today', at: '8:15 PM' },
  { name: 'Frostline', game: 'frost', long: '48 s', size: '6.4 MB', day: 'Today', at: '7:02 PM', tag: 'Recording' },
  { name: 'Greenwake', game: 'moss', long: '30 s', size: '5.4 MB', day: 'Yesterday', at: '10:31 PM' },
  { name: 'Salt Flats', game: 'rose', long: '1:00', size: '6.7 MB', day: 'Yesterday', at: '9:07 PM' },
  { name: 'Canyon Run', game: 'canyon', long: '20 s', size: '64 MB', day: 'Yesterday', at: '8:44 PM' },
];
let used = false; // true once the visitor does something in the library
function place(item, first) {
  const box = item.box = document.createElement('div'); box.className = 'one' + (item.mine ? ' mine' : '');
  box.innerHTML = `<div class="pic"><video muted loop playsinline preload="none"></video><em></em>${item.tag ? `<b>${item.tag}</b>` : ''}</div><input aria-label="Clip name. Change it if you like." spellcheck="false" maxlength="40"><small></small>`;
  const [film, name] = [box.querySelector('video'), box.querySelector('input')];
  film.poster = item.picture || `media/still-${item.game}.jpg`; box.querySelector('em').textContent = item.long; box.querySelector('small').textContent = item.mine ? 'Just now, from this page' : `${item.at} · ${item.size}`;
  name.value = item.name; name.oninput = () => { used = true; item.name = name.value; note('You renamed a clip', film.poster); }; name.onkeydown = event => { if (event.key === 'Enter') name.blur(); };
  const start = () => { if (calm) return; if (!film.getAttribute('src')) film.src = `media/game-${item.game}.mp4`; film.play().catch(() => {}); };
  box.onpointerenter = start; box.onpointerleave = () => film.pause(); item.start = start; item.stop = () => film.pause();
  let day = $('days').querySelector(`[data-day="${item.day}"]`);
  if (!day) { day = document.createElement('section'); day.dataset.day = item.day; day.innerHTML = `<h3>${item.day}</h3><div class="grid"></div>`; $('days').append(day); }
  day.lastChild[first ? 'prepend' : 'append'](box);
}
for (const item of shelf) place(item);
function keepClip(one, long, picture, tag) {
  const item = { name: one.name, game: one.id, long, day: 'Today', mine: true, picture: picture || one.still, tag }; shelf.unshift(item); place(item, true);
  const mine = shelf.filter(x => x.mine); if (mine.length > 3) { const old = mine.at(-1); old.box.remove(); shelf.splice(shelf.indexOf(old), 1); }
  sift();
}
// Clips that don't fit the search leave, and the others slide into their places.
function sift(words = $('search').value) {
  cardStack.refresh();
  const was = new Map(shelf.map(x => [x, x.box.getBoundingClientRect()])); let left = 0;
  for (const item of shelf) { const fits = item.name.toLowerCase().includes(words.trim().toLowerCase()); item.box.hidden = !fits; left += fits; }
  for (const day of $('days').children) day.hidden = ![...day.lastChild.children].some(x => !x.hidden);
  $('found').textContent = left + (left === 1 ? ' clip' : ' clips');
  if (calm) return;
  for (const item of shelf) {
    if (item.box.hidden) continue; const a = was.get(item), b = item.box.getBoundingClientRect();
    if (!a.width) item.box.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
    else if (a.x !== b.x || a.y !== b.y) item.box.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2, .9, .3, 1)' });
  }
}
sift('');
$('search').oninput = () => { used = true; sift(); note('You searched the clips'); };
$('library').addEventListener('pointerdown', () => { used = true; }, true);
// It shows itself once: it searches, finds, and gives a clip a better name.
let sorted = false;
watchView($('library'), .5, async seen => {
  if (!seen || sorted || calm) return; sorted = true;
  const wait = ms => new Promise(go => setTimeout(go, ms)), search = $('search');
  const type = async (field, words, after) => { for (let n = 1; n <= words.length; n++) { if (used) return; field.value = words.slice(0, n); after?.(); await wait(95); } };
  await wait(900); await type(search, 'frost', sift); if (used) return;
  const hit = shelf.find(x => !x.box.hidden); hit?.start(); await wait(1700); hit?.stop(); if (used) return;
  search.value = ''; sift(); await wait(700); if (used) return;
  const best = shelf.find(x => x.name === 'Triple takedown'), name = best?.box.querySelector('input'); if (!name) return;
  best.box.classList.add('naming'); best.start(); await type(name, 'Best one yet'); if (!used) best.name = name.value; await wait(1500); best.box.classList.remove('naming'); best.stop();
});

/* Zoom */
const look = $('look'), zoomed = window.ownPicture($('zoomed')), map = $('map').getContext('2d'), spotAt = { x: .5, y: .62 };
let closer = 1, closerNow = 1, zoomOwn = false, lookSeen = false, zoomFrom = 0;
cardStack.watch(look, .35, seen => { lookSeen = seen; zoomFrom = performance.now(); });
$('zoom').oninput = () => { zoomOwn = true; closer = +$('zoom').value; note('You zoomed in', 'media/still-moss.jpg'); };
$('zoom-reset').onclick = () => { zoomOwn = true; closer = 1; $('zoom').value = 1; };
look.onpointerdown = event => {
  zoomOwn = true; look.setPointerCapture(event.pointerId); if (closer === 1) { closer = 2; $('zoom').value = 2; }
  let { clientX: x, clientY: y } = event;
  look.onpointermove = e => { const edge = .5 / closer; spotAt.x = clamp(spotAt.x - (e.clientX - x) / look.clientWidth / closer, edge, 1 - edge); spotAt.y = clamp(spotAt.y - (e.clientY - y) / look.clientHeight / closer, edge, 1 - edge); x = e.clientX; y = e.clientY; note('You looked around', 'media/still-moss.jpg'); };
  look.onpointerup = look.onpointercancel = () => { look.onpointermove = null; };
};
let mapAt = 0, spotWas = ''; const zoomStill = new Image(); if (calm) zoomStill.src = 'media/still-moss.jpg'; // without movement the film never loads, so the small picture was empty
function drawZoom(time) {
  if (!zoomOwn && !calm) { const t = (time - zoomFrom) / 1000 % 7; closer = t < 1.2 || t > 5.8 ? 1 : 2.7; spotAt.x = .5 + Math.sin(time / 900) * .06; spotAt.y = .62; $('zoom').value = closerNow; }
  closerNow += (closer - closerNow) * .09; if (Math.abs(closer - closerNow) < .004) closerNow = closer;
  const half = .5 / closerNow, x = clamp(spotAt.x, half, 1 - half), y = clamp(spotAt.y, half, 1 - half);
  zoomed.style.transform = `scale(${closerNow}) translate(${(.5 - x) * 100}%, ${(.5 - y) * 100}%)`;
  const says = (Math.round(closerNow * 10) / 10) + '×'; if ($('zoom-text').textContent !== says) $('zoom-text').textContent = says;
  if (zoomed.readyState > 1) { if (time - mapAt > 90 || time < mapAt) { mapAt = time; map.drawImage(zoomed, 0, 0, 192, 108); } } else if (calm) { const own = look.querySelector('canvas.own'), from = own?.width > 300 ? own : zoomStill; if (from.width) map.drawImage(from, 0, 0, 192, 108); }
  const spot = [x, y, half].map(v => v.toFixed(3)).join(); if (spot !== spotWas) { spotWas = spot; Object.assign($('map-box').style, { left: (x - half) * 100 + '%', top: (y - half) * 100 + '%', width: half * 200 + '%', height: half * 200 + '%' }); }
}

/* Old clips from another program. It isn't in the app yet, so this only shows the idea. */
const pour = $('pour'), pictures = ['canyon', 'frost', 'moss', 'rose', 'night', 'canyon', 'moss', 'rose', 'frost'];
pour.innerHTML = pictures.map((id, i) => `<img src="media/still-${id}.jpg" alt="" loading="lazy" style="--i:${i};--x:${i % 3};--y:${Math.floor(i / 3)}">`).join('');
let poured = false;
watchView($('bring'), .45, seen => { if (!seen || poured) return; poured = true; setTimeout(() => $('bring').classList.add('in'), calm ? 0 : 500); });
$('folder').onclick = () => { $('bring').classList.remove('in'); setTimeout(() => $('bring').classList.add('in'), 500); };

/* The light around the editor and the video comes from the picture itself */
const glows = [[$('clip-glow').getContext('2d'), clip, () => near], [$('movie-glow').getContext('2d'), $('movie'), () => true]], filmStill = new Image();
filmStill.onload = () => glows[1][0].drawImage(filmStill, 0, 0, 32, 18); filmStill.src = 'media/film.jpg?v=3';
let glowAt = 0;
function follower(time) {
  if (time - glowAt > 90) { glowAt = time; for (const [glow, from, on] of glows) if (on() && !from.paused && from.readyState > 1) { glow.globalAlpha = .4; glow.drawImage(from, 0, 0, 32, 18); } }
  if (liveSeen && time - wrote > quick) {
    wrote = time; const who = listen(time / 1000); writing = (writing + 1) % many; ticks[writing] = { who, v: levelsNow[who] }; if (flash > 0) flash -= .16; drawTicks();
    bars.forEach((bar, i) => { bar.style.width = levelsNow[['Game', 'Microphone', 'Discord'][i]] * 100 + '%'; });
    if (recording) $('record-time').textContent = stamp(performance.now() - recording);
  }
  if (lookSeen) drawZoom(time);
}

/* The menu that comes along. Its playhead runs through the part of the page that is on screen. */
const dock = $('dock'), stops = [...$('track').querySelectorAll('a')].map((link, i) => { link.style.setProperty('--n', i); return { link, part: document.querySelector(link.hash), was: '', here: false }; });
let dockOn = false, airNow = '', atGet = false, wasLocked = true;
// Where the parts are is only measured again when the page changes its size. Asking on every picture makes the browser lay out the page each time.
let places = [], pageRoom = 1, lastY = -1;
const measure = () => { places = [...stops.map(x => x.part), $('get'), $('contact')].map(part => part.getBoundingClientRect().top + scrollY); pageRoom = Math.max(1, root.scrollHeight - innerHeight); lastY = -1; };
new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure); measure();
function whereNow() {
  const y = scrollY, locked = root.classList.contains('locked'); if (y === lastY && locked === wasLocked) return; lastY = y; wasLocked = locked;
  const read = clamp(y / pageRoom).toFixed(4); put($('line'), '--read', read); if (airNow > 0) put($('air'), '--read', read);
  const middle = innerHeight * .45, tops = places.slice(0, stops.length).map(at => at - y), on = !locked && tops[0] < innerHeight * .4;
  if (on !== dockOn) { dockOn = on; dock.classList.toggle('on', on); dock.inert = !on; }
  const air = part(tops[0], innerHeight * .9, 0).toFixed(2); if (air !== airNow) $('air').style.setProperty('--air', airNow = air);
  if (!on) return;
  const end = places[stops.length] - y; let at = 0;
  const ready = end < middle && places[stops.length + 1] - y > middle; if (ready !== atGet) document.querySelector('.dock .get').classList.toggle('here', atGet = ready);
  stops.forEach((stop, i) => {
    const { link } = stop;
    const done = part(middle, tops[i], tops[i + 1] ?? end), here = tops[i] <= middle && (tops[i + 1] ?? Infinity) > middle;
    if (done.toFixed(2) !== stop.was) link.style.setProperty('--f', stop.was = done.toFixed(2));
    if (here !== stop.here) { stop.here = here; if (here) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); }
    if (here) at = link.offsetLeft + link.offsetWidth * done;
  });
  if (end <= middle) { const { link } = stops.at(-1); at = link.offsetLeft + link.offsetWidth; } // the film is over, and the next thing is the download
  $('playhead').style.setProperty('--at', at.toFixed(1) + 'px');
  const track = $('track'); if (track.scrollWidth > track.clientWidth + 2) track.scrollLeft = at - track.clientWidth / 2;
}

/* How sharp a smaller file is, in the app's three words. The picture really loses its detail here. */
const peek = $('peek').getContext('2d'), tiny = document.createElement('canvas'), tinyPen = tiny.getContext('2d'), peekStill = new Image(), weight = $('weight');
const looks = [[.1, 12], [.21, 28], [.28, 37], [.37, 43], [.48, 50], [.67, 58], [.86, 64], [1.35, 75], [1.75, 80], [2.2, 87], [3.6, 94], [7, 97]];
function lookAt(given) { const i = looks.findIndex(([value]) => value >= given); if (i <= 0) return i ? 97 : 12; const [from, low] = looks[i - 1], [to, high] = looks[i]; return mix(low, high, (given - from) / (to - from)); }
let peekSeen = false, weightOwn = false, weightNow = 24, weightDrawn = 0, weightFrom = 0;
let peekChanged = true;
peekStill.src = 'media/still-rose.jpg'; watchView($('weighing'), .4, seen => { peekSeen = seen; weightFrom = performance.now(); });
weight.oninput = () => { weightOwn = true; note('You made a clip smaller', 'media/still-rose.jpg'); };
function drawPeek(time) {
  if (!peekSeen && weightDrawn || !peekStill.complete || !peekStill.naturalWidth) return;
  if (!weightOwn && !calm) weight.value = 21 + Math.cos((time - weightFrom) / 1500) * 18;
  weightNow += (weight.value - weightNow) * .2; if (Math.abs(weight.value - weightNow) < .05) weightNow = +weight.value;
  if (weightNow === weightDrawn && !peekChanged) return; weightDrawn = weightNow;
  const given = (weightNow * 8 * .965 / 30 - .128) / 1.72, look = given >= 1.75 ? 'Sharp' : given >= .72 ? 'Okay' : 'Blurry', good = clamp((lookAt(given) - 40) / 60); // the app's own numbers, for 30 seconds of a fast game
  // Reuse the scaled picture until its resolution or the clip frame changes.
  const width = Math.round(mix(74, 960, clamp((lookAt(given) - 24) / 56) ** 1.6));
  if (width !== tiny.width || peekChanged) {
    if (width !== tiny.width || tiny.height !== Math.round(width * 9 / 16)) { tiny.width = width; tiny.height = Math.round(width * 9 / 16); }
    tinyPen.drawImage(window.clipNow || peekStill, 0, 0, tiny.width, tiny.height);
    peek.imageSmoothingQuality = 'high'; peek.drawImage(tiny, 0, 0, 960, 540);
    peekChanged = false;
  }
  const label = Math.round(weightNow) + ' MB';
  if ($('weight-size').textContent !== label) $('weight-size').textContent = label;
  put($('gauge'), 'width', Math.max(5, good * 100) + '%');
  if ($('weighing').dataset.look !== look) $('weighing').dataset.look = look;
  if ($('weight-word').textContent !== look) $('weight-word').textContent = look;
}

/* Getting Falera. The link always gives the newest installer. A phone or a Mac can send the page to a PC instead. */
const getTicks = $('get-ticks').getContext('2d'), forWindows = /Windows/.test(navigator.userAgent); let getSeen = false, gotAt = 0, getStill = false;
watchView($('get'), .05, seen => { getSeen = seen; });
if (!forWindows) {
  $('get-line').textContent = 'Falera runs on a Windows PC. Send this page to yours, and get it there.'; $('get-button').querySelector('span').textContent = navigator.share ? 'Send it to my PC' : 'Copy the link'; $('get-button').querySelector('use').setAttribute('href', '#i-send'); document.querySelector('.grab-ring .arrow use').setAttribute('href', '#i-send');
  $('get-next').querySelector('span').textContent = 'FaleraSetup.exe, in the downloads of your PC.';
}
async function get(event) {
  if (!forWindows) {
    event.preventDefault(); const url = 'https://falera.online/#get';
    try { if (navigator.share) await navigator.share({ title: 'Falera', url }); else await navigator.clipboard.writeText(url); } catch { return; }
    $('get-button').querySelector('span').textContent = navigator.share ? 'Sent' : 'Link copied'; $('get-said').textContent = 'Now open it on your PC.';
  } else { $('get-button').querySelector('span').textContent = 'It’s downloading'; $('get-said').textContent = 'It’s downloading. Open FaleraSetup.exe when it’s done.'; note('You got Falera'); }
  if (!gotAt) { gotAt = performance.now(); $('get').classList.add('got'); getStill = false; fx.key(); setTimeout(fx.save, calm ? 0 : 700); }
}
$('get-button').onclick = $('get-ring').onclick = get;
function drawGet(time) {
  if (getStill) return; if (calm) getStill = true;
  const full = gotAt ? calm ? 1 : clamp((time - gotAt) / 800) : 0, head = calm ? .12 : time / 5200 % 1; if (full === 1 && time - gotAt > 1500) getStill = true;
  getTicks.clearRect(0, 0, 720, 720); getTicks.lineCap = 'round'; getTicks.lineWidth = 8;
  for (let i = 0; i < 84; i++) {
    const at = i / 84, a = at * Math.PI * 2 - Math.PI / 2, behind = (head - at + 1) % 1, glow = clamp(1 - behind / .42), on = gotAt && at <= full, far = 292 + (on ? 14 + 16 * wave(i, .9, .37) : 34 * glow * wave(i, .9, .37) + 6);
    getTicks.strokeStyle = on ? '#3ddc97' : gotAt ? '#ffffff40' : `rgba(255, ${Math.round(255 - 135 * glow)}, ${Math.round(255 - 160 * glow)}, ${(.3 + .7 * glow).toFixed(2)})`;
    getTicks.beginPath(); getTicks.moveTo(360 + Math.cos(a) * 246, 360 + Math.sin(a) * 246); getTicks.lineTo(360 + Math.cos(a) * far, 360 + Math.sin(a) * far); getTicks.stroke();
  }
}
// Which version it is, when GitHub answers. The page works the same without it.
const newest = new IntersectionObserver(async list => {
  if (!list.at(-1).isIntersecting) return; newest.disconnect();
  try {
    const release = await (await fetch('https://api.github.com/repos/osaid02/falera/releases/latest')).json(), file = release.assets.find(x => x.name === 'FaleraSetup.exe'), version = /^v(\d+(?:\.\d+)+)$/.exec(release.tag_name)[1];
    $('get-facts').textContent = `Version ${version}, ${Math.round(file.size / 1e6)} MB, for Windows 10 and 11`;
  } catch {}
}, { rootMargin: '600px' });
newest.observe($('get'));

/* Any length between 15 seconds and 5 minutes, chosen by dragging around the ring */
const ring = $('ring'), ringPen = $('ring-ticks').getContext('2d'); let ringSeconds = 85;
function ringTo(seconds, own) {
  ringSeconds = clamp(Math.round(seconds / 5) * 5, 15, 300); const text = stamp(ringSeconds * 1000), turn = (ringSeconds - 15) / 285;
  $('ring-time').textContent = text; ring.setAttribute('aria-valuenow', ringSeconds); ring.setAttribute('aria-valuetext', text);
  ringPen.clearRect(0, 0, 600, 600); ringPen.lineCap = 'round'; ringPen.lineWidth = 9;
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2 - Math.PI / 2, on = i / 72 <= turn, tip = Math.abs(i / 72 - turn) < .008, far = 262 + (on ? 6 + 12 * wave(i, .9, .37) : 0) + (tip ? 12 : 0);
    ringPen.strokeStyle = tip ? '#fff' : on ? '#ff6a58' : '#ffffff33'; ringPen.beginPath(); ringPen.moveTo(300 + Math.cos(a) * 226, 300 + Math.sin(a) * 226); ringPen.lineTo(300 + Math.cos(a) * far, 300 + Math.sin(a) * far); ringPen.stroke();
  }
  if (own) note('You chose your own clip length');
}
ring.onpointerdown = event => {
  ring.setPointerCapture(event.pointerId); let last = null;
  const go = e => { const r = ring.getBoundingClientRect(); let turn = (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) / Math.PI / 2 + 1.25) % 1; if (last !== null && Math.abs(turn - last) > .5) turn = last > .5 ? 1 : 0; last = turn; ringTo(15 + turn * 285, true); }; // it stops at both ends
  go(event); ring.onpointermove = go; ring.onpointerup = ring.onpointercancel = () => { ring.onpointermove = null; };
};
ring.onkeydown = event => { const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 30, PageDown: -30, Home: -300, End: 300 }[event.key]; if (by) { event.preventDefault(); ringTo(ringSeconds + by, true); } };
ringTo(85);

/* The message over the game: on your screen, but not in the clip */
const cornerGame = $('corner-game'), cornerPen = $('corner-clip').getContext('2d', { alpha: false }); let cornerSeen = false, cornerOwn = false, cornerEnd;
const cornerStill = new Image(); cornerStill.onload = () => cornerPen.drawImage(cornerStill, 0, 0, 480, 270); cornerStill.src = 'media/still-frost.jpg';
function cornerSay() { const box = $('corner-saved'); box.classList.remove('on'); void box.offsetWidth; box.classList.add('on'); clearTimeout(cornerEnd); cornerEnd = setTimeout(() => box.classList.remove('on'), 2600); }
$('corner-press').onclick = () => { cornerOwn = true; fx.key(); setTimeout(fx.save, 160); cornerSay(); note('You saw the message', 'media/still-frost.jpg'); };
watchView($('corner'), .5, seen => { cornerSeen = seen; if (seen && !cornerOwn) setTimeout(cornerSay, 700); });
if (!calm) setInterval(() => { if (cornerSeen && !cornerOwn && !document.hidden) cornerSay(); }, 5200);

// The clip is copied from the game only when the game has a new picture
if (cornerGame.requestVideoFrameCallback) (function copy() { cornerGame.requestVideoFrameCallback(() => { if (cornerSeen) cornerPen.drawImage(cornerGame, 0, 0, 480, 270); copy(); }); })();
else cornerGame.addEventListener('timeupdate', () => cornerPen.drawImage(cornerGame, 0, 0, 480, 270));

/* The edge of a card lights up near the mouse */
for (const card of document.querySelectorAll('.stack article, .soon article')) card.addEventListener('pointermove', event => { const r = card.getBoundingClientRect(); card.style.setProperty('--px', event.clientX - r.left + 'px'); card.style.setProperty('--py', event.clientY - r.top + 'px'); });

/* Cards that lean towards the mouse */
if (!calm) for (const card of document.querySelectorAll('[data-tilt]')) {
  card.addEventListener('pointermove', event => { if (event.pointerType === 'touch') return; const r = card.getBoundingClientRect(); card.style.setProperty('--ry', ((event.clientX - r.left) / r.width - .5) * 14 + 'deg'); card.style.setProperty('--rx', ((event.clientY - r.top) / r.height - .5) * -10 + 'deg'); });
  card.addEventListener('pointerleave', () => { card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg'); });
}

/* One loop for everything that follows the scroll or the playhead */
let lastFrame = 0;
function frameStep(time = 0) {
  cardStack.update();
  const gone = Math.min(.25, Math.max(0, time - lastFrame) / 1000); lastFrame = time;
  if (!calm) whereNow(); // first the measuring, then the changes
  if (onStage && !root.classList.contains('clipped')) fly(gone);
  if (!tape.eye) tape.tick(gone);
  if (!clip.paused && (clip.currentTime >= final() - .05 || clip.currentTime < first() - .3)) clip.currentTime = first();
  put($('head'), '--p', clamp(clip.currentTime / full));
  voices(); captions(); levels(); if (near || tape.eye) tape.draw(); window.tourStep?.(gone); tape.player.follow(clip.currentTime, tape.going && !tape.eye, clip.muted ? 0 : clip.volume); wakeCard();
  if (calm) { whereNow(); if (lookSeen) drawZoom(time); if (recording) $('record-time').textContent = stamp(performance.now() - recording); } drawPeek(time); if (getSeen) drawGet(time);
  if (!calm) {
    if (storySeen) tell();
    follower(time);
    if (screenSeen) {
      const r = $('screen').getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) put($('screen'), '--z', .72 + .28 * clamp((innerHeight - r.top) / (innerHeight * .8)));
    }
  }
  requestAnimationFrame(frameStep);
}
named(); range(); show(); label(); stage(); frameStep();

/* The game behind the page: one calm flight, and a camera that walks around the ship while the visitor scrolls.
   Every stop belongs to a part of the page: { part, view, aim, world, narrow, from, over }. aim says where on the screen the picture has its middle.
   view: where the camera is (see flight.js), and how dark the picture gets behind words: left, right, shade. front: 1 when the ship may fly in front of the words. */
function makeTour({ flight, room, paint, front, stops, shooting = false, onworld }) {
  const pen = paint.getContext('2d', { alpha: false }), over = front?.getContext('2d'), ease = makeFlight.ease, hand = { on: false, x: 0, y: 0, boost: false, fire: false }, tour = { flight, away: 0, rock: 0, at: 0, late: 0, hurry: 0, seen: false, view: null, fire: 0 };
  let mouse = null, moved = -1e9, old = '', first = true, heard = 0;
  watchView(room, 0, seen => { tour.seen = seen; old = ''; });
  if (!calm) addEventListener('pointermove', event => { if (event.pointerType !== 'touch') { mouse = [event.clientX, event.clientY]; moved = performance.now(); } }, { passive: true });
  if (shooting && !calm) {
    room.addEventListener('pointerdown', event => { if (event.button || event.target.closest('button, a, input, summary, details, video, canvas:not(#sea), [role=slider], .panel')) return; tour.fire = Infinity; mouse = [event.clientX, event.clientY]; moved = performance.now(); });
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { if (tour.fire === Infinity) tour.fire = performance.now() + 220; });
  }
  const between = (a, b, k) => { const c = {}; for (const n in b) c[n] = mix(a[n] ?? b[n], b[n], k); return c; };
  // The camera moves on while the edge between two parts goes up the screen
  tour.look = (W, H) => {
    let now = null;
    stops.forEach((stop, i) => {
      const k = now ? ease((H * (stop.from ?? .95) - stop.part.getBoundingClientRect().top) / (H * (stop.over ?? .8))) : 1; if (k <= 0) return; if (k > .5 || !now) tour.at = i;
      const [x, y] = stop.aim(W, H), want = { ...makeFlight.CHASE, left: .8, right: 0, shade: 0, calm: 1, front: 1, sway: .7, ...(typeof stop.view === 'function' ? stop.view() : stop.view), ...(innerWidth <= 900 ? stop.narrow : null), sx: x / W * 2 - 1, sy: 1 - y / H * 2 }; now = now && k < 1 ? between(now, want, k) : want;
    });
    return now;
  };
  tour.tick = gone => {
    if (!tour.seen) return; tour.late = Math.min(.25, tour.late + gone); if (!world.compiled() || world.busy(near ? 3 : 2)) return; gone = tour.late; tour.late = 0; const W = paint.clientWidth, H = paint.clientHeight; if (!W) return; const view = tour.view = tour.look(W, H), dots = pixels(W, H), w = Math.round(W * dots), h = Math.round(H * dots);
    const key = [w, h, scrollY].join(); if (calm && key === old) return; old = key;
    if (paint.width !== w || paint.height !== h) { paint.width = w; paint.height = h; if (front) { front.width = w; front.height = h; } }
    const stop = stops[tour.at], id = stop.world?.() || playing.id, before = tour.id; if (before && before !== id && !first) onworld?.(before, id); tour.id = id; if (world.id !== id) world.set(id); first = false;
    if (!calm) tour.away = clamp(tour.away + (tour.leaving ? gone / .8 : -gone / 1.6)); const far = tour.away ** 2.2, now = performance.now();
    const facing = Math.cos(view.az) >= 0 ? 1 : -1, firing = tour.fire > now; hand.on = !!mouse && (firing || now - moved < 4500); hand.fire = firing; hand.boost = tour.hurry > 0 || !!tour.leaving || firing;
    if (hand.on) { hand.x = clamp((mouse[0] / W * 2 - 1 - view.sx) / (H / W) * .62, -1, 1) * facing * (stop.reach ?? .7); hand.y = clamp((1 - mouse[1] / H * 2 - view.sy) * -1.1 + .25, -.7, .8) * (stop.reach ?? .7); }
    flight.throttle = view.calm; flight.sway = view.sway; flight.gone = tour.away; flight.view = flight.frozen ? view : { ...view, far: mix(view.far, 74, far), up: mix(view.up, 1.2, far) };
    let s = flight.step(calm ? 0 : gone, hand); if (tour.rock) s = { ...s, bank: s.bank + Math.sin(now * .0074) * .62 * tour.rock };
    if (shooting) { for (const x of flight.heard) if (x.t > heard && x.name === 'shot') tour.onshot?.(x); heard = s.t; }
    world.draw(s, { w, h, shift: [view.sx, view.sy], zoom: clamp(W / H / 1.15, .5, 1), front: over || null }); world.copy(pen);
    for (const n of ['shade', 'left', 'right']) put(room, '--' + n, view[n].toFixed(3)); if (front) put(front, '--front', view.az > .8 && view.az < 2.25 && !stop.beside ? 0 : view.front > .5 ? 1 : 0); if (!calm && !near) pace(gone);
  };
  return tour;
}

/* The end of the page: the ship flies off into the download ring, and at "Say hi" it rocks its wings, like pilots do. */
const middleOf = (element, y = .5) => () => { const r = element.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * y]; };
const place2 = (x, y, nx = .5, ny = .3) => (W, H) => innerWidth > 900 ? [W * x, H * y] : [W * nx, H * ny];
const lastStops = {
  questions: { part: $('questions'), view: { az: .62, far: 15.5, up: 7, ahead: .2, zoom: 1.4, shade: .12, calm: .62 }, aim: place2(.23, .64, .5, .6) },
  get: { part: $('get'), view: { shade: .16, sway: .4 }, aim: middleOf($('get-ring')) },
  contact: { part: $('contact'), view: { az: 2.72, far: 8, up: .9, ahead: 0, lift: .2, zoom: 1.45, shade: .16, calm: .8 }, narrow: { far: 9.5 }, aim: place2(.465, .74, .5, .3), from: .8, over: .7 },
};
let greeting = 0, waving = false; watchView($('contact'), .55, seen => { greeting = seen ? performance.now() : 0; });
{ const hello = document.querySelector('.contact .profile'); hello.addEventListener('pointerenter', () => { waving = true; }); hello.addEventListener('pointerleave', () => { waving = false; }); }
function endingOf(tour) {
  for (const place of [$('get-button'), $('get-ring')]) {
    place.addEventListener('pointerenter', () => { tour.hurry = 1; }); place.addEventListener('pointerleave', () => { tour.hurry = 0; });
    place.addEventListener('click', () => { if (calm) return; tour.leaving = true; setTimeout(() => { tour.leaving = false; }, 1900); });
  }
  return gone => {
    const since = greeting ? (performance.now() - greeting) / 1000 : 0, want = greeting && !calm && (waving || since > .5 && since < 3 || since > 7 && since % 7 < 2.2) ? 1 : 0; tour.rock += (want - tour.rock) * (1 - Math.exp(-gone * 5)); if (tour.rock < .004) tour.rock = 0;
  };
}

/* Sample 1: the game comes back live behind the last three parts of the page */
const ending = makeTour({ flight: Object.assign(makeFlight(world, { start: 2600, seconds: .4 }), { follow: .3, followY: .4, peace: true }).warm(2), room: $('finale'), paint: $('end'), front: $('end-ship'), stops: [lastStops.questions, lastStops.get, lastStops.contact] });
const endingStep = endingOf(ending);
window.tourStep = gone => {
  if (!ending.seen) return;
  put($('finale'), '--off', Math.round(Math.max(0, -$('finale').getBoundingClientRect().top)) + 'px');
  endingStep(gone); ending.tick(gone);
};

/* A camera anywhere around the ship, for the edits of sample 1. v: like CHASE in flight.js. It stays between the walls and above the water */
const lensAt = (s, v) => {
  const off = s.x - world.cx(s.z) * .97, z = s.z - Math.cos(v.az) * v.far, p = [world.cx(z) * .97 + clamp(off * .75 + Math.sin(v.az) * v.far, -11, 11), Math.max(1.2, s.y + v.up), z];
  const down = [mix(s.x, world.cx(s.z + 34) + off * .5, .55), s.y + 1.1, s.z + 26], look = [s.x + (v.side || 0), s.y + (v.lift || 0), s.z].map((q, i) => mix(q, down[i], v.ahead || 0));
  return { p, f: look.map((q, i) => q - p[i]), roll: v.tilt || 0, zoom: v.zoom || 1.5 };
};

/* Edit A: one clip. What the visitor made in the editor is the picture in every card, live, and it flies from one card to the next while they scroll. */
{
  $('features').insertAdjacentHTML('beforebegin', '<section class="handover shell" id="handover"><div><h2></h2><p></p></div><div class="start" id="start"><b></b></div></section>');
  const add = place => { const c = document.createElement('canvas'); c.className = 'own'; c.setAttribute('aria-hidden', 'true'); place.append(c); return c; };
  const shelfPic = () => { const one = shelf.find(x => x.taped) || shelf[0], pic = one.box.querySelector('.pic'); return [pic, pic.querySelector('.own') || add(pic)]; };
  // The way of the clip. Every stop: the box on the page, and the canvas in it. The sharpness card draws its own picture
  const stops = [() => [$('start'), $('start').querySelector('.own') || add($('start'))], () => [$('shrunk'), $('shrunk').querySelector('.own') || add($('shrunk'))], () => [cover, cover.querySelector('.own')], () => [look, zoomed], shelfPic, () => [document.querySelector('.peek'), null], () => [cornerGame.parentElement, cornerGame.after2]];
  const mover = document.createElement('canvas'); mover.id = 'mover'; mover.setAttribute('aria-hidden', 'true'); document.body.append(mover);
  const sheet = document.createElement('canvas'), sheetPen = sheet.getContext('2d', { alpha: false }), pens = new Map([[mover, mover.getContext('2d', { alpha: false })]]), penOf = c => { if (!pens.has(c)) pens.set(c, c.getContext('2d', { alpha: false })); return pens.get(c); };
  let slow1 = document.documentElement.classList.contains('lite') ? 1 : 0, slow2 = 0, painted1 = 0, count1 = 0, time1 = 0, shown = null, called = '', nextBack = 0, scrolled = 0, at = 0, pos = 0, late = 0, drawnAt = '', backs = [], landed = 0;
  // Behind the words of the cards: the same clip, from other places
  const views = [{ az: .7, far: 12, up: 1.6, zoom: 1.4 }, { az: 2.5, far: 9, up: .4, zoom: 1.5 }, { az: -1, far: 13, up: 3.4, zoom: 1.3 }, { az: 1.5, far: 10, up: .2, zoom: 1.4 }, { az: -.5, far: 16, up: 5, zoom: 1.5 }];
  const cards = [...document.querySelectorAll('.stack article:nth-child(n + 2), #lighter, #any, #corner')];
  function renew() { // another clip came into the editor
    shown = tape.replay; for (const x of shelf) x.taped = false; const mine = tape.own && shelf.find(x => x.mine); if (mine) mine.taped = true; drawnAt = '';
    const name = games.find(x => x.id === shown.id).name, own = tape.own; $('handover').querySelector('h2').innerHTML = own ? 'That’s <em>your</em> clip. Follow it.' : 'That’s one clip. Follow it.'; $('handover').querySelector('p').textContent = own ? 'Everything below happens to the clip you just made.' : 'Everything below happens to this one clip.';
    $('start').querySelector('b').textContent = name; $('start').style.backgroundImage = `url(${games.find(x => x.id === shown.id).still})`; called = name; $('corner-saved').querySelector('i').textContent = name; $('shrunk').style.backgroundImage = 'none'; backs = cards.map((card, i) => ({ card, i }));
  }
  function backdrop() { const { card, i } = backs.shift(), s = shown.at(.8 + i * 1.05); sheet.width = 960; sheet.height = 540; world.draw({ ...s, cam: lensAt(s, views[i % views.length]) }, { w: 960, h: 540 }); world.copy(sheetPen); sheet.toBlob(b => { const old = card.dataset.back; card.dataset.back = URL.createObjectURL(b); card.style.setProperty('--pic', `url(${card.dataset.back})`); if (old) setTimeout(() => URL.revokeObjectURL(old), 2000); }, 'image/jpeg', .8); }
  const see = r => r.width > 4 && r.bottom > -40 && r.top < innerHeight + 40;
  function paintOn(c, w, h, big, words = true) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const pen = penOf(c); world.copy(pen, 0, 0, w, h); if (words) drawHud(pen, shown.at(at), world, { big }); }
  addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });
  // Reuse the seven positions between scrolls. The size slider and library can move a stop on their own.
  let places, revision;
  const resized = new ResizeObserver(cardStack.refresh);
  for (const box of [$('shrunk'), $('library'), $('weighing'), $('corner')]) resized.observe(box);
  $('features').addEventListener('animationend', cardStack.refresh);
  const before = window.tourStep;
  window.tourStep = gone => {
    before?.(gone); late = Math.min(.25, late + gone);
    if (!near && !onStage && gone > 0) { count1++; time1 += gone; if (time1 > 1.2) { const speed = count1 / time1; slow2 = speed < 48 ? slow2 + 1 : 0; if (slow2 > 2) { slow1 = Math.max(slow1, speed < 27 ? 2 : 1); lighten(); } count1 = time1 = 0; } } // a slow graphics card gets smaller pictures, and fewer of them
    if (!tape.replay || !root.classList.contains('clipped') && root.classList.contains('locked')) return; if (shown !== tape.replay) renew();
    const H = innerHeight;
    if (revision !== cardStack.revision || Math.abs(pos - Math.round(pos)) > .001) {
      revision = cardStack.revision;
      places = stops.map(stop => {
        const [box, own] = stop();
        return { box, own, r: box.getBoundingClientRect() };
      });
    }
    // How far on its way the clip is: 2.4 is between the third and the fourth stop. The next stop calls it when it comes up from below
    let want = 0; places.forEach(({ r }, j) => { if (!j || !r.width) return; const k = clamp((H * 1.04 - (r.top + r.height / 2)) / (H * .42)); if (k > 0) want = j - 1 + k; });
    if (Math.abs(want - pos) > 1.3) pos = want; else pos += (want - pos) * (1 - Math.exp(-late * 9)); if (Math.abs(want - pos) < .006) pos = want; if (calm) pos = Math.round(want + .4);
    const i = Math.min(Math.floor(pos), places.length - 2), k = pos - i, flying = k > .001 && k < .999;
    places.forEach(({ box, r }, j) => { const waits = j > 0 && pos < j - .001; if (box.classList.contains('waiting') !== waits) { box.classList.toggle('waiting', waits); if (!waits && see(r) && !calm) { box.classList.remove('arrived'); void box.offsetWidth; box.classList.add('arrived'); landed = j; } } });
    const a = places[i].r, b = places[i + 1].r, moving = flying && a.width && b.width && (see(a) || see(b));
    const visible = places.filter(({ r, box }, j) => pos >= j - .001 && see(r) &&
      !cardStack.covered.has(box === $('shrunk') ? $('size') : box));
    if (!moving) mover.style.visibility = 'hidden';
    if (moving) { // the box between the two stops, a little closer to the eye in the middle
      const u = k * k * (3 - 2 * k), arc = Math.sin(Math.PI * u), side = i % 2 ? 1 : -1, w = mix(a.width, b.width, u) * (1 + .1 * arc), h = mix(a.height, b.height, u) * (1 + .1 * arc), x = mix(a.left + a.width / 2, b.left + b.width / 2, u) + side * arc * innerWidth * .05, y = mix(Math.max(a.top + a.height / 2, -a.height * .6), b.top + b.height / 2, u);
      Object.assign(mover.style, { visibility: 'visible', width: w + 'px', height: h + 'px', borderRadius: mix(24, 18, u) + 'px', transform: `translate(${x - w / 2}px, ${y - h / 2}px) perspective(1300px) rotateY(${side * 34 * arc}deg) rotateX(${arc * 10}deg) rotateZ(${side * -7 * arc}deg)` });
    }
    if (!visible.length && !moving) { window.clipNow = null; } if (tape.eye || world.busy()) return;
    if (backs.length && performance.now() > nextBack && !onStage && !moving && performance.now() - scrolled > 260) { nextBack = performance.now() + (slow1 ? 4000 : 450); return backdrop(); } if (!visible.length && !moving) return;
    if (performance.now() - painted1 < (slow1 > 1 ? 62 : slow1 ? 30 : 13)) return; painted1 = performance.now(); // the page itself stays smooth
    const from = first(), to = final(); if (!calm) at += late; late = 0; if (at < from || at > to - .02) at = from; if (calm) at = Math.min(to, 5.2);
    // One picture of the game, as large as the largest box needs it, and a copy for every box. It may have as many points as the game at the top has, so it is sharper
    const wide = ({ r, box }) => Math.max(r.width, r.height * 16 / 9) * (box === look ? 1.35 : 1), css = Math.max(...visible.map(wide), moving ? Math.max(wide({ r: a }), wide({ r: b })) : 0), dots = Math.min(devicePixelRatio || 1, 2, pixels(innerWidth, innerHeight) * Math.sqrt(innerWidth * innerHeight / (css * css * 9 / 16))), need = css * dots, w = need < 720 || slow1 ? 640 : need < 1100 ? 960 : 1280, h = w * 9 / 16, // only a few sizes: making room for a new one takes the graphics chip a tenth of a second
       key = [w, at, visible.length, moving].join(); if (key === drawnAt) return; drawnAt = key;
    if (world.id !== shown.id) world.set(shown.id); world.draw(shown.at(at), { w, h }); const big = clamp(820 / css, 1, 1.9); window.clipNow = null;
    for (const { box, own } of visible) if (own) { paintOn(own, w, h, big); if (box === cornerGame.parentElement) paintOn(cornerPen.canvas, w, h, big); } else { paintOn(sheet, 960, 540, 1.3); window.clipNow = sheet; peekChanged = true; }
    if (moving) paintOn(mover, w, h, big); const label = `${called} · ${Math.round(to - from)} s`; if ($('start').firstChild.textContent !== label) $('start').firstChild.textContent = label;
  };
  pens.set(sheet, sheetPen); pens.set(cornerPen.canvas, cornerPen);
}

/* Edit C: time stops. The press holds the game still and the camera goes once around the ship. Then everything winds back into the editor */
{ const e = document.createElement('div'); e.id = 'frozen'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = '<b>Got <i>it</i>.</b>'; clip.after(e); }
var HOLD = 2.1;
// One time around the ship: it starts and ends behind it, where the game's own camera is
function roundIt(s, u) { const go = u * u * (3 - 2 * u), arc = Math.sin(Math.PI * u), near = lensAt(s, { az: go * Math.PI * 2, far: 8.4 + 1.6 * arc, up: 2.15 - 1.7 * arc, lift: .4, ahead: 0, zoom: 1.5, tilt: .12 * arc }), k = (x => x * x * (3 - 2 * x))(clamp(Math.min(u, 1 - u) / .16)), own = s.cam; return { p: own.p.map((x, i) => mix(x, near.p[i], k)), f: own.f.map((x, i) => mix(x, near.f[i], k)), roll: mix(own.roll, near.roll, k), zoom: mix(own.zoom, near.zoom, k) }; }
function freeze() { root.classList.add('frozen'); setTimeout(() => { if (!tape.eye) root.classList.remove('frozen'); }, HOLD * 1000 + 100); if (!heard || !wanted) return; try { box ??= new AudioContext(); const o = box.createOscillator(), g = box.createGain(), t = box.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(34, t + .9); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.3); o.connect(g).connect(box.destination); o.start(); o.stop(t + 1.4); } catch {} }
