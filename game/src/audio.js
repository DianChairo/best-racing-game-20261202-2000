// Ember Coast GP — sound. One job: synthesized WebAudio only (no audio files): an engine
// hum that follows speed, countdown beeps, a scrape hiss and a finish fanfare.
export function makeAudio() {
  const audio = {
    ctx: null, engineOsc: null, engineGain: null, scrapeGain: null, muted: false,
  };

  /** Create the context on the first user gesture; browsers block it before then. */
  audio.ensure = function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    audio.engineOsc = osc;
    audio.engineGain = gain;
    // Looping noise for the wall scrape, silent until a car scrapes.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 2400;
    const scrapeGain = ctx.createGain();
    scrapeGain.gain.value = 0;
    noise.connect(noiseFilter);
    noiseFilter.connect(scrapeGain);
    scrapeGain.connect(ctx.destination);
    noise.start();
    audio.scrapeGain = scrapeGain;
  };

  /** Engine pitch and volume follow the player's speed; scrape hisses while scraping. */
  audio.engine = function engine(speedKmh, scraping, racing) {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    const rpm = 50 + speedKmh * 1.15;
    audio.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.05 : 0.015, t, 0.1);
    audio.scrapeGain.gain.setTargetAtTime(scraping ? 0.06 : 0, t, 0.05);
  };

  audio.beep = function beep(freq, seconds) {
    if (!audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  };

  /** Three short beeps and a long go-beep for the start lights. */
  audio.countdown = function countdown(light) {
    audio.beep(light === 3 ? 880 : 440, light === 3 ? 0.5 : 0.18);
  };

  /** Little rising fanfare when the player finishes. */
  audio.fanfare = function fanfare() {
    if (!audio.ctx || audio.muted) return;
    [523, 659, 784, 1046].forEach((freq, i) => {
      setTimeout(() => audio.beep(freq, 0.35), i * 140);
    });
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.ctx && audio.engineGain) {
      audio.engineGain.gain.value = 0;
      audio.scrapeGain.gain.value = 0;
    }
    return audio.muted;
  };

  return audio;
}
