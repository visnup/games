import { ENGINES } from "../engines/index.ts";
import { load } from "./board.ts";
import { begin, type play, type save } from "./frozen.ts";
import { type Choice, type Decision, type Game, mulberry32 } from "./game.ts";
import { replay, type Setup } from "./replay.ts";
import { ENGINE, type Start, startOf, type Stretch } from "./stretches.ts";

type Frozen = { play: typeof play; save: typeof save };
/** A game's stretches before this engine took it over, the engines that play them, and where they left it. */
export type Past = { stretches: Stretch[]; engines: Record<string, Frozen>; start: Start };

/** Whether this checkout has every engine a game needs. A page from before a deploy doesn't. */
export const knows = (stretches: Stretch[]) => stretches.every((s) => s.engine in ENGINES);

/** An engine loaded and couldn't play a game's picks: a rules fix took away an option someone picked. */
export class Unplayable extends Error {}

/** A game's past on earlier engines, or nothing when this one plays it all. */
export async function pastOf(setup: Setup, log: number[], stretches: Stretch[]): Promise<Past | undefined> {
  const engines: Past["engines"] = {};
  const start = await startOf(setup, log, stretches, async (engine, setup, picks, from) => {
    engines[engine] ??= (await ENGINES[engine]()) as Frozen;
    try {
      return engines[engine].play(setup, picks, from).leave();
    } catch (e) {
      throw new Unplayable(e instanceof Error ? e.message : String(e), { cause: e });
    }
  });
  return start && { stretches: stretches.at(-1)!.engine === ENGINE ? stretches.slice(0, -1) : stretches, engines, start };
}

/** An earlier engine's board as this engine's game, to look at. */
const view = (setup: Setup, board: string) => load(begin(setup, mulberry32(setup.seed)), board);

/**
 * `replay` for a game with a `past`: each pick on the engine it was made on. `onPick` gets each
 * game as one of this engine's, and `live` is the one being played, whose `log` says what follows.
 */
export function rerun(setup: Setup, log: number[], past?: Past, onPick?: (game: Game, d: Decision, choice: Choice, live: Game) => void): ReturnType<typeof replay> {
  const pick = onPick && ((g: Game, d: Decision, c: Choice) => onPick(g, d, c, g));
  if (!past) return replay(setup, log, {}, pick);
  const { stretches, engines, start } = past;
  if (onPick || log.length < start.n) {
    let from;
    for (const [i, s] of stretches.entries()) {
      const n = Math.min(stretches[i + 1]?.from ?? start.n, log.length);
      const { play, save } = engines[s.engine];
      const { decision, leave } = play(setup, log.slice(s.from, n), from, onPick && ((g, d, c) => onPick(view(setup, save(g)), d, c, g)));
      from = leave();
      if (n === log.length && n < start.n) return { game: view(setup, from.board), decision, n, made: [], last: -1, drawn: Array(setup.players).fill(n - 1), seats: new Array(n) };
    }
  }
  return replay(setup, log, {}, pick, start);
}

/** `rerun`, with copies of the board from before its last pick, at each line that followed, and at the end. An earlier engine's pick has none. */
export function slowly(setup: Setup, log: number[], past?: Past) {
  const boards: Game[] = [];
  let n = past?.start.n ?? 0;
  if (log.length <= n) return { ...rerun(setup, log, past), boards };
  const copy = (g: Game) => boards.push(Object.assign(g.clone(), { log: undefined }));
  const end = replay(
    setup,
    log,
    {},
    (g) => {
      if (++n < log.length) return;
      copy(g);
      g.log = () => copy(g);
    },
    past?.start,
  );
  end.game.log = undefined;
  return { ...end, boards: [...boards, end.game] };
}

/** `d` as this engine offers it in `g`, or nothing if its options differ. */
export function today(g: Game, d: Decision): Decision | undefined {
  try {
    const now = g.decision();
    return now && now.seat === d.seat && JSON.stringify(now.options) === JSON.stringify(d.options) ? now : undefined;
  } catch {
    return undefined;
  }
}
