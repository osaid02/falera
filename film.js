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

const root = document.documentElement, game = $('game'), clip = $('clip'), rewind = $('rewind');
// Big screens get sharp games: 2560 x 1440 at the top, because that picture is wider than the screen, and 1920 x 1080 below.
// Phones and people who save data get the 1280 x 720 files. A big screen on a slow connection starts with those too, and changes
// to the sharp ones as soon as they have arrived. A PC that can't keep up goes back to the small ones.
const large = !document.documentElement.classList.contains('soft') && Math.max(innerWidth, innerHeight) * devicePixelRatio >= 1300 && Math.min(innerWidth, innerHeight) >= 600 && !navigator.connection?.saveData;
const wide = large ? 2560 : 1280, high = wide * 9 / 16, arrived = {};
let sharp = large && !(navigator.connection?.downlink < 8), weak = false, coming = new Promise(done => setTimeout(done, 1500));
function movieOf(kind, id) {
  const name = kind + '-' + id, small = `media/${name}.mp4`, best = `media/${name}-hd.mp4`;
  if (!large || weak || sharp) return sharp ? best : small;
  if (arrived[name]) return arrived[name];
  if (arrived[name] === undefined) {
    arrived[name] = '';
    coming = coming.then(() => fetch(best)).then(answer => answer.ok ? answer.blob() : Promise.reject()).then(file => {
      arrived[name] = URL.createObjectURL(file);
      const video = { hero: game, game: clip, rewind }[kind];
      if (weak || (kind === 'hero' ? playing.id : video.dataset.game) !== id) return;
      const time = video.currentTime, going = !video.paused;
      video.src = arrived[name]; video.currentTime = time;
      if (kind === 'hero') stage(); else if (kind === 'game' && going) play();
    }).catch(() => {});
  }
  return small;
}
for (const name of ['back', 'wipe', 'ship']) { $(name).width = wide; $(name).height = high; }
game.src = movieOf('hero', 'canyon');
/* Five games to pick from. They share one flight and one set of sounds, so the editor below fits all of them. */
const games = [['canyon', 'Canyon Run'], ['frost', 'Frostline'], ['moss', 'Greenwake'], ['rose', 'Salt Flats'], ['night', 'Low Orbit']].map(([id, name]) => ({ id, name, still: `media/still-${id}.jpg` }));
let playing = games[0], turning = !calm; // turning: the games take turns until the visitor does something
const back = $('back').getContext('2d'), wipe = $('wipe').getContext('2d');
for (const one of games) {
  one.button = document.createElement('button'); one.button.title = one.name; one.button.setAttribute('aria-label', one.name); one.button.style.backgroundImage = `url(${one.still})`;
  one.button.innerHTML = `<span>${one.name}</span>`;
  one.button.onclick = () => { turning = false; pickGame(one); if (!root.classList.contains('locked')) follow(); note('You picked ' + one.name, one.still); };
  $('games').append(one.button);
}
function named() {
  for (const one of games) one.button.setAttribute('aria-pressed', one === playing);
  for (const place of document.querySelectorAll('.which')) place.textContent = playing.name;
  $('strip').style.backgroundImage = `url(media/strip-${playing.id}.jpg)`; root.style.setProperty('--strip', `url(media/strip-${playing.id}.jpg)`);
  document.documentElement.dataset.game = playing.id;
}
function pickGame(one, from = game.currentTime) {
  if (one === playing) return;
  playing = one; named();
  wipe.drawImage($('back'), 0, 0); $('wipe').getAnimations().forEach(x => x.cancel()); $('wipe').style.clipPath = 'none';
  game.src = movieOf('hero', one.id); game.currentTime = from; stage();
  game.onseeked = game.onloadeddata = () => {
    if (game.readyState < 2) return;
    game.onseeked = game.onloadeddata = null; paint(true);
    $('wipe').animate([{ clipPath: 'polygon(0 0, 130% 0, 100% 100%, -30% 100%)' }, { clipPath: 'polygon(0 0, 0 0, -30% 100%, -30% 100%)' }], { duration: calm ? 1 : 900, easing: 'cubic-bezier(.7, 0, .2, 1)' }).onfinish = () => { $('wipe').style.clipPath = 'inset(100%)'; };
    $('wipe').style.clipPath = 'inset(100%)';
  };
}
// The story and the editor get the same game. They wait for it until the visitor leaves the first screen.
function follow() {
  if (clip.dataset.game === playing.id) return;
  clip.dataset.game = rewind.dataset.game = playing.id;
  clip.poster = rewind.poster = playing.still; clip.src = movieOf('game', playing.id); rewind.src = movieOf('rewind', playing.id);
  $('trim').style.backgroundImage = `url(media/strip-${playing.id}.jpg)`; $('shrunk').style.backgroundImage = `url(${playing.still})`;
  reel.load(`media/reel-${playing.id}.jpg`);
}
// The game is drawn twice: once behind the headline, and the ship on its own in front of it. The film has the ship's shape in its lower half.
const ship = (() => {
  if (root.classList.contains('soft')) {
    // The lower half of each small film holds a white ship on black. All five ships
    // fit in this padded area. Blend just that area without uploading video to software WebGL.
    const pen = $('ship').getContext('2d', { willReadFrequently: true });
    const x = 192, y = 240, w = 896, h = 480, stride = w * 4;
    // Same soft edge as the shader below, using the sum of nine neighbouring pixels.
    const alpha = new Uint8ClampedArray(9 * 255 + 1);
    for (let i = 0; i < alpha.length; i++) {
      const t = clamp((i / (9 * 255) - .42) / .53);
      alpha[i] = 255 * t * t * (3 - 2 * t);
    }
    return () => {
      if (pen.canvas.hidden) return;
      try {
        pen.drawImage(game, x, y + high, w, h, x, y, w, h);
        const mask = pen.getImageData(x, y, w, h), data = mask.data;
        for (let row = 0; row < data.length; row += stride) {
          const end = row + stride - 4;
          data[row + 3] = data[end + 3] = 0;
          let a = Math.max(0, row - stride) + 4, b = Math.min(row + stride, data.length - stride) + 4;
          for (let i = row + 4; i < end; i += 4, a += 4, b += 4) {
            data[i + 3] = alpha[data[a - 4] + data[a] + data[a + 4] +
              data[i - 4] + data[i] + data[i + 4] + data[b - 4] + data[b] + data[b + 4]];
          }
        }
        pen.putImageData(mask, x, y);
        pen.globalCompositeOperation = 'source-in';
        pen.drawImage(game, x, y, w, h, x, y, w, h);
        pen.globalCompositeOperation = 'source-over';
      } catch { pen.canvas.hidden = true; } // A page opened from a folder may not read its own video.
    };
  }
  const canvas = $('ship'), gl = canvas.getContext('webgl', { premultipliedAlpha: true }); if (!gl) return () => {};
  // Across all five 1280 × 720 game loops the ship stays in this area, with room for its soft edge.
  // Skip the transparent pixels around it, especially when WebGL runs on the CPU.
  if (wide === 1280) {
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(192, 0, 896, 480);
  }
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 v;uniform sampler2D t;uniform vec3 k;uniform vec2 near;void main(){float y=1.-v.y,m=0.;for(int i=0;i<9;i++)m+=texture2D(t,vec2(v.x*k.y,k.x+y*k.z)+vec2(mod(float(i),3.)-1.,floor(float(i)/3.)-1.)*near).r;m=smoothstep(.42,.95,m/9.);gl_FragColor=vec4(texture2D(t,vec2(v.x,y*k.x)).rgb*m,m);}']]) { const part = gl.createShader(type); gl.shaderSource(part, code); gl.compileShader(part); gl.attachShader(program, part); }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0); smoothTexture(gl);
  const k = gl.getUniformLocation(program, 'k'), near = gl.getUniformLocation(program, 'near');
  return () => { try {
    // The ship's shape is under the picture: as large as it in the small files, half as large in the sharp ones.
    if (game.videoWidth > 1500) { gl.uniform3f(k, 2 / 3, .5, 1 / 3); gl.uniform2f(near, .0004, .00045); } else { gl.uniform3f(k, .5, 1, .5); gl.uniform2f(near, .0009, .0008); } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, game); gl.drawArrays(gl.TRIANGLES, 0, 3); } catch { canvas.hidden = true; } }; // a page opened from a folder may not read its own video
})();
function smoothTexture(gl) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
}
let painted = -1;
function paint(always) {
  if (game.readyState < 2 || game.seeking && !always || !always && game.currentTime === painted) return;
  painted = game.currentTime; back.drawImage(game, 0, 0, game.videoWidth, game.videoWidth * 9 / 16, 0, 0, wide, high); ship();
}

