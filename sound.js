/* The sound of the live game. One part plays along while you fly. The other makes the sound of a replay, so it can be started anywhere, muted and turned down. */
(() => {
const parts = {}, ready = Promise.all(Object.entries(window.FALERA_RECORDED).map(async ([name, data]) => { try { parts[name] = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer); } catch {} }));
const LOUD = { boom: .36, big: .44, shot: .075, air: .1 };
function one(box, to, event, at) { // a shot or an explosion
  const name = event.name === 'boom' && event.big > 1 ? 'big' : event.name; if (!parts[name]) return; const s = box.createBufferSource(), g = box.createGain(), p = box.createStereoPanner();
  s.buffer = parts[name]; s.playbackRate.value = .94 + Math.abs(Math.sin(event.t * 91)) * .12; g.gain.value = LOUD[name]; p.pan.value = event.side || 0; s.connect(g).connect(p).connect(to); s.start(at);
}
function hum(box, to) { const s = box.createBufferSource(), g = box.createGain(); s.buffer = parts.air; s.loop = true; s.loopStart = .3; s.loopEnd = 4.3; g.gain.value = LOUD.air; s.connect(g).connect(to); return { s, g }; }
// While flying: live.on(true) after a click, then live.say(events) and live.speed(0 to 1.4)
window.makeGameSound = () => {
  let box, out, engine, on = false;
  const me = {
    ready,
    async on(yes) { on = yes; if (yes) { box ??= new AudioContext(); if (box.state === 'suspended') box.resume(); await ready; if (!out) { out = box.createGain(); out.gain.value = 0; out.connect(box.destination); if (parts.air) { engine = hum(box, out); engine.s.start(0, .3); } } } if (out) out.gain.setTargetAtTime(on ? 1 : 0, box.currentTime, on ? .25 : .06); },
    say(event) { if (on && out) one(box, out, event, 0); },
    speed(v) { if (engine) { engine.s.playbackRate.setTargetAtTime(.55 + v * .45, box.currentTime, .12); engine.g.gain.setTargetAtTime(LOUD.air * (.25 + v * .75), box.currentTime, .12); } },
  };
  return me;
};
// The sound of a replay as one piece, and how loud it is, one letter for each twentieth of a second, like in the editor's rows
window.replaySound = async replay => {
  await ready; const box = new OfflineAudioContext(2, Math.round(replay.long * 48000), 48000), out = box.createGain(); out.connect(box.destination);
  if (parts.air) { const { s, g } = hum(box, out); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(LOUD.air, .35); g.gain.setValueAtTime(LOUD.air, replay.long - .4); g.gain.linearRampToValueAtTime(0, replay.long); s.start(0, .3); }
  for (const event of replay.heard) one(box, out, event, event.t); out.gain.setValueAtTime(1, replay.long - .25); out.gain.linearRampToValueAtTime(0, replay.long);
  const sound = await box.startRendering(), count = 164, a = sound.getChannelData(0), size = Math.floor(a.length / count), loud = Array.from({ length: count }, (_, i) => { let q = 0; for (let k = i * size; k < (i + 1) * size; k += 4) q += a[k] * a[k]; return Math.sqrt(q / size * 4); }), top = Math.max(...loud, 1e-6);
  return { sound, level: loud.map(v => Math.min(35, Math.round((v / top) ** .75 * 35)).toString(36)).join('') };
};
// A player for that sound: it follows the clip's playhead
window.makeReplayPlayer = () => {
  let box, gain, piece = null, playing = null, from = 0, began = 0;
  const stop = () => { if (playing) { playing.onended = null; try { playing.stop(); } catch {} playing = null; } };
  return {
    load(sound) { stop(); piece = sound; },
    // Called on every picture with where the clip is. It starts, stops and jumps by itself.
    follow(time, going, loud) {
      if (!going || !piece || loud <= .001) { stop(); return; } box ??= new AudioContext(); if (box.state === 'suspended') box.resume(); if (!gain) { gain = box.createGain(); gain.connect(box.destination); }
      gain.gain.setTargetAtTime(loud, box.currentTime, .03); if (playing && Math.abs(from + box.currentTime - began - time) < .12) return;
      stop(); playing = box.createBufferSource(); playing.buffer = piece; playing.connect(gain); playing.start(0, Math.min(time, piece.duration - .01)); from = time; began = box.currentTime;
    },
  };
};
})();
