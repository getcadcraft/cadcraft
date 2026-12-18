/* SPDX-License-Identifier: Apache-2.0 */
/* Original songs, synthesized in the page, plus beat finding for the player's own files. Also played at stitchbeat.projectz.xyz. */
const SONGS = [
  {id:'porch', name:'Porch Light',  note:'Easy, 96 BPM',   bpm:96,  bars:28, root:57, chords:[0,5,-4,-2], minor:true,  density:.34, seed:7},
  {id:'tram',  name:'Night Tram',   note:'Medium, 118 BPM',bpm:118, bars:36, root:52, chords:[0,-4,3,-2], minor:true,  density:.52, seed:21},
  {id:'kettle',name:'Kettle Storm', note:'Hard, 140 BPM',  bpm:140, bars:44, root:54, chords:[0,3,-2,5],  minor:false, density:.68, seed:99},
];
/* Classic mode: faster, odder, with a made-up sung voice, and two shapes at once. */
const CLASSIC = [
  {id:'spoon', name:'Spoon Parade',   note:'Easy, 112 BPM',   bpm:112, bars:30, root:55, chords:[0,1,0,-2],  minor:false, density:.50, seed:311, voice:true, combos:.18},
  {id:'moth',  name:'Moth Telephone', note:'Medium, 136 BPM', bpm:136, bars:40, root:50, chords:[0,6,-1,5],  minor:true,  density:.52, seed:577, voice:true, combos:.22},
  {id:'bonk',  name:'Bonk Ministry',  note:'Hard, 164 BPM',   bpm:164, bars:52, root:53, chords:[0,-6,1,-5], minor:true,  density:.66, seed:863, voice:true, combos:.34},
];
const ACTIONS = ['jump','duck','dash','twirl'];
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function tone(c, out, type, f, t, dur, vol, slideTo) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
/* Filters are built once per song and shared; one per hit made songs slow to build. */
function bus(c, out, type, freq, Q, level) {
  const f = c.createBiquadFilter(), v = c.createGain();
  f.type = type; f.frequency.value = freq; if (Q) f.Q.value = Q; v.gain.value = level;
  f.connect(v).connect(out);
  return f;
}
function noise(c, out, buf, t, dur, vol, freq) {
  const s = c.createBufferSource(), g = c.createGain();
  out.buses ||= {};
  s.buffer = buf; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(g).connect(out.buses[freq] ||= bus(c, out, 'highpass', freq, 0, 1)); s.start(t); s.stop(t + dur);
}

/* One sung syllable: a buzzy source through two vowel filters, with a little swoop. */
function voice(c, mouth, f, t, dur, bend) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f * bend, t);
  o.frequency.exponentialRampToValueAtTime(f, t + dur * .35);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); for (const filter of mouth) g.connect(filter);
  o.start(t); o.stop(t + dur + .02);
}
const VOWELS = [[730,1090],[270,2290],[530,1840],[570,840],[300,870]];   // ah ee eh oh oo

