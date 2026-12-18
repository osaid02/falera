const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (calm) document.documentElement.classList.add('calm');
const icon = (button, name) => button.querySelector('use').setAttribute('href', '#i-' + name);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const begun = performance.now();
const stamp = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');

/* What the visitor did, for the part near the end. It never leaves the page. */
const did = [];
function note(name, picture) { if (!did.some(x => x.name === name)) did.push({ at: performance.now() - begun, name, picture }); }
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

/* The game at the top */
const game = $('game'), film = $('film'), seek = $('seek');
let running = !calm, onStage = true, heroLoud = false;
if (calm) { game.autoplay = false; game.pause(); }
function stage() {
  if (running && onStage && !document.hidden) game.play().catch(() => {}); else game.pause();
  icon($('toggle'), running ? 'pause' : 'play');
  $('toggle').setAttribute('aria-label', running ? 'Pause the game' : 'Play the game');
}
$('toggle').onclick = () => { running = !running; stage(); };
watchView(document.querySelector('.hero'), .25, seen => { onStage = seen; stage(); });
seek.oninput = () => { game.currentTime = seek.value; };
$('hero-sound').onclick = () => {
  heroLoud = !heroLoud; game.muted = !heroLoud;
  icon($('hero-sound'), heroLoud ? 'on' : 'off');
  $('hero-sound').setAttribute('aria-label', heroLoud ? 'Turn the game’s sound off' : 'Turn the game’s sound on');
};

/* The story: scrolling plays the moment, stops it, then winds it back */
const story = $('story'), rewind = $('rewind'), frame = $('frame'), lines = [...$('lines').children], keys = document.querySelector('.big');
const part = (x, a, b) => clamp((x - a) / (b - a));
const span = 3.7, times = [[.02, .27], [.31, .5], [.54, .76], [.8, 1.1]];
let now = 0, spot = 0, caught = false;
function tell() {
  const top = story.getBoundingClientRect().top, room = story.offsetHeight - innerHeight;
  if (top > innerHeight || top < -story.offsetHeight) return;
  const x = clamp(-top / room);
  spot = x < .52 ? part(x, 0, .3) * span : span - part(x, .52, .78) * (span - .25);
  if (x > .8) spot = .25 + part(x, .8, 1) * .55;
  now += (spot - now) * .22;
  if (!rewind.seeking && rewind.readyState > 1 && Math.abs(rewind.currentTime - now) > .02) rewind.currentTime = now;
  const hits = now < .85 ? '' : now < 1.72 ? 'Takedown' : now < 2.92 ? 'Double takedown' : 'Triple takedown';
  if ($('feat').textContent !== hits) { $('feat').textContent = hits; $('feat').classList.remove('hit'); void $('feat').offsetWidth; $('feat').classList.add('hit'); }
  const grey = part(x, .29, .35) * (1 - part(x, .53, .6));
  $('moment').style.filter = grey ? `grayscale(${grey}) brightness(${1 - grey * .45})` : '';
  frame.querySelector('.back').style.opacity = part(x, .52, .56) * (1 - part(x, .74, .79));
  const small = part(x, .84, 1);
  frame.style.setProperty('--z', 1 - small * .14);
  frame.style.setProperty('--r', small * 34 + 'px');
  lines.forEach((line, i) => {
    const [a, b] = times[i], on = i ? part(x, a, a + .035) : part(top, innerHeight * .5, innerHeight * .1);
    const off = part(x, b - .035, b);
    line.style.opacity = on * (1 - off);
    line.style.transform = `translateY(${(1 - on) * 34 - off * 34}px)`;
  });
  const press = x > .88;
  keys.classList.toggle('down', press && x < .92);
  $('story-saved').classList.toggle('on', x > .91);
  if (press && !caught) { caught = true; note('You saw it get saved', 'media/rewind.jpg'); }
  if (!press) caught = false;
}

