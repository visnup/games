let audio: AudioContext | undefined;
let noise: AudioBuffer;

type Note = { at: number; hz: number; to?: number; length: number; volume: number; kind?: OscillatorType | "noise" };

/** Plays `notes`, timed in seconds from now, unless the page is hidden or was never clicked. Returns a function that cuts them off. */
function play(notes: Note[]) {
  let out: GainNode | undefined;
  let stopped = false;
  const asked = performance.now();
  try {
    if (document.hidden) return () => {};
    audio ??= new AudioContext();
    const a = audio;
    // before a first click, resume() waits for one, and the moment has passed
    a.resume().then(
      () => {
        if (stopped || performance.now() - asked > 200) return;
        if (!noise) {
          noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
          const samples = noise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        out = a.createGain();
        out.connect(a.destination);
        for (const { at, hz, to = hz, length, volume, kind = "sine" } of notes) {
          const start = a.currentTime + at;
          const gain = a.createGain();
          gain.gain.setValueAtTime(volume, start);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
          gain.connect(out);
          const pitch = (p: AudioParam) => {
            p.setValueAtTime(hz, start);
            p.exponentialRampToValueAtTime(to, start + length);
          };
          if (kind === "noise") {
            const source = a.createBufferSource();
            const band = a.createBiquadFilter();
            source.buffer = noise;
            band.type = "bandpass";
            band.Q.value = 1.5;
            pitch(band.frequency);
            source.connect(band).connect(gain);
            source.start(start, Math.random() * 0.5);
            source.stop(start + length);
          } else {
            const source = a.createOscillator();
            source.type = kind;
            pitch(source.frequency);
            source.connect(gain);
            source.start(start);
            source.stop(start + length);
          }
        }
      },
      () => {},
    );
  } catch {}
  return () => {
    stopped = true;
    out?.disconnect();
  };
}

/** A die knocking on the table at each of `times`, softer each bounce. */
const knock = (times: number[]): Note[] =>
  times.flatMap((at, bounce) => {
    const volume = 0.35 * 0.55 ** bounce;
    return [
      { at, hz: 1800 + Math.random() * 1600, length: 0.045, volume, kind: "noise" as const },
      { at, hz: 260 + Math.random() * 120, to: 120, length: 0.07, volume: volume * 0.6 },
    ];
  });

const SYMBOLS = {
  hit: (at: number): Note[] => [
    { at, hz: 130, to: 38, length: 0.45, volume: 0.45 },
    { at, hz: 900, to: 160, length: 0.3, volume: 0.4, kind: "noise" },
  ],
  building: (at: number): Note[] => [
    { at, hz: 95, to: 32, length: 0.55, volume: 0.45 },
    { at, hz: 420, to: 90, length: 0.45, volume: 0.5, kind: "noise" },
  ],
  key: (at: number): Note[] => [2093, 2637, 3136].map((hz, i) => ({ at: at + i * 0.05, hz, length: 0.18, volume: 0.05, kind: "triangle" })),
  self: (at: number): Note[] => [{ at, hz: 3200, to: 500, length: 0.4, volume: 0.22, kind: "noise" }],
  intercept: (at: number): Note[] => [988, 1480].map((hz) => ({ at, hz, length: 0.7, volume: 0.07 })),
};

/** Dice that bounce at `bounces`, each die's times, then each of `symbols` at its time. All in seconds. */
export const clatter = (bounces: number[][], symbols: { symbol: keyof typeof SYMBOLS; at: number }[]) => play([...bounces.flatMap(knock), ...symbols.flatMap(({ symbol, at }) => SYMBOLS[symbol](at))]);
