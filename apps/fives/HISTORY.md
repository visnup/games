# History

What the work on fives tried and measured, and where its numbers came from. `TODO.md`'s done items hold more.

- The simulator started laid out like hilt and monopoly-deal. The online app started as a copy of hilt's.
- 2026-11-20: A 200-tree, 63-leaf model made a learned game cost 50 times a default game. The rollout version of 50 trees and 31 leaves cost about 8 times. It gave up a little accuracy.
- 2026-11-20: `scripts/overrules.ts` on round 9 found `leadDown` and a wait in `take`. A later drop test removed the wait.
- 2026-11-24: A game against the bots with `scripts/play.ts` found flipping a lone high magenta first. Two subagent games against Medium found leaving 5 when forced to take.
- 2026-11-24: The first six rules from `scripts/costly.ts` all lost. Each fit the decisions it showed and cost elsewhere.
- Rounds 5 to 8 gained 0 to 1.5 points each. Round 8's refit with bigger trees gained 1.8 and 0.5.
- 2026-12-02: `scoreFast` compiled the 50-tree rollout model to JavaScript. Playouts ran 1.4× faster without changing a result.