/* The guide: trim, mute, save. The page shows it first, then it is the visitor's turn. */
const demo = $('demo'), clip = $('clip'), from = $('from'), to = $('to'), full = 8.2;
// How loud each track really is, measured from the files, one letter for each twentieth of a second.
const tracks = {
  Game: { tone: '#ffb438', level: '012445787887677767667665667676766667766566776666766866766676766667676679a977aa997ba9nmqrtqlhgeccc99ba9mkmqulpkgbbecaa6aa978ba8rruszxtllifcdc996778767676566654421100' },
  Microphone: { tone: '#3fd79b', voice: $('me'), level: '00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000' },
  Discord: { tone: '#8f9aff', voice: $('friend'), level: '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000azjd9sga8pga864322100jha7vpfalrfa754321101eb865ljc865yid975310000000000000000' },
};
// Where the noise is on the Discord track, in seconds.
const NOISE = [4.3, 7.4];
for (const [name, track] of Object.entries(tracks)) {
  const row = document.createElement('div');
  row.className = 'row'; row.dataset.row = name; row.style.setProperty('--tone', track.tone);
  const count = track.level.length;
  const bars = [...track.level].map((letter, i) => { const tall = 1.5 + parseInt(letter, 36) * .88; const at = i / count * full; return `<rect${name === 'Discord' && at > NOISE[0] - .05 && at < NOISE[1] ? ' class="bad"' : ''} x="${i * 4 + .9}" y="${20 - tall / 2}" width="2.3" height="${tall}" rx="1"/>`; }).join('');
  row.innerHTML = `<button aria-pressed="false" aria-label="Mute all of ${name}"><svg><use href="#i-on"/></svg>${name}</button><div class="lane"><svg viewBox="0 0 ${count * 4} 40" preserveAspectRatio="none" aria-hidden="true">${bars}</svg></div>`;
  Object.assign(track, { row, lane: row.lastChild, button: row.firstChild, off: false, quiet: [] });
  track.button.onclick = () => { setOff(track, !track.off); fx.hush(); if (name === 'Discord' && track.off) muted(); };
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
      if (name === 'Discord' && covered(track)) muted();
    };
    track.lane.onpointerup = track.lane.onpointercancel = stop;
  };
  $('rows').append(row);
}
const mark = document.createElement('div');
mark.className = 'noise'; mark.innerHTML = '<span>Door knocking</span>';
mark.style.left = NOISE[0] / full * 100 + '%'; mark.style.width = (NOISE[1] - NOISE[0]) / full * 100 + '%';
tracks.Discord.lane.append(mark);
const talk = { friend: tracks.Discord, me: tracks.Microphone };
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
  watch: ['Keep the best part.', 'Hear that knocking? We can mute it.', 'Noise gone. Now save it.'],
  yours: ['Your turn. Drag a red handle.', 'See the noise? Hold and slide across it.', 'Noise gone. Now save it.'],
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
  const t = clip.currentTime, noisy = t > NOISE[0] - .1 && t < NOISE[1] && !silent(tracks.Discord, t);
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
  const t = clip.currentTime, now = t < NOISE[0] || t > NOISE[1] ? '' : silent(tracks.Discord, t) ? 'Noise muted' : 'Knocking on Discord';
  if (now === saying) return;
  saying = now;
  $('says').hidden = !now; $('says').classList.toggle('gone', now === 'Noise muted');
  $('says').querySelector('use').setAttribute('href', now === 'Noise muted' ? '#i-off' : '#i-on');
  $('says').querySelector('span').textContent = now;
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

$('save-clip').onclick = () => { if (step > 3) return; fx.save(); if (!showing) note('You saved a clip', 'media/game.jpg'); done(3); };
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
    const lane = tracks.Discord.lane;
    await glide(at(lane, 4.2 / full), 700); await wait(200);
    const piece = hush(tracks.Discord, 4.2, 4.2);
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

/* Alt + F8: the picture flies from the game into the editor */
let flying = false, hide;
function save() {
  if (flying) return;
  flying = true; movie.pause();
  const root = document.documentElement, hero = scrollY < innerHeight * .6, shot = document.createElement('canvas');
  shot.width = 1280; shot.height = 720;
  let picture;
  try { shot.getContext('2d').drawImage(hero ? game : clip, 0, 0, 1280, 720); picture = shot.toDataURL('image/jpeg', .7); } catch { picture = 'media/game.jpg'; } // a page opened from a folder may not copy the picture
  note('You pressed Alt + F8', picture);
  setTimeout(fx.key); setTimeout(fx.save, 160);
  $('press').classList.add('down'); setTimeout(() => $('press').classList.remove('down'), 160);
  $('toast').hidden = false; clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, 2600);
  const land = () => {
    root.classList.add('cut');
    const r = (innerWidth > 900 ? demo : $('guide')).getBoundingClientRect();
    scrollTo(0, scrollY + r.top - (innerWidth > 900 ? Math.max(10, (innerHeight - r.height) / 2) : 0));
    requestAnimationFrame(() => root.classList.remove('cut'));
    $('guide-title').focus({ preventScroll: true });
  };
  const end = () => { flying = false; watch(); };
  if (calm) { land(); return end(); }
  const a = hero ? $('finder').getBoundingClientRect() : { left: innerWidth * .2, top: innerHeight * .15, width: innerWidth * .6 };
  const wide = Math.min(a.width, innerWidth * .9), tall = wide * 9 / 16;
  shot.className = 'fly'; shot.style.width = wide + 'px'; shot.style.height = tall + 'px';
  const dark = document.createElement('div');
  dark.className = 'dark';
  document.body.append(dark, shot);
  shot.animate([{ transform: `translate(${a.left}px, ${a.top}px) scale(1.06)`, filter: 'brightness(2.4)' }, { transform: `translate(${a.left}px, ${a.top}px)`, filter: 'none' }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
  dark.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, fill: 'forwards' }).onfinish = () => {
    land();
    const b = $('preview').getBoundingClientRect(), scale = b.width / wide;
    dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, delay: 120, fill: 'forwards' });
    shot.animate([{ transform: `translate(${a.left}px, ${a.top}px)` }, { transform: `translate(${b.left}px, ${b.top + (b.height - tall * scale) / 2}px) scale(${scale})` }], { duration: 680, easing: 'cubic-bezier(.3, 1.15, .4, 1)', fill: 'forwards' }).onfinish = () => {
      shot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = () => { shot.remove(); dark.remove(); };
      end();
    };
  };
}
$('press').onclick = () => { unlock(); save(); };
addEventListener('keydown', event => { if (event.altKey && event.key === 'F8') { event.preventDefault(); unlock(); if (!event.repeat) save(); } });

