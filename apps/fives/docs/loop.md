# The loop

The goals, in order:

1. **A faithful engine.** The booklet's rules are tests. Every reading the booklet leaves open is a `Rules` flag or an entry in [`engine.md`](engine.md)'s "Interpretations". Every number depends on this.
2. **Know how to play Fives well, and say so to people.** The README is for someone who wants to play better. Its rules list, strategies and prose say what wins and why, in a player's words.
3. **Strong bots online.** Easy plays face up only. Medium is the default. Hard is the learned model.

The tools, cheapest first:

- **The default** (`defaultPolicy`) is rules a person can follow. It costs minutes to improve. A better default also makes Medium stronger.
- **Playouts** are the upper bound. They're too slow for anything but checking and labeling.
- **The learned model** improves by rounds of training on stronger and stronger play (`round.sh`). Each round takes hours.

## The steps

1. **Find a candidate rule**, from any source:
   - `scripts/overrules.ts`: where the model's pick differs from the default's.
   - `scripts/decisions.ts`: where playouts clearly prefer another play.
   - A person's game, when its review shows a costly play.
   - A game against the bots with `scripts/play.ts`.
   - `scripts/costly.ts`: Medium's costliest decisions in playouts. A single costly decision rarely makes a rule.
2. **Write it as a variant** in `scripts/variants.ts`, with a few alternatives: the cheapest card or the biggest, every situation or only near 25. Screen them at 2,000 games. Run the best at 40,000.
3. **Adopt it in `STEPS`** if it beats the default beyond the noise (±0.5 points at 40,000 games). It must also win against `--field league`. Rules cycle. A rule that beats one default often loses to the default after it. So a rule that only wins against today's default stays out.
   - Recheck it against `--field playouts` and `--field learned`. They say whether the rule bets on how weak players play.
   - Hard reads the default's pick. Check Hard told the new pick against Hard told the old one.
   - Keep the old behavior in `variants.ts`, marked "(previous)". Add the old default to `LEAGUE`.
   - The step's comment gives its gains and where it came from.
   - Refit `chance` with `scripts/chance.ts`.
4. **Rerun the README's tables.** The default plays in every one, or every one plays against it. Run `sim.ts`, `strategies.ts` and `variants.ts`, then `charts.ts`. The playouts tables take hours. When you don't rerun them, say which default they played against.
5. **Write it up for people.** Add the rule to the README in plain words. Say what it changes about how to play, and why. Update every bit of prose a rerun table contradicts. A finding that doesn't become a rule goes in the prose too. Then update `TODO.md`.
6. **Train a round** when the default or the data changes. Adopt it if it beats the last round beyond the noise without losing ground to older ones. Then go back to step 1 with the new model.

## When to dig in, and when to stop

- Mine the model (step 1) after every adopted round and every new default. It takes minutes.
- Stop training rounds once one gains less than twice the noise over the last.
- Before another round, change one lever and say why: labels from the new default, more deals or hands a label, new features, or bigger trees.
- First check what caps the model. If hand playouts among the rollout players lose to the model, the labels cap it.
- Dig into a decision when a person's game shows a costly one.
- Rerun the analysis tables only after the default changes. They report. They don't improve anything.
