let ctx: AudioContext | null = null;

/** Three soft, low chimes. Generated with Web Audio so no asset file is needed. */
export function playChime(): void {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    [0, 0.35, 0.7].forEach((offset, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = [523.25, 659.25, 783.99][i]; // C5 E5 G5
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, t + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.6);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.65);
    });
  } catch {
    // Audio unavailable (e.g. autoplay policy); silently skip.
  }
}
