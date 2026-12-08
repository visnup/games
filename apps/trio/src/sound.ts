let audio: AudioContext | undefined;

/** Whether this browser muted the table. */
export function muted() {
  try {
    return localStorage.getItem("muted") === "1";
  } catch {
    return false;
  }
}

export function setMuted(m: boolean) {
  try {
    localStorage.setItem("muted", m ? "1" : "0");
  } catch {}
}

/** Plays `notes` in Hz, `gap` seconds apart. Browsers keep audio off until the page has been clicked. */
function play(notes: number[], { gap = 0.1, length = 0.25, volume = 0.07, wave = "triangle" as OscillatorType } = {}) {
  if (muted()) return;
  try {
    audio ??= new AudioContext();
    notes.forEach((hz, i) => {
      const at = audio!.currentTime + i * gap;
      const tone = audio!.createOscillator();
      const gain = audio!.createGain();
      tone.type = wave;
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + length);
      tone.connect(gain).connect(audio!.destination);
      tone.start(at);
      tone.stop(at + length);
    });
  } catch {}
}

export const sounds = {
  flip: () => play([520], { length: 0.08, volume: 0.05, wave: "square" }),
  match: () => play([660, 990], { gap: 0.06, length: 0.15 }),
  trio: () => play([523, 659, 784, 1047], { gap: 0.09, length: 0.35 }),
  miss: () => play([330, 247], { gap: 0.14, length: 0.3, wave: "sawtooth", volume: 0.04 }),
  turn: () => play([660, 880], { gap: 0.12, length: 0.3 }),
  win: () => play([523, 659, 784, 1047, 784, 1047, 1319], { gap: 0.12, length: 0.4 }),
};
