let ctx;

/** Phát tiếng "ting" bằng WebAudio, không cần file âm thanh. */
export function playDing(times = 2) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + i * 0.22;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(i % 2 ? 1320 : 880, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.21);
    }
  } catch {
    /* trình duyệt chặn âm thanh khi chưa tương tác */
  }
}

export function vibrate(ms = 120) {
  if (navigator.vibrate) navigator.vibrate(ms);
}
