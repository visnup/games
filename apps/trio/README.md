# Trio

Trio is a memory card game for 3 to 6 players by Kaya Miyano, from Happy Camper and Cocktail
Games. Laura Michaud illustrated it. You hunt for three cards of the same number, one reveal at a
time, from everyone's hands and the middle of the table.

This is a strategy guide written by a simulator. It plays millions of games by the rules and
measures what wins. Every piece of advice below comes with the numbers behind it. The short version:
Trio is a memory game. Memory is most of the skill, and a guide can't teach it. A few habits still
matter, and this guide measures them.

The advice is only as good as the simulation. The simulation follows the English rulebook. Where
the rulebook leaves a rule open, the appendix says how the simulator reads it. Nobody has checked
the simulator against real tables. Claude Opus 5.5 wrote the simulator and this guide in Claude
Code.

## The rules in a minute

The deck is 36 cards: three each of 1 to 12. Each player gets a hand, and the rest go face down in
the middle:

| players | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- |
| cards a hand | 9 | 7 | 6 | 5 |
| cards in the middle | 9 | 8 | 6 | 6 |

- Everyone sorts their hand from lowest to highest and keeps it hidden.
- On your turn, you reveal cards one at a time. Each reveal is either a player's lowest or highest
  card, yours included, or any card in the middle. You can ask the same player again for their
  next lowest or highest.
- If a card doesn't match the ones before it, your turn ends. Every card you revealed goes back
  where it came from.
- If you reveal three of a number, you take the trio and your turn ends.
- **Simple:** three trios win. **Spicy:** two linked trios win. Two numbers link when they add up
  to 7 or differ by 7, like 2 and 5, or 3 and 10. Each card shows its links in its corners. In
  both modes, the trio of 7s wins on its own.

## Reading the numbers

Almost every number here is a **win rate**: the share of games a player wins, out of thousands of
games from different deals.

- **A fair share** is what you'd win if everyone were equally good: 1 in 3 games (33.3%) at 3
  players, 25% at 4, 20% at 5 and 16.7% at 6. The charts draw it as a dashed line.
- **Points** are percentage points of win rate. A player who wins 30% of games at a 3-player table
  is 3.3 points under a fair share.
- **The noise.** Any number from a limited number of games is a little off by luck. At 40,000
  games it's within about half a point. At 100,000 games a seat's number is within about
  0.7 points. A difference smaller than that isn't a finding.
- **The bots** are Easy and Medium. **Medium** remembers every card it sees. It reveals the card
  likeliest to finish a trio this turn, and it follows the cheat sheet below. **Easy** is Medium
  with half its memory. Nothing found here beats Medium. The appendix covers what was tried.
- **What a rule is worth** is how much less than a fair share one player wins by breaking the rule
  at a table of Medium bots.

## How to play well

The cheat sheet:

1. **Remember everything.** Every card that turns up is information about where its two
   partners are. Forgetting one reveal in ten costs about 5 points at 3 players.
2. **Open your turn on a card nobody has seen,** unless what you know makes a trio likely. An
   unseen card might start a trio. It also tells you something for later turns.
3. **Once a turn is going, reveal the cards you know** before you guess at unknown ones.
4. **Go for the 7s.** The trio of 7s wins on its own. The bigger the table, the more games it
   ends.
5. **In Spicy, prefer trios whose links are still open.** A trio whose links someone else already
   holds can't win you the game.

One player breaking a rule at a table of Medium bots (40,000 games each):

![What each rule is worth: one player without it at a table of Medium bots](charts/rules.svg)

| rule broken, Simple | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| open on a card nobody has seen | 29.6% | 21.4% | 18.7% | 16.0% |
| reveal known cards once a turn is going | 32.1% | 24.5% | 20.0% | 16.9% |
| go for the 7s | 33.9% | 23.5% | 17.7% | 13.4% |
| all of them | 28.5% | 21.4% | 18.8% | 16.4% |

| rule broken, Spicy | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| open on a card nobody has seen | 32.5% | 23.8% | 19.0% | 16.2% |
| reveal known cards once a turn is going | 32.4% | 24.8% | 20.0% | 16.9% |
| go for the 7s | 27.6% | 18.4% | 13.5% | 10.7% |
| prefer trios with open links | 32.6% | 24.6% | 19.6% | 16.5% |
| all of them | 31.5% | 23.4% | 19.2% | 16.1% |