/* The game at the top */
const film = $('film'), seek = $('seek');
// Sound is on from the start. Most browsers only allow that after the first click or key, so until then the page asks for one.
let running = !calm, onStage = true, heroLoud = true, blocked = false;
if (calm) { game.autoplay = false; game.pause(); }
function stage() {
  if (running && onStage && !document.hidden) {
    const loudly = heroLoud && !blocked; if (loudly && game.muted) swell(); game.muted = !loudly;
    game.play().catch(error => { if (error.name === 'NotAllowedError' && !blocked) { blocked = true; stage(); } });
  } else game.pause();
  hearing();
  icon($('toggle'), running ? 'pause' : 'play');
  $('toggle').setAttribute('aria-label', running ? 'Pause the game' : 'Play the game');
}
$('toggle').onclick = () => { turning = false; running = !running; stage(); };
watchView(document.querySelector('.hero'), .25, seen => { onStage = seen; stage(); });
seek.oninput = () => { turning = false; game.currentTime = seek.value; };
game.onended = () => { if (turning && scrollY < 40) { pickGame(games[(games.indexOf(playing) + 1) % games.length], 0); if (!root.classList.contains('locked')) follow(); return; } game.currentTime = 0; stage(); };
game.addEventListener('loadeddata', () => paint(true));
// A 30 fps film has one new picture for every two or more screen refreshes.
if (game.requestVideoFrameCallback) {
  const nextPicture = () => {
    if (onStage && !document.hidden) paint();
    game.requestVideoFrameCallback(nextPicture);
  };
  game.requestVideoFrameCallback(nextPicture);
}
// After a jump the browser can say it is done before the new picture is there. This draws it again once it really shows.
game.addEventListener('seeked', () => { if (game.paused || !game.requestVideoFrameCallback) setTimeout(() => paint(true), 250); });
// The picture and the ship move a little against each other, like things at different distances.
if (!calm) document.querySelector('.hero').addEventListener('pointermove', event => {
  if (event.pointerType === 'touch') return;
  root.style.setProperty('--mx', (.5 - event.clientX / innerWidth).toFixed(3)); root.style.setProperty('--my', (.5 - event.clientY / innerHeight).toFixed(3));
});
function hearing() {
  const on = heroLoud && !blocked;
  icon($('hero-sound'), on ? 'on' : 'off'); $('ask').hidden = !blocked || !running;
  $('hero-sound').setAttribute('aria-label', on ? 'Turn the game’s sound off' : 'Turn the game’s sound on');
}
// The sharp file is large. When it doesn't arrive in time, or the PC skips many of its pictures, the small one takes over.
let late, seenAll = 0, seenLost = 0, slowly = 0;
function lighter(now) {
  if (!sharp) return;
  sharp = false; weak = now; const time = game.currentTime; game.src = movieOf('hero', playing.id); game.currentTime = time; stage();
}
game.addEventListener('waiting', () => { clearTimeout(late); late = setTimeout(() => { if (running && onStage && !document.hidden && game.readyState < 3) lighter(false); }, 2500); });
game.addEventListener('playing', () => clearTimeout(late));
if (large) setInterval(() => {
  const all = game.getVideoPlaybackQuality?.(); if (!all || game.paused || document.hidden || weak || game.videoWidth < 1500) return;
  const shown = all.totalVideoFrames - seenAll, lost = all.droppedVideoFrames - seenLost; seenAll = all.totalVideoFrames; seenLost = all.droppedVideoFrames;
  slowly = shown > 30 && lost / shown > .35 ? slowly + 1 : 0;
  if (slowly > 1) { sharp = true; lighter(true); }
}, 2000);
function swell() { // not all at once
  const start = performance.now(); game.volume = 0;
  const up = () => { const now = clamp((performance.now() - start) / 700); game.volume = now; if (now < 1) requestAnimationFrame(up); };
  up();
}
$('hero-sound').onclick = () => { if (blocked) blocked = false; else heroLoud = !heroLoud; if (running) stage(); else hearing(); };
if (matchMedia('(pointer: coarse)').matches) $('ask').textContent = 'Tap anywhere for sound';
const firstTouch = event => { if (blocked && event.isTrusted && !['Escape', 'Tab'].includes(event.key) && !event.target.closest?.('#hero-sound')) { blocked = false; stage(); } };
addEventListener('pointerup', firstTouch, true); addEventListener('keydown', firstTouch, true);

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