/* The first screen stays put until the visitor clips the game, or picks somewhere to go. */
const root = document.documentElement, button = $('press');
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
const watched = [['wheel', wheel], ['touchmove', nudge], ['keydown', down], ['click', leave], ['focusin', wander], ['scroll', moved], ['resize', fits]];
function unlock() {
  if (!root.classList.contains('locked')) return;
  root.classList.remove('locked'); $('first').classList.remove('on');
  for (const [name, act] of watched) removeEventListener(name, act, true);
}
if (!location.hash && scrollY < 3) {
  root.classList.add('locked');
  for (const [name, act] of watched) addEventListener(name, act, { capture: true, passive: true });
  fits();
}

/* Falera's "Download" button on Discord links to #get, the answer about getting it. */
function answer() {
  if (location.hash !== '#get') return;
  $('get').open = true;
  $('get').scrollIntoView({ block: 'center', behavior: 'instant' });
}
addEventListener('hashchange', answer); addEventListener('load', answer); answer();

/* The video */
const movie = $('movie');
$('movie-play').onclick = () => { $('movie-play').hidden = true; movie.controls = true; movie.play().catch(() => {}); movie.focus(); note('You watched the video', 'media/film.jpg'); };
watchView(movie, .3, seen => { if (!seen) movie.pause(); });
movie.onplay = () => clip.pause();
movie.onpause = () => { if (!calm || shown) play(); };

/* Size limit */
for (const button of $('size').querySelectorAll('button')) button.onclick = () => {
  for (const other of $('size').querySelectorAll('button')) other.setAttribute('aria-pressed', other === button);
  const size = Number(button.dataset.size);
  $('size').style.setProperty('--s', size / 64);
  $('size-now').textContent = size === 64 ? '64 MB, untouched' : `Under ${size} MB`;
};

/* Cover something up */
const blur = $('blur'), cover = $('cover');
let held = false; // true once the visitor has moved the box
function coverAt(x, y) {
  const c = cover.getBoundingClientRect();
  blur.style.left = clamp(x, 0, 1 - blur.offsetWidth / c.width) * 100 + '%'; blur.style.top = clamp(y, 0, 1 - blur.offsetHeight / c.height) * 100 + '%';
  const b = blur.getBoundingClientRect(), t = $('text').getBoundingClientRect();
  const both = Math.max(0, Math.min(b.right, t.right) - Math.max(b.left, t.left)) * Math.max(0, Math.min(b.bottom, t.bottom) - Math.max(b.top, t.top));
  const hidden = both > t.width * t.height * .85;
  $('cover-tip').textContent = hidden ? 'Nobody will ever know.' : held ? 'Drag the box over the message.' : 'You can move this box. Watch.';
  blur.classList.toggle('known', held || hidden);
  if (hidden && held) note('You hid Mum’s message', 'media/frost.jpg');
}
const take = () => { held = true; $('cover-hand').classList.remove('on'); blur.classList.remove('yours'); blur.classList.add('known'); };
blur.onpointerdown = event => {
  take();
  blur.setPointerCapture(event.pointerId);
  const b = blur.getBoundingClientRect(), dx = event.clientX - b.left, dy = event.clientY - b.top;
  blur.onpointermove = e => { const c = cover.getBoundingClientRect(); coverAt((e.clientX - dx - c.left) / c.width, (e.clientY - dy - c.top) / c.height); };
  blur.onpointerup = blur.onpointercancel = () => { blur.onpointermove = null; };
};
blur.onkeydown = event => {
  const way = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06] }[event.key];
  if (!way) return;
  event.preventDefault(); take();
  coverAt(blur.offsetLeft / cover.clientWidth + way[0], blur.offsetTop / cover.clientHeight + way[1]);
};