"All of them" is Medium before the simulator tuned it. It still remembers everything, and it still
counts a winning trio 10 times. The rows above don't add up to it: the rules overlap.

### Memory is most of the game

A player who remembers a share of what they see, each earlier reveal a coin flip, at a table of
Medium bots that remember everything (40,000 games each):

![Win rate by how much a player remembers](charts/memory.svg)

| remembers, Simple | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| 0% | 1.9% | 1.5% | 1.4% | 1.1% |
| 25% | 4.7% | 3.1% | 2.9% | 2.4% |
| 50% | 11.0% | 6.7% | 6.0% | 5.4% |
| 60% | 14.8% | 9.1% | 7.9% | 7.1% |
| 70% | 19.5% | 12.2% | 10.2% | 8.8% |
| 75% | 22.1% | 14.3% | 11.9% | 10.1% |
| 80% | 23.8% | 15.6% | 12.9% | 11.0% |
| 85% | 26.3% | 17.7% | 14.7% | 12.3% |
| 90% | 28.4% | 19.8% | 16.3% | 13.7% |
| 95% | 31.0% | 22.3% | 18.3% | 15.1% |
| 98% | 32.6% | 23.9% | 19.5% | 16.1% |
| 99% | 33.2% | 24.4% | 19.8% | 16.4% |

| remembers, Spicy | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| 0% | 4.8% | 2.5% | 1.6% | 0.9% |
| 25% | 9.1% | 4.9% | 3.4% | 2.3% |
| 50% | 16.3% | 9.7% | 7.0% | 5.1% |
| 60% | 19.5% | 12.0% | 9.3% | 6.7% |
| 70% | 23.4% | 15.0% | 11.3% | 8.6% |
| 75% | 25.1% | 16.9% | 12.9% | 10.0% |
| 80% | 26.2% | 17.9% | 13.9% | 10.9% |
| 85% | 27.5% | 19.7% | 15.3% | 12.0% |
| 90% | 29.6% | 21.3% | 16.9% | 13.5% |
| 95% | 31.2% | 23.2% | 18.5% | 15.1% |
| 98% | 32.4% | 24.4% | 19.5% | 16.1% |
| 99% | 32.7% | 24.8% | 19.8% | 16.5% |

- Every reveal you forget costs you. From 70% up, each point of memory is worth about half a point
  of win rate at 3 players.
- A player with no memory at all almost never wins. That player still plays the odds on the cards
  face up this turn.
- Spicy forgives a weak memory a little more at 3 and 4 players.
- The rules in the cheat sheet are worth 1 to 5 points. Remembering 95% instead of 100% costs
  about 2.

### How to open a turn

Your first reveal sets the number you're hunting. Among Medium bots, each turn's first reveal, its
share of turns, and how often that turn takes a trio (40,000 games each):

| first reveal, Simple | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| another's card you haven't seen | 53.2%, 24% trios | 59.6%, 24% trios | 66.6%, 27% trios | 67.0%, 27% trios |
| a middle card you haven't seen | 31.1%, 40% trios | 26.4%, 46% trios | 19.3%, 53% trios | 19.5%, 52% trios |
| another's card you've seen | 6.7%, 78% trios | 6.9%, 91% trios | 7.9%, 93% trios | 8.1%, 93% trios |
| your own card | 6.5%, 93% trios | 5.3%, 97% trios | 5.2%, 97% trios | 4.5%, 97% trios |
| a middle card you've seen | 2.5%, 93% trios | 1.8%, 95% trios | 1.0%, 96% trios | 0.9%, 97% trios |

