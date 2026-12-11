/**
 * Tiny Web Audio synthesizer for the stage-unlock chime. No asset file
 * needed — generates a two-tone arpeggio at call time using the standard
 * AudioContext oscillator. Lazily creates the context on first use because
 * modern browsers block AudioContext creation until a user gesture.
 *
 * The chime is opt-in: callers must construct the hook with `enabled` and
 * we only schedule audio if the user has explicitly enabled it.
 */
export function playChime(enabled: boolean) {
  if (!enabled) return;
  if (typeof window === "undefined") return;
  // Lazy AudioContext — must be created on (or after) a user gesture for
  // the browser to allow playback.
  const Ctor =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  const ctx = new Ctor();
  const now = ctx.currentTime;
  // Two-note ascending arpeggio: C5 → E5. Pleasant + recognisable.
  const tones: Array<{ at: number; freq: number; dur: number; gain: number }> = [
    { at: 0, freq: 523.25, dur: 0.18, gain: 0.18 },
    { at: 0.18, freq: 659.25, dur: 0.32, gain: 0.18 },
  ];
  for (const t of tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = t.freq;
    gain.gain.setValueAtTime(0, now + t.at);
    gain.gain.linearRampToValueAtTime(t.gain, now + t.at + 0.02);
    gain.gain.linearRampToValueAtTime(0, now + t.at + t.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + t.at);
    osc.stop(now + t.at + t.dur);
  }
  // Close the context shortly after to free browser resources.
  setTimeout(() => ctx.close().catch(() => {}), 800);
}
