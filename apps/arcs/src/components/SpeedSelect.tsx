import { setStepSpeed, type Speed } from "kit/speed.ts";

/** How fast others' plays show, saved in this browser. */
export const SpeedSelect = ({ speed, setSpeed, className = "" }: { speed: Speed; setSpeed: (s: Speed) => void; className?: string }) => (
  <select
    className={`rounded-lg bg-white/10 text-white ${className}`}
    value={speed}
    onChange={(e) => {
      setSpeed(e.target.value as Speed);
      setStepSpeed(e.target.value as Speed);
    }}
  >
    <option value="fast">Fast</option>
    <option value="slow">Slow</option>
    <option value="off">Off</option>
  </select>
);