| first reveal, Spicy | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| another's card you haven't seen | 48.4%, 25% trios | 57.0%, 24% trios | 64.5%, 27% trios | 65.9%, 26% trios |
| a middle card you haven't seen | 31.7%, 42% trios | 26.7%, 46% trios | 19.4%, 50% trios | 19.0%, 49% trios |
| another's card you've seen | 9.6%, 58% trios | 8.8%, 71% trios | 9.6%, 74% trios | 9.4%, 77% trios |
| your own card | 7.4%, 79% trios | 5.5%, 87% trios | 5.4%, 89% trios | 4.6%, 90% trios |
| a middle card you've seen | 2.8%, 84% trios | 2.0%, 85% trios | 1.2%, 86% trios | 1.0%, 88% trios |

- Most turns open on a card nobody has seen. Most of those turns fail. A failed turn still shows
  you at least two cards.
- Turns that open on a known card take a trio 58% to 97% of the time.
- Medium's turns that open on an unseen middle card take a trio more often than those that open
  on an unseen card from a hand. Medium picks between them by the odds, so this isn't advice to
  prefer the middle.
- Opening on a card nobody has seen is worth 3.7 points at 3 players in Simple. The bonus that
  makes Medium do it is small: 0.4 of a trio. A bonus of 2 lost 7 points.

### Go for the 7s

How the winner won, among Medium bots (40,000 games each):

![How games are won: the share won by the trio of 7s](charts/sevens.svg)

| win, Simple | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| three trios | 85.2% | 70.2% | 52.4% | 32.0% |
| the 7s | 14.8% | 29.8% | 47.6% | 68.0% |

| win, Spicy | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| the 7s | 25.3% | 32.5% | 38.8% | 48.3% |
| 3 and 10 | 11.4% | 9.7% | 8.0% | 6.2% |
| 4 and 11 | 11.0% | 9.6% | 8.3% | 6.5% |
| 2 and 9 | 10.7% | 9.3% | 7.7% | 6.0% |
| 2 and 5 | 10.0% | 8.8% | 8.5% | 7.0% |
| 3 and 4 | 8.7% | 7.2% | 6.4% | 5.5% |
| 1 and 8 | 8.7% | 8.1% | 7.1% | 6.3% |
| 5 and 12 | 7.5% | 7.5% | 7.2% | 5.9% |
| 1 and 6 | 6.7% | 7.2% | 8.0% | 8.3% |

- At 6 players, the 7s end two Simple games in three.
- Medium counts a trio of 7s, or any trio that wins the game, 4 times an ordinary trio in Simple
  and 10 times in Spicy. Counting it the same as any trio costs 3.3 points at 6 players in Simple
  and 6 in Spicy.
- At 3 players in Simple, chasing the 7s hard costs a little. A weight of 4 beat 10 by a point
  there. At 4 to 6 players the two tied.

### Spicy: which links to chase

No link stands out. Each of the eight link pairs wins 5% to 11% of games. The 7s win the rest.
What matters is whether a trio's links are still open. A trio of 2s can win with the 5s or the 9s.
Once other players hold both, your 2s can't win you the game.

Medium adds half an ordinary trio's worth for each open link. That's worth 0.7 points at 3
players. A weight of a whole trio a link did no better.

### Who goes first

Each seat's wins among Medium bots, first player first (100,000 games each, about ±0.7 points a
seat):

![Win rate by seat](charts/seats.svg)

| seat, Simple | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| 1st | 37.0% | 26.6% | 20.4% | 17.9% |
| 2nd | 33.4% | 26.1% | 21.8% | 18.1% |
| 3rd | 30.1% | 24.1% | 20.5% | 18.2% |
| 4th | | 22.7% | 19.2% | 16.1% |
| 5th | | | 18.0% | 15.4% |
| 6th | | | | 15.4% |

| seat, Spicy | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| 1st | 35.4% | 25.4% | 20.0% | 17.1% |
| 2nd | 33.1% | 26.4% | 21.1% | 17.3% |
| 3rd | 31.8% | 24.4% | 20.7% | 17.0% |
| 4th | | 23.5% | 18.8% | 16.4% |
| 5th | | | 19.2% | 15.2% |
| 6th | | | | 16.0% |

- At 3 players in Simple, going first is worth 3.7 points. Going last costs 3.2. Take turns
  going first.
- From 4 players on, every seat is within about 2 points of a fair share. The last seats lose a
  little.
- A game lasts 13 to 16 turns.

## How the bots compare

Easy against a table of Medium (40,000 games each):