async function render(song) {
  const beat = 60 / song.bpm, lead = 2.4;
  const length = lead + song.bars * 4 * beat + 2;
  const rate = 24000;
  const c = new OfflineAudioContext(1, Math.ceil(length * rate), rate);
  const out = c.createDynamicsCompressor(); out.connect(c.destination);
  const nb = c.createBuffer(1, rate, rate), d = nb.getChannelData(0), r = rng(song.seed);
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  const mouths = song.voice ? VOWELS.map(v => [bus(c, out, 'bandpass', v[0], 9, 1), bus(c, out, 'bandpass', v[1], 9, .6)]) : [];
  const third = song.minor ? 3 : 4;
  const scale = song.minor ? [0,3,5,7,10,12,15] : [0,2,4,7,9,12,14];
  const motif = Array.from({length:16}, () => r() < 0.35 + song.density / 2 ? scale[Math.floor(r() * scale.length)] : null);
  for (let i = 0; i < 4; i++) noise(c, out, nb, lead - (4 - i) * beat * .5, .05, .25, 6000);
  for (let bar = 0; bar < song.bars; bar++) {
    const t0 = lead + bar * 4 * beat;
    const base = song.root + song.chords[bar % 4];
    const full = bar >= 2;
    for (let n of [0, third, 7]) tone(c, out, 'triangle', hz(base + n), t0, beat * 3.8, .055);
    for (let b = 0; b < 4; b++) {
      const t = t0 + b * beat;
      tone(c, out, 'sine', 140, t, .22, .7, 45);
      if (b % 2) noise(c, out, nb, t, .14, .28, 1800);
      noise(c, out, nb, t + beat / 2, .04, .12, 7000);
      tone(c, out, 'square', hz(base - 24 + (b === 3 ? 7 : 0)), t, beat * .42, .09);
      tone(c, out, 'square', hz(base - 12), t + beat / 2, beat * .3, .05);
    }
    if (full) for (let i = 0; i < 8; i++) {
      const m = motif[(bar % 2) * 8 + i];
      if (m !== null) tone(c, out, bar % 8 < 4 ? 'square' : 'sawtooth', hz(base + 12 + m), t0 + i * beat / 2, beat * .45, .06);
    }
    if (song.voice && full && bar % 8 !== 7) for (let i = 0; i < 8; i++) {
      const k = (bar % 4) * 8 + i;
      if ((k * 5 + song.seed) % 7 < 4) voice(c, mouths[(k * 7 + bar) % mouths.length], hz(base + 12 + scale[(k * 3 + (k >> 2)) % scale.length]), t0 + i * beat / 2, beat * .42,
        (k % 5 === 0) ? 1.5 : .84);
    }
    if (song.voice && bar % 8 === 7) voice(c, mouths[bar % mouths.length], hz(base + 24), t0 + beat * 2, beat * 1.6, .5);
  }
  return { buffer: await c.startRendering(), chart: chartFor(song, lead) };
}

/* Knots land on beats. The easy song uses whole beats only; harder songs add half beats. */
function chartFor(song, lead) {
  const beat = 60 / song.bpm, r = rng(song.seed * 13 + 1), chart = [];
  const step = song.density > .5 ? .5 : 1, minGap = Math.max(.42, beat * step);
  let last = -9;
  for (let b = 8; b < song.bars * 4 - 2; b += step) {
    const strong = b % 1 === 0 ? 1 : .35;
    const t = lead + b * beat;
    if (t - last < minGap || r() > song.density * strong) continue;
    const kinds = b < 24 ? 2 : b < 40 ? 3 : 4;
    let a = ACTIONS[Math.floor(r() * kinds)];
    if (song.combos && b >= 24 && r() < song.combos) {          // two shapes at once
      const other = ACTIONS.filter(x => x !== a);
      a += '+' + other[Math.floor(r() * other.length)];
    }
    chart.push({t, a});
    last = t;
  }
  return chart;
}

/* Energy-rise beat finding: peaks that stand above the local average. */
function analyse(buffer) {
  const data = buffer.getChannelData(0), hop = 1024, sr = buffer.sampleRate;
  const e = [];
  for (let i = 0; i + hop <= data.length; i += hop) {
    let s = 0; for (let j = i; j < i + hop; j++) s += data[j] * data[j];
    e.push(Math.log(1e-6 + s / hop));
  }
  const flux = e.map((v, i) => i ? Math.max(0, v - e[i - 1]) : 0);
  const w = Math.round(sr / hop), peaks = [];
  for (let i = 2; i < flux.length - 2; i++) {
    let sum = 0, n = 0;
    for (let j = Math.max(0, i - w); j < Math.min(flux.length, i + w); j++) { sum += flux[j]; n++; }
    const score = flux[i] - 1.5 * sum / n;
    if (score > .05 && flux[i] >= flux[i-1] && flux[i] >= flux[i+1]) peaks.push({t: i * hop / sr, score});
  }
  peaks.sort((a, b) => b.score - a.score);
  const want = buffer.duration * .9, picked = [];
  for (const p of peaks) {
    if (picked.length >= want) break;
    if (p.t > 2.5 && picked.every(q => Math.abs(q.t - p.t) > .5)) picked.push(p);
  }
  picked.sort((a, b) => a.t - b.t);
  return picked.map(p => ({t: p.t, a: ACTIONS[Math.floor(p.t * 1000 + p.score * 997) % 4]}));
}

export { SONGS, CLASSIC, render, analyse, chartFor };
