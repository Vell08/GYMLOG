// Short alarm beep synthesized as a WAV blob — no asset needed, plays through
// the standard HTMLAudioElement path so it follows OS audio routing (headset etc.).
let cachedUrl: string | null = null;

function buildBeepUrl(): string {
  const sampleRate = 22050;
  const duration = 0.7;
  const n = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(44 + n * 2);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + n * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    // two-tone beep (880Hz -> 660Hz) with exponential decay
    const freq = t < 0.35 ? 880 : 660;
    const phase = t - Math.floor(t / 0.35) * 0.35;
    const env = Math.exp(-4 * phase);
    const s = Math.sin(2 * Math.PI * freq * t) * env * 0.7;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true);
  }
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

export function playBeep() {
  try {
    cachedUrl ??= buildBeepUrl();
    const audio = new Audio(cachedUrl);
    audio.volume = 1;
    void audio.play().catch(() => {});
  } catch {
    /* audio unsupported or autoplay blocked */
  }
}