| player | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| Easy, Simple | 11.0% | 6.7% | 6.0% | 5.4% |
| Easy, Spicy | 16.3% | 9.7% | 7.0% | 5.1% |

Easy is Medium with half its memory. That alone takes it to a third of a fair share.

## Appendix: under the hood

### The engine and how it reads the rules

`src/game.ts` deals and plays a game by the rulebook. Where the rulebook leaves something open:

- A player can't stop revealing. The turn ends only on a mismatch or a trio.
- The first seat goes first. The rulebook picks whoever ate avocado last.
- With one card left in a hand, its lowest and highest card are the same reveal.
- Equal cards in a hand are interchangeable.

The team variant isn't in the simulator.

### The players

- **Medium** (`medium()` in `src/players.ts`) knows its own hand, the cards face up and every
  earlier reveal. A hand's known cards are always a run at each end. So its unknown cards lie
  between the known values around them. For each option, Medium works out the chance that the
  reveal shows each number. It then works out the chance of finishing that number's trio this
  turn, by the surest reveals first. It picks the option with the best chance, times what the
  trio is worth. A winning trio counts 4 times in Simple and 10 in Spicy. In Spicy, each open link
  adds half a trio.
- On a turn's first reveal, a card Medium hasn't seen scores 0.4 more. On later reveals, an unseen
  card scores a hair less than a known one. That's the second and third rules of the cheat sheet.
- **Easy** is Medium that recalls each earlier reveal on a coin flip. A card revealed again gets a
  new flip.

### Where each rule came from

The simulator tried each rule as an option of Medium: one player with it at a table of Medium
without it, 40,000 games each.

- **Opening on an unseen card** came from a tie-break toward unseen cards. The bare tie-break lost
  a point. A bonus of 0.1 on every reveal gained up to 1.4 points. A bonus of 0.1 on the first
  reveal only gained 0.6 to 1.7. The bonus peaked at 0.2 to 0.4, with 3.3 points at 3 players. At
  0.8 it lost under a point. At 2 it lost 7.
- **Known cards after the first reveal** gained half a point at most alone. With the opening bonus
  it gained another point at 3 players.
- **Open links** gained up to a point at 0.25 to 0.5 in Spicy. At 1 it gained less.
- **The weight on a winning trio** started at 10. In Simple, 2 and 4 beat 10 by a point at 3
  players. At 4 to 6 players, 4 tied with 10. In Spicy, 10 beat or tied 2, 4, 20 and 40.
- **Two rules lost.** A penalty for revealing your own cards changed nothing. A penalty for
  revealing a number an opponent needs to win tied when small and lost up to 4 points when large.

### Searching for something better

`playouts(n)` in `src/strategies.ts` tries each option on up to `n` deals of the cards the player
can't see. It plays each deal out with Medium in every seat and takes the option that wins most.
Before the tuning, 512 deals beat the old Medium by 5 points at 3 players. Against the tuned
Medium they win a fair share (2,000 games each, about ±2 points):

| player, against tuned Medium | 3 players | 4 players | 5 players | 6 players |
| --- | --- | --- | --- | --- |
| playouts on 128 deals | 31.0% | 22.9% | 18.9% | 16.6% |
| playouts on 512 deals | 33.0% | 22.9% | 20.6% | 15.0% |
| playouts that keep Medium's pick unless another is clearly better | 35.6% | 23.4% | 20.9% | 17.9% |

Those numbers are from before the Simple weight on a winning trio went from 10 to 4. The last row
takes about half a second a game at 3 players on one core. Medium takes 0.15 ms. When that much
search finds a point at most, tuned rules are close to the best play. So Medium is the strong
player here, and the online game has no Hard bot.

### Rerunning it

Node 26 runs everything directly.

- `node scripts/strategies.ts --n 40000 --mode simple --only "no explore"` measures one player
  against a table of Medium. `STRATEGIES` in `src/strategies.ts` lists the players.
- `node scripts/sim.ts --n 100000 --mode simple,spicy` gives each seat's win rate.
- `node scripts/turns.ts --n 40000 --mode simple` gives how turns open and how games are won.
- `node scripts/charts.ts` redraws the charts from this README's tables.
