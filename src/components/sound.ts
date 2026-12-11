"use client";
/**
 * Generated chime (no audio files). Browsers only allow sound after the person
 * has tapped something once, so call unlockSound() from a button click.
 */
let ctx: AudioContext | null = null;

export function unlockSound() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

export function soundUnlocked() {
  return !!ctx && ctx.state === "running";
}

/** Two-tone "ding-dong". `times` repeats it for urgent alerts (new order, food ready). */
export function chime(times = 1) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  for (let r = 0; r < times; r++) {
    [880, 660].forEach((freq, i) => {
      const t = now + r * 0.9 + i * 0.22;
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.65);
    });
  }
}

export function vibrate(pattern: number[] = [300, 120, 300, 120, 500]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}
