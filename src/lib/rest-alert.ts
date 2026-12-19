"use client";

let ctx: AudioContext | null = null;

/** Call from a tap: browsers (iOS especially) only allow audio that was unlocked by a user gesture. */
export function primeRestAlert(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { /* audio unavailable: the visual timer still works */ }
}

/** Three short beeps and a vibration. Works while the app is open and the screen is on. */
export function alertRestDone(sound: boolean): void {
  if (!sound) return;
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* unsupported (iOS) */ }
  if (!ctx || ctx.state !== "running") return;
  const c = ctx;
  [0, 0.22, 0.44].forEach((t) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, c.currentTime + t);
    gain.gain.exponentialRampToValueAtTime(0.25, c.currentTime + t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.16);
    osc.connect(gain).connect(c.destination);
    osc.start(c.currentTime + t);
    osc.stop(c.currentTime + t + 0.18);
  });
}