/* Alt + F8: the picture flies from the game into the editor */
let flying = false, hide;
function save() {
  if (flying) return;
  flying = true; turning = false; follow(); movie.pause();
  const hero = !root.classList.contains('clipped') && scrollY < innerHeight * .6, shot = document.createElement('canvas');
  shot.width = 1280; shot.height = 720;
  let picture;
  try { shot.getContext('2d').drawImage(hero ? $('back') : clip, 0, 0, 1280, 720); picture = shot.toDataURL('image/jpeg', .7); } catch { picture = playing.still; } // a page opened from a folder may not copy the picture
  note('You kept the last 8 seconds', picture); keepClip(playing, '8 s', picture);
  setTimeout(fx.key); setTimeout(fx.save, 160);
  $('press').classList.add('down'); setTimeout(() => $('press').classList.remove('down'), 160);
  $('toast').hidden = false; clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, 2600);
  const land = () => {
    // The game and the story are over once there is a clip, so there is nothing to scroll back up to. The logo brings them back.
    root.classList.add('cut', 'clipped');
    scrollTo(0, scrollY + $('guide').getBoundingClientRect().top);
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
const watched = [['wheel', wheel], ['touchmove', nudge], ['keydown', down], ['click', leave], ['focusin', wander], ['scroll', moved], ['resize', fits]];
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
const live = [...document.querySelectorAll('video[data-live]')];
for (const one of live) cardStack.watch(one.parentElement, 0, seen => {
  one.dataset.on = seen ? 1 : '';
  if (calm) return;
  if (one.dataset.on && !document.hidden) { if (!one.getAttribute('src')) one.src = sharp && 'sharp' in one.dataset ? one.dataset.live.replace('.mp4', '-hd.mp4') : one.dataset.live; one.play().catch(() => {}); } else one.pause();
}, '15%');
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
const look = $('look'), zoomed = $('zoomed'), map = $('map').getContext('2d'), spotAt = { x: .5, y: .62 };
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
    tinyPen.drawImage(peekStill, 0, 0, tiny.width, tiny.height);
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
function frameStep(time = 0) {
  cardStack.update();
  if (!calm) whereNow(); // first the measuring, then the changes
  if (onStage) {
    film.style.setProperty('--p', game.currentTime / (game.duration || full));
    if (document.activeElement !== seek || !game.paused) seek.value = game.currentTime;
    $('clock').textContent = '00:' + game.currentTime.toFixed(2).padStart(5, '0');
  }
  if (!clip.paused && (clip.currentTime >= final() - .05 || clip.currentTime < first() - .3)) clip.currentTime = first();
  put($('head'), '--p', clamp(clip.currentTime / full));
  voices(); captions(); levels(); if (onStage && !game.requestVideoFrameCallback) paint();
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