// The first time it comes into view, the box covers the message by itself, goes back, and it is the visitor's turn.
let coverSeen = false;
watchView(cover, .7, async seen => {
  if (!seen || coverSeen || held) return;
  coverSeen = true;
  const pointer = $('cover-hand'), pause = ms => new Promise(go => setTimeout(go, ms));
  const go = async ([x0, y0], [x1, y1], time) => {
    const start = performance.now();
    for (let p = 0; p < 1 && !held;) {
      await new Promise(requestAnimationFrame);
      if (held) return;
      p = Math.min(1, (performance.now() - start) / time);
      const ease = p * p * (3 - 2 * p), x = x0 + (x1 - x0) * ease, y = y0 + (y1 - y0) * ease;
      coverAt(x, y);
      pointer.style.transform = `translate(${blur.offsetLeft + blur.offsetWidth * .72}px, ${blur.offsetTop + blur.offsetHeight * .62}px)`;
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
  { pick: 'Playing Low Orbit', name: 'Low Orbit with Falera', line: 'Clipping Low Orbit', art: 'orbit', world: 'orbit', since: 41 },
  { pick: 'Recording Salt Flats', name: 'Salt Flats with Falera', line: 'Recording Salt Flats', art: 'rose', world: 'rose', since: 1284 },
  { pick: 'Game name hidden', name: 'A game with Falera', line: 'Clipping a game', art: 'logo', world: 'moss', since: 367, plain: true },
  { pick: 'No game open', name: 'Screen Recording with Falera', line: 'Clipping Screen Recording', art: 'screen', world: 'frost', since: 95 },
];
const file = name => 'media/' + name + (name === 'logo' || name === 'screen' ? '.png' : '.jpg');
let mood = moods[0], moodAt = performance.now(), chosen = false;
for (const item of moods) {
  item.button = document.createElement('button'); item.button.textContent = item.pick;
  item.button.onclick = () => { chosen = true; setMood(item); note('You tried the Discord status', 'media/orbit.jpg'); };
  item.back = new Image(); item.back.alt = ''; item.back.loading = 'lazy'; item.back.src = file(item.world);
  $('moods').append(item.button); $('worlds').append(item.back);
}
function setMood(item) {
  mood = item; moodAt = performance.now();
  for (const other of moods) { other.button.setAttribute('aria-pressed', other === item); other.back.classList.toggle('on', other === item); }
  $('a-name').textContent = item.name; $('a-line').textContent = item.line;
  $('a-art').src = file(item.art); $('a-badge').hidden = !!item.plain;
  $('banner').style.backgroundImage = `url(${file(item.world)})`;
  $('activity').classList.remove('swap'); void $('activity').offsetWidth; $('activity').classList.add('swap');
  clock();
}
const clock = () => { $('a-time').textContent = stamp(item_time()); };
const item_time = () => mood.since * 1000 + performance.now() - moodAt;
setMood(mood);
setInterval(clock, 500);
let seen = false;
watchView($('profile'), .6, on => { seen = on; });
if (!calm) setInterval(() => { if (seen && !chosen && !document.hidden) setMood(moods[(moods.indexOf(mood) + 1) % moods.length]); }, 4200);

/* What this page kept */
watchView($('kept'), .15, seen => {
  if (!seen) return;
  const list = [did[0], ...did.slice(1).slice(-4), { at: performance.now() - begun, name: 'You got here' }];
  $('log').replaceChildren(...list.map(({ at, name, picture }) => {
    const item = document.createElement('li'), time = document.createElement('time');
    time.textContent = stamp(at);
    if (picture) item.style.backgroundImage = `linear-gradient(#0c0d1499, #0c0d1440), url("${picture}")`;
    item.append(time, name); return item;
  }));
});

/* One loop for everything that follows the scroll or the playhead */
function frameStep() {
  film.style.setProperty('--p', game.currentTime / (game.duration || full));
  if (document.activeElement !== seek || !game.paused) seek.value = game.currentTime;
  $('clock').textContent = '00:' + game.currentTime.toFixed(2).padStart(5, '0');
  if (!clip.paused && (clip.currentTime >= final() - .05 || clip.currentTime < first() - .3)) clip.currentTime = first();
  $('head').style.setProperty('--p', clamp(clip.currentTime / full));
  voices(); captions();
  if (!calm) {
    tell();
    const r = $('screen').getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) $('screen').style.setProperty('--z', .72 + .28 * clamp((innerHeight - r.top) / (innerHeight * .8)));
  }
  requestAnimationFrame(frameStep);
}
range(); show(); label(); stage(); frameStep();
