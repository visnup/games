# Arcs: the base game

Arcs is a game of fleets, cities and a shifting Court for 2 to 5 players. Cole Wehrle designed it. Leder Games published it. Buried Giant Studios owns it now. Each round, you play action cards in a trick-like way. The cards' actions move ships, build, battle, tax and win over the Court. Power comes from ambitions: goals that players declare during the chapter and score at its end.

This is a strategy guide to the base game, written by a simulator. The campaign has [its own guide](GUIDE-CAMPAIGN.md). The simulator plays millions of games of the base game by the rules and measures what wins. Every piece of advice below comes with the numbers behind it. The cheat sheet comes from measuring rules one at a time for a bot. "What good play looks like" comes from the strongest bots' games.

The advice is only as good as the simulation. The simulation follows Buried Giant's rules library. Where the rules leave something open, the appendix says how the simulator reads it. Nobody has checked the simulator against real tables.

**This guide has blind spots.** Everything in it comes from bots playing bots. A card or tactic the bots play badly looks worse than it is. Sprinter Drives loses 9 to 16 points for a bot that takes its extra move every time, and about 2 for one that turns it down. A card or tactic the bots play badly against looks better than it is. The bots don't bluff, read a table, or gang up on a leader the way people do. Treat a number here as what works against bots like these.

Known gaps, each of which could change the advice once it's closed:

- **The league.** Medium's rules beat a league of earlier Medium bots. Rules can cycle, so "move everything, guard nothing" may lose to a table that raids unguarded systems. Nobody has measured that.
- **Five players.** The bots play 5-player games, but every number in this guide comes from 2 to 4. Medium's rules were tuned at 2 to 4. Hard's card model learned from 1,500 games of 5. Its action model never saw a fifth player or a Mandate.

Claude Opus 5.5 wrote the simulator and this guide in Claude Code.

## The rules in a minute

- The map is six clusters of three planets each, joined by gates. You start with a few ships, cities and starports on it. Each planet has a resource: Material, Fuel, Weapons, Relics or Psionics.
- Each chapter, everyone gets 6 action cards. The chapter lasts until everyone is out of cards. The cards come in four suits, numbered 1 to 6 (7 too at 4 and 5 players). Each card has 1 to 4 pips, and a pip is an action.
  - **Administration**: tax, repair, influence.
  - **Aggression**: battle, move, secure.
  - **Construction**: build, repair.
  - **Mobilization**: move, influence.
- A round starts with the player holding the initiative. That player leads a card and takes its actions. Everyone else then plays one card:
  - **Surpass**: a higher card of the same suit. You take all its actions.
  - **Copy**: any card face down. You take one action of the led suit.
  - **Pivot**: a card of another suit. You take one action of your card's suit.
- The highest card of the led suit takes the initiative for the next round. You can also give up a second card face down to seize the initiative.
- When you lead, the card's number can let you declare an ambition. There are five ambitions:
  - **Tycoon**: the most Material and Fuel.
  - **Tyrant**: the most Captives, Rival agents you captured.
  - **Warlord**: the most Trophies, Rival pieces you destroyed.
  - **Keeper**: the most Relics.
  - **Empath**: the most Psionics.
- At the chapter's end, each declared ambition gives Power to its first and second place.
- Taxing a city takes its planet's resource. Each city you build opens room on your board for more resources.
- The Court is a row of cards. Players influence them with agents. You secure a card when you have the most agents on it, and then it's yours. Guild cards are lasting effects. Vox cards act once.
- At 5 players, from the Beyond the Reach print-and-play, everyone gets 5 action cards and their own Mandate each chapter.
  - A Mandate leads with 1 action of any kind, and it may declare any ambition. Any card Surpasses it.
  - A Mandate that pivots takes the led card's suit and all its actions. It may also copy, for 1 action. It returns to its owner at the chapter's end.
  - Each ambition pays a third place too.
- The game ends when someone has 27 Power at 4 or 5 players, 30 at 3 or 33 at 2, or after chapter 5. The most Power wins.

## Beginner advice: what am I even doing?

New players get stuck at the same moment. It's your turn. You hold six cards. Every one of them does something. Nothing tells you what to want. This section is a way to think about that turn. The rest of the guide backs each piece of it with numbers.

### What you're after

You win with Power. Nearly all Power comes from ambitions at the end of a chapter. An ambition scores only if someone declared it. Each chapter has room for three. So every turn asks the same question: which declared ambition can I place first or second in, and what moves me toward it? A turn that hurts the Rival who leads an ambition is just as good.

Each ambition counts something on your board:

- **Tycoon** counts your Material and Fuel. **Keeper** counts your Relics. **Empath** counts your Psionics. You get resources by taxing your cities. A city pays its own planet's resource.
- **Warlord** counts your Trophies: Rival ships and buildings you destroyed in battle.
- **Tyrant** counts your Captives: Rival agents you captured. You capture one each time you tax a Rival's city. Securing a Court card captures every Rival agent on it.

### The engine

Everything you do feeds one loop:

1. **Ships take planets.** You control a system when you have more fresh ships there than each Rival. A fresh ship is an undamaged one.
2. **Cities go where your pieces are.** Each city you build opens a slot on your board for one more resource.
3. **Cities pay resources.** Resources score ambitions. You can also spend a resource for an extra action.
4. **Battles break the Rivals' loops.** A battle destroys Rival pieces for Trophies. A raid also steals their resources and Guild cards.

The Court sits beside the loop. A Guild card is a lasting edge. Guild cards also count toward ambitions. The bots secure about three a game. So the Court is worth a few of your actions. The map is worth the rest.

### Pick a card

You don't choose your actions one by one. Your card chooses them. So the card is the first decision.

**When you lead,** pick the suit whose actions you need now. More pips mean more actions. If the card's number lets you declare an ambition you alone lead, declare it. Early in a chapter, with 5 or more cards in hand, declare one you're tied for too. Declaring turns your card's number to 0. Any card of its suit then surpasses it. You'll probably lose the initiative. Pay that price: every way of declaring later lost.

**When you follow,** look for a surpass first. A surpass takes every pip on your card. A copy or a pivot takes one. Surpassing is worth more than any other rule in this guide. Surpass with the card that has the most pips. Without a surpass, give up a card for one action:

- Pivot with an Aggression card. The pivot gives you a battle, a move or a secure. On an Administration lead, copy instead.
- Otherwise copy with your lowest card. A copy takes one action of the led suit, whatever card you give up.

Don't give up a second card to seize the initiative. A card is up to four actions. Every rule for when to seize lost.

### Spend the actions

Before you spend a pip, spend resources. Material builds or repairs. Fuel moves. A Weapon lets your pips battle this turn. A Relic secures. A Psionic takes an action of the lead card. Spend the resources no declared ambition counts. Keep the ones that score.

Then each suit's pips:

- **Aggression: battle, move, secure.** Battle a Rival who has fewer fresh ships than you in a system. If that Rival leads an ambition, raid them. Otherwise roll skirmish dice against their ships. Secure a Court card you lead, starting with the Guild cards your declared ambitions count.
- **Construction: build, repair.** Build a city on the planet whose resource you want most. With no room for a city, build a ship at a starport near Rivals. Repair a damaged city before a damaged ship.
- **Administration: tax, repair, influence.** Tax a city for a resource you want and have room for. A Rival city you control pays too. It also gives you a Captive. Influence a Court card where one agent gives you the lead or a tie. Leave the cards you already lead alone.
- **Mobilization: move, influence.** Move every fresh ship you can, together, to a planet with a Rival city or room to build. Leave no ship behind to guard. Moving everything beat leaving guards.

### A turn, start to finish

Say a Rival leads Mobilization. Tycoon is declared. You're one resource behind its leader. You hold a higher Mobilization card. So you surpass and take all its pips. Your first pip moves every fresh ship from your starport onto a Fuel planet with an empty slot. Your second pip influences a Court card where one agent ties the most Rival agents. On a later turn, a Construction card builds a city on that planet. Then an Administration card taxes it for the Fuel that draws you level.

None of those actions scored on its own. Each one moved you toward a declared ambition. Play every card that way.

## Reading the numbers

Almost every number here is a **win rate**: the share of games a player wins, out of thousands of games from different deals.

- **A fair share** is what you'd win if everyone were equally good: 1 in however many are at the table. That's 50% at 2 players, 33.3% at 3 and 25% at 4.
- **Points** are percentage points of win rate. A rule worth 4 points takes a player from 25% to 29% of games at 4 players.
- **The noise.** Any number from a limited number of games is a little off by luck. At 80,000 games it's within about a third of a point. At 40,000 it's within half a point, and at 20,000 about 0.7. A difference smaller than that isn't a finding.
- **The bots** are the ones you can play online. **Medium** plays the rules in the cheat sheet below and the rest of `src/players.ts`. **Hard** is Medium with two learned models making its decisions. One plays the cards. The other picks the actions. Online, Hard also searches: at each action, it plays its 8 best options out to the end of the chapter on many deals of the hidden cards. It drops any option that falls clearly behind. That search makes it the strongest player here. Most tables below seat Hard without the search, which is hundreds of times faster.
- **The league** is a Medium bot from every version of its rules, one in each other seat in turn. Most numbers here are one player against the league.
- **What a rule is worth** is how much less a Medium bot wins without that rule, at a table of Medium bots.

## How to play well

The cheat sheet, in order of what each rule is worth:

1. **Surpass whenever you can, with the card with the most pips.** A surpass takes all the card's actions. A copy or a pivot takes one.
2. **Move every fresh ship to take a planet.** Go where a Rival has a city or where there's room to build. Leave no ships behind to guard.
3. **Declare an ambition you alone lead.** Early in a chapter, with 5 or more cards in hand, declare one you're tied for too.
4. **Battle Rivals who have fewer ships than you.** Raid the one who leads an ambition. Roll skirmish dice against ships.
5. **Don't seize the initiative.**
6. **Tax for a resource you want and have room for.**
7. **Build cities on planets with the resource you want most.**
8. **Secure the Guild cards your declared ambitions count.**
9. **Spend resources for actions.** Keep those your declared ambitions count.
10. **Influence only a card you don't already lead.**
11. **When a card lets you steal, take the resource you want most from the leader.**
12. **Pivot with an Aggression card rather than copy.** Not on an Administration lead.

One Medium bot without a rule, at a table of Medium bots (80,000 games each, ±0.5 points):

| without this rule                                    | 4 players | 3 players | 2 players |
| ---------------------------------------------------- | --------: | --------: | --------: |
| surpass with the card with the most pips             |     -22.9 |     -30.5 |     -43.8 |
| move every fresh ship to take a planet               |     -19.8 |     -27.1 |     -40.6 |
| declare an ambition you alone lead, or tie for early |     -13.7 |     -18.2 |     -28.6 |
| battle a Rival with fewer ships                      |     -14.5 |     -19.2 |     -21.4 |
| never seize the initiative                           |     -11.9 |     -16.4 |     -21.1 |
| tax for a resource you want                          |     -13.3 |     -14.4 |     -19.5 |
| build cities where the resource is wanted            |      -7.3 |      -8.1 |     -15.3 |
| secure the Guild cards your ambitions count          |      -7.4 |     -10.6 |     -11.7 |
| spend resources for good actions                     |      -6.0 |      -7.9 |     -12.0 |
| influence only a card you don't lead                 |      -5.8 |      -8.4 |      -4.8 |
| steal the resource you want most, from the leader    |      -5.1 |      -5.6 |      -7.4 |
| pivot with an Aggression card rather than copy       |      -2.0 |      -3.0 |      -2.7 |

A bot without a rule makes that decision at random, unless a later rule covers it. So these are what each rule is worth over a random choice. The appendix lists every rule.

### What good play looks like

How Hard bots play, next to Medium bots (500 games a player count, `scripts/looks.ts`):

|                                        | Hard, 4p | Medium, 4p | Hard, 3p | Medium, 3p | Hard, 2p | Medium, 2p |
| -------------------------------------- | -------: | ---------: | -------: | ---------: | -------: | ---------: |
| chapters a game                        |     4.20 |       3.89 |     4.08 |       3.87 |     3.94 |       3.65 |
| the winner's Power                     |     33.1 |       34.1 |     37.5 |       37.5 |     41.0 |       42.6 |
| the winner's lead over second          |     11.5 |       12.5 |     14.3 |       13.3 |     18.1 |       19.8 |
| card plays that surpass                |    30.0% |      37.4% |    23.9% |      29.7% |    16.4% |      21.0% |
| card plays that copy                   |    24.8% |      14.7% |    23.3% |      16.0% |    17.6% |      12.6% |
| card plays that pivot                  |    18.1% |      21.1% |    17.1% |      19.1% |    14.1% |      14.7% |
| seizes a game                          |     1.72 |          0 |     1.33 |          0 |     0.92 |          0 |
| ambitions declared in chapters 1 and 2 |     3.77 |       4.86 |     3.41 |       4.41 |     3.15 |       3.60 |
| actions that influence                 |    16.2% |      27.6% |    17.0% |      29.0% |    10.3% |      25.2% |
| actions that battle                    |    17.7% |      11.6% |    15.7% |       8.9% |    15.8% |       8.2% |
| actions that repair a ship             |     6.5% |       4.0% |     6.7% |       3.7% |     7.6% |       4.3% |
| battles a game                         |     34.5 |       22.4 |     24.4 |       13.8 |     17.5 |        8.9 |
| skirmish dice a battle                 |     1.95 |       1.63 |     2.00 |       1.83 |     1.81 |       1.40 |
| raid dice a battle                     |     1.49 |       1.84 |     1.70 |       2.07 |     1.64 |       2.11 |

Hard fights more and influences less. It battles half again to nearly twice as often as Medium, and it rolls more skirmish dice against ships than raid dice against buildings. It spends about two fifths fewer actions on the Court than Medium at 3 and 4 players. At 2 players it spends three fifths fewer. It also copies more and surpasses less, and it seizes the initiative once or twice a game. Its games run longer. At 2 and 4 players its winners win by less. Blanket rules that copy these for Medium mostly lost: the appendix has what was tried.

### Surpass, and take the whole card

Surpassing is the biggest rule there is: 24 to 48 points. A surpassing card gives all its pips. A copy or a pivot gives one action, whatever the card. So a 6 that surpasses a 5 is worth up to four actions, and the same 6 as a pivot is worth one. Waiting to surpass until the last seat lost 17 to 25 points (appendix). Take the actions while you can.

### Move everything, guard nothing

Moving is the second-biggest rule: 21 to 42 points. Medium moves every fresh ship together toward a planet with a Rival city or room to build. Guides warn that a fleet on the move leaves your cities open. Leaving no guard at all gained 1.7 to 4.3 points. Guarding with two ships lost 1.3 to 3.7. Parking a ship in each gate lost 9 to 13. Battling only with stacks of 4 or 6 ships lost 5 to 14.

### Declare early, and declare what you lead

Declaring an ambition you alone lead is worth 14 to 28 points. Early ambitions take the bigger Power markers. Medium also declares a tie when it holds 5 or 6 cards. Every way of declaring later lost: waiting past chapter 1 cost 1.7 to 3.0 points, and waiting for 3 cards in hand cost 5 to 7. Declaring where you'd come second lost 1 to 2.6. Hard declares about a quarter fewer ambitions in chapters 1 and 2 than Medium, though. So some early declarations are mistakes, and no rule here has found which.

### Never seize

Medium never seizes the initiative. Seizing costs a card, and a card is up to four actions. Every rule for when to seize lost, by up to 18 points. Playouts do seize, at 6% to 8% of Medium's holds at 3 and 4 players. When to seize depends on more than a simple rule can see.

### Influence where it changes the lead

Medium influences only Court cards it doesn't already lead, where one agent outnumbers or ties the most Rival agents. That cap is worth 8 to 14 points over piling agents onto cards you already lead. Influencing late lost 3 to 5 points. Influencing only cards with at most one agent on them lost 6 to 9.

### The Court is part of the story

Securing a Court card takes two actions, each a card's pip or a resource. So the bots secure only a few cards a game. In 1,000 games of 4 among Hard bots, each player secures 2.91 cards a game, and the winner 3.23. Medium secures 3.32. Hard pays for its secures with Aggression pips (1.82 a game), Relics (1.00) and Psionics (0.10).

A known tactic is to influence with a Psionic and secure with a Relic on a turn when Administration was led. Medium and Hard almost never do it: Hard takes 4% of its chances, Medium none. A rule that always takes the combo tied, within 0.2 points at every player count, for Medium against the league (40,000 games) and for Hard against Hard (20,000 games).

Which card to secure matters little too. A rule that secures the card with the most worth, plus the Rival agents it captures, tied: -0.4, -0.4 and +0.6 points for Medium against the league (40,000 games), and -0.1, +0.5 and +0.4 for Hard against Hard (20,000 games). So the bots' three or so secures a game, the cards your ambitions count first, is a fair guide.

### Guild cards

"If a card says 'Union' on it, you need it," says Francis Snyder's [A Low Key Guide to Winning Base Arcs](https://boardgamegeek.com/thread/3223590/article/43588991#43588991) on BoardGameGeek. Placing Unions gained 1.6 to 4.3 points. Playouts found three more uses of Guild cards: muster ships with Guild cards that offer it, gain all you can with Mining and Shipping Interest, and steal with Silver-Tongues. Together with taking Guild cards over stealing resources, those gained 5.1, 7.3 and 3.4 points.

Trade a resource for a Relic with Relic Fence, unless that resource counts for a declared ambition. That gained 1.2, 1.0 and 0.7 points (40,000 games). Elder Broker's Prelude gained nothing. Hard holds on to the Cartels and Gatekeepers most of the time: it plays Material Cartel's Prelude in 10% of the games it holds it, and Fuel Cartel's in 26%.

### Leaders & Lore: draft by worth

Take Anarchist or Overseer if you can, and Living Structures or Railgun Arrays among the lore. Avoid Feastbringer, and Rebel at 2 players. The table is each card's win rate less the average seat's, in points. It comes from 100,000 games at each player count on 2026-12-24, with Hard in every seat drafting at random from the base game's and the pack's cards (±0.4 to ±1.5 points). With 2 lore cards each, the values are about the same:

| leader        | 5 players | 4 players | 3 players | 2 players |
| ------------- | --------: | --------: | --------: | --------: |
| Anarchist     |      +9.4 |     +10.8 |     +12.1 |      +8.3 |
| Overseer      |      +8.7 |      +7.1 |      +7.6 |      +8.2 |
| Upstart       |      +2.8 |      +4.5 |      +3.9 |      +3.2 |
| Elder         |      +2.8 |      +4.2 |      +4.8 |      +3.7 |
| Mystic        |      +3.8 |      +2.7 |      +2.0 |      +1.8 |
| Agitator      |      +2.7 |      +2.0 |      +3.7 |      +7.0 |
| Corsair       |      -1.9 |      +0.1 |      +2.7 |      +1.3 |
| Shaper        |      +0.8 |      +0.1 |      -0.1 |      +5.5 |
| Noble         |      -4.3 |      -0.4 |      -1.2 |      +0.8 |
| Quartermaster |      -1.4 |      -0.6 |      +2.3 |      +2.3 |
| Fuel-Drinker  |      -1.6 |      -1.7 |      -0.9 |      +0.6 |
| Demagogue     |      -2.1 |      -2.8 |      -3.6 |      -5.1 |
| Archivist     |      -0.9 |      -3.8 |      -7.7 |      -2.5 |
| Warrior       |      -4.3 |      -5.0 |      -3.4 |      -1.2 |
| Rebel         |      -7.0 |      -5.9 |      -5.9 |     -14.7 |
| Feastbringer  |      -7.4 |     -11.3 |     -16.2 |     -19.1 |

| lore                | 5 players | 4 players | 3 players | 2 players |
| ------------------- | --------: | --------: | --------: | --------: |
| Living Structures   |      +4.6 |      +4.1 |      +4.0 |      +3.4 |
| Railgun Arrays      |      +3.0 |      +4.1 |      +4.2 |      +6.9 |
| Keeper's Trust      |      +2.6 |      +2.6 |      +3.4 |      +5.0 |
| Tool-Priests        |      +2.2 |      +2.5 |      +2.1 |      +1.0 |
| Ancient Holdings    |      +1.5 |      +2.0 |      +1.3 |      +3.1 |
| Warlord's Cruelty   |      +1.9 |      +1.6 |      +2.2 |      +3.4 |
| Repair Drones       |      +1.6 |      +1.5 |      +1.5 |      +2.8 |
| Hidden Harbors      |      -0.1 |      +0.7 |      +0.7 |      +1.5 |
| Tyrant's Ego        |      +0.8 |      +0.7 |      +0.7 |      +1.8 |
| Empath's Vision     |      +1.3 |      +0.5 |      +1.4 |      +3.5 |
| Tycoon's Charm      |      +0.8 |      +0.3 |      +1.1 |      +1.7 |
| Keeper's Solidarity |      +0.4 |      +0.2 |      -0.7 |      -0.9 |
| Empath's Bond       |      +0.8 |       0.0 |      -1.4 |      -0.8 |
| Cloud Cities        |      -0.9 |      -0.6 |      -1.9 |      -2.6 |
| Predictive Sensors  |      -0.6 |      -0.7 |      -0.8 |      -0.3 |
| Tyrant's Authority  |      -0.8 |      -0.8 |      -2.3 |      -1.5 |
| Gate Stations       |      -0.5 |      -1.0 |      -0.9 |      -2.1 |
| Gate Ports          |      -1.0 |      -1.1 |      -1.5 |      +0.3 |
| Mirror Plating      |      -1.2 |      -1.2 |      -1.6 |      -1.4 |
| Signal Breaker      |      -0.7 |      -1.3 |      -2.2 |      -1.5 |
| Survival Overrides  |      -0.5 |      -1.3 |      -1.0 |      -0.3 |
| Force Beams         |      -1.4 |      -1.4 |      -2.5 |      -1.9 |
| Seeker Torpedoes    |      -0.9 |      -1.6 |      -2.3 |      -1.4 |
| Galactic Rifles     |      -1.1 |      -1.7 |      -1.7 |      -1.1 |
| Sprinter Drives     |      -1.4 |      -1.7 |      -2.1 |      -2.9 |
| Warlord's Terror    |      -1.5 |      -1.7 |      -2.8 |      -2.3 |
| Tycoon's Ambition   |      -1.5 |      -1.9 |      -2.2 |      -1.4 |
| Raider Exosuits     |      -0.9 |      -2.3 |      -1.9 |      +0.1 |

Drafting the card worth the most gained 10.2, 8.6 and 9.8 points for Medium against the league, and 11.0, 7.6 and 6.5 for Hard (40,000 games each). Both drafted by the base game's cards' table, which Hard measured before the pack was in. They draft by the table above now. At 5 players, Medium drafting by it gained 7.1 points over drafting at random with 1 lore card each, and 8.3 with 2 (100,000 games each). Medium drafting by its own worths instead gained only +0.2, +1.6 and +0.5 points, and Hard drafting by Medium's lost 2.7 at 4 players (20,000 to 40,000 games). Feastbringer must give away a Guild card to declare, and Rebel moves at most 2 ships at a time.

Each card needs its own play, and the table assumes the bots' play below. Each number is what the play gained for Medium over its old play (100,000 to 200,000 games each, Medium in every seat).

- **Sprinter Drives:** turn down the extra move unless you meant to go further. Taking it after every move carried ships past where they meant to stop, and cost 7 to 14 points.
- **Living Structures:** nurture for resources you want. Prune a starport into a city on the planet whose resource you want most, and don't prune otherwise. Those plays took it from -1.6 points to +6.7 at 4 players.
- **Galactic Rifles:** no rule for firing helped. Never firing cost 1.2 points, and firing from the most fresh ships cost 2.7.
- **Rebel:** it rolls 2 extra dice in every battle, so battle with any fresh ships, whatever the odds look like. That gained 3.6, 4.7 and 9.3 points at 4, 3 and 2 players. Hard's own battle choices do better still. Don't move spare ships out to empty gates, since it moves only 2 at a time and splits its fleet. Staying gained 3.5, 1.6 and 2.9 points.
- **Feastbringer:** it must give away a Guild card to declare, but declare anyway. Never declaring cost 6.9 points at 4 players.
- **Warrior:** it scores Empath at second place's Power even when first, so don't declare Empath. That gained 0.6 to 2.9 points for Medium and 0.8 to 1.0 for Hard.
- **Elder:** its Just does the same to Tyrant, so don't declare Tyrant. That gained 0.2 to 2.0 points for Medium and 0.5 to 1.9 for Hard. Influencing any card with Beloved, as Bold does, tied.
- **Demagogue:** Bold should influence every card it can. That gained 1.3 to 4.4 points. Influencing nowhere lost 2.5 to 4.7.
- **Fuel-Drinker:** it discards its Fuel when Tycoon scores, but declare Tycoon anyway. Never declaring it lost 1.9 to 3.1 points.
- **Mystic and Fuel-Drinker** gain a resource when they pivot to tax. Pivoting with Administration cards for it didn't pay: Mystic tied, and Fuel-Drinker lost 0.9 to 1.2 points.

Medium builds Cloud Cities, gate cities and gate starports when its other rules pass, and that's about right. Never building each one lost up to 2.0 points for its lore card. Building gate cities or gate starports before anything else lost 0.3 to 1.1 (200,000 games each, Medium in every seat).

### What Hard knows that the rules don't

Hard's card model beats Medium's card play by 11.5 to 12 points. That's more than every rule Medium gained from playouts put together. Its action model adds 11.8 to 15.8 more. Searching its best options online adds more again: at a table of Hard bots without the search, it wins 66.4%, 75.7% and 85.6% at 4, 3 and 2 players. That's 2.7 times its fair share at 4.

Rules drawn from Hard's choices mostly lost for Medium. Hard battles more, copies more, seizes now and then and influences less, but only in some situations. Each blanket rule made the swap in all of them. Two rules came through. Leading the highest card at 2 and 3 players and pivoting by the lead's suit gained 1.7 to 2.9 points. Copying Mobilization cards first, and copying on an Administration lead, gained 0.6 to 1.2.

## How the bots compare

The bots online at arcs.place are meant to be good company: challenging, interesting and fun to play against. Hard also plays the campaigns behind the [campaign guide](GUIDE-CAMPAIGN.md).

One player against the league (80,000 games each, ±0.3 points). The online Hard searches its options as it plays. That makes it slow, and I measured it on only 1,000 games (±1.0 points at most):

| player                    | 4 players (fair 25%) | 3 players (fair 33.3%) | 2 players (fair 50%) |
| ------------------------- | -------------------: | ---------------------: | -------------------: |
| Hard, online, with search |                97.3% |                  99.1% |                99.9% |
| Hard, without search      |                66.8% |                  80.0% |                91.7% |
| Medium                    |                44.4% |                  57.3% |                71.3% |
| Medium's first version    |                 9.6% |                  12.6% |                25.8% |

Medium wins 99.9% of 4-player games against random players, and all of them at 2 and 3 players (10,000 games each). At a table of Hard bots with card play only, Hard with action round 1 wins 35.1%, 48.8% and 68.5% at 4, 3 and 2 players. At a table of those, Hard with action round 2 wins 33.7%, 44.2% and 64.3%. At a table of those, today's Hard wins 27.1%, 35.4% and 53.5% (20,000 games).

## Appendix: under the hood

### How the simulator reads the rules

`src/game.ts` plays the base game by Buried Giant's rules library, with all 31 base Court cards. `src/game.test.ts`, `src/rules/` and `src/cards/` check the rules and each card. Where the rules or the components leave something open, `RULINGS.md` lists the simulator's readings. A game among Medium bots takes about 1.3 ms on one core at 4 players.

### Medium's rules, and where they came from

#### Versions

Each version is the default after a round of changes, played in one seat against the league: a default from every version, in turn, in the other seats. A fair share is 25%, 33.3% and 50% at 4, 3 and 2 players, and the noise is about ±0.3 points (80,000 games each, `scripts/sim.ts --field league`). These numbers predate Medium's rule for ransacking, worth 0.2 to 0.4 points here.

| version | change                                                                                    | 4 players | 3 players | 2 players |
| ------- | ----------------------------------------------------------------------------------------- | --------: | --------: | --------: |
| v1      | the first default                                                                         |     10.2% |     14.4% |     28.4% |
| v2      | copy with the lowest card, pivot with a 1 or 2, and never use Guild cards' Preludes       |     13.6% |     20.6% |     33.4% |
| v3      | seize to declare next round                                                               |     15.3% |     17.0% |     27.0% |
| v4      | spend resources in the Prelude                                                            |     16.5% |     19.7% |     29.9% |
| v5      | skirmish dice instead of assault dice                                                     |     17.8% |     21.6% |     31.8% |
| v6      | seize only at 4 players, keeping the declaring card                                       |     18.9% |     25.8% |     37.2% |
| v7      | influence only a card we don't already lead                                               |     26.9% |     37.2% |     51.0% |
| v8      | the strategy guides: declare ties early, secure for declared ambitions, raid their leader |     28.0% |     39.0% |     53.3% |
| v9      | place Unions                                                                              |     29.1% |     42.5% |     55.0% |
| v10     | move every fresh ship, leaving none behind to guard buildings                             |     32.4% |     45.5% |     59.7% |
| v11     | from playouts: muster ships and gain with Guild Preludes, take Guild cards, advance       |     37.0% |     53.0% |     65.1% |
| v12     | from playouts: otherwise move every fresh ship into a free gate                           |     37.4% |     53.2% |     68.3% |
| v13     | influence for Guild cards a declared ambition counts, and never seize                     |     41.2% |     55.2% |     69.4% |
| v14     | from playouts: pivot with an Aggression card before copying                               |     43.7% |     57.3% |     70.2% |
| v15     | like Hard: lead the highest card at 2 and 3 players, and pivot by the lead's suit         |     42.0% |     56.2% |     70.0% |
| v16     | like Hard: copy Mobilization cards first, and copy on an Administration lead              |     43.0% |     56.7% |     70.7% |
| hard r3 | v14 with card play by the learned model, round 3                                          |     55.2% |     69.0% |     82.2% |
| hard a1 | hard r3 with action decisions by a second learned model, round 1                          |     58.8% |     74.6% |     89.8% |
| hard a2 | hard r3 with action round 2                                                               |     68.6% |     82.3% |     93.3% |
| hard    | hard r3 with action round 3                                                               |     71.0% |     83.8% |     94.0% |

Each row was measured when its version was new, against the league of the time. v15 and v16 played against today's league, with both in it. There v14 wins 40.2%, 53.8% and 67.0%.

Seizing at every player count (v3) lost at 2 and 3 players, and v6 took it back there. v13 stopped seizing at 4 players too. v12's gates matter only at 2 players: at 3 and 4 it plays almost the same games as v11. The biggest gain was capping influence (v7). Before it, the default kept piling agents onto a card it already led.

#### What each rule is worth

A rule's worth is how much less often a default without it wins, seated with defaults. Without its rule, a decision falls to the next rule, and a random choice answers what no rule does. The noise is about ±0.5 points (80,000 games each, `scripts/sim.ts --drops`).

| rule       | what it does                                                                                              | 4 players | 3 players | 2 players |
| ---------- | --------------------------------------------------------------------------------------------------------- | --------: | --------: | --------: |
| declare    | lead a card that declares an ambition you alone lead, or tie for with 5+ cards                            |      13.7 |      18.2 |      28.6 |
| lead       | otherwise lead the card with the most pips; at 2 and 3 players the highest card                           |       3.8 |       8.8 |      15.4 |
| surpass    | surpass with the card with the most pips                                                                  |      22.9 |      30.5 |      43.8 |
| pivot      | otherwise pivot with a 1 or 2, not on an Administration or Aggression lead                                |       0.1 |       0.8 |       1.1 |
| aggression | otherwise pivot with an Aggression card, or an Administration card on a Mobilization or Construction lead |       2.0 |       3.0 |       2.7 |
| copy       | otherwise copy with the lowest card, Mobilization first, then Construction and Administration             |       2.0 |       2.5 |       2.2 |
| hold       | never seize or mulligan                                                                                   |      11.9 |      16.4 |      21.1 |
| union      | place a Union by the played card of its suit with the most pips                                           |       1.8 |       3.3 |       3.4 |
| muster     | discard a Guild card to muster 3 ships where the most Rival ships are                                     |       1.6 |       2.7 |       1.5 |
| interests  | gain all you can with Mining and Shipping Interest                                                        |       0.3 |       1.0 |       0.8 |
| silver     | steal with Silver-Tongues                                                                                 |       0.2 |       0.7 |       1.1 |
| spend      | spend a resource whose ambition isn't declared for a good action                                          |       6.0 |       7.9 |      12.0 |
| secure     | secure a Guild card a declared ambition counts, then the most Rival agents                                |       7.4 |      10.6 |      11.7 |
| city       | build a city, on the planet whose resource you want most                                                  |       7.3 |       8.1 |      15.3 |
| battle     | battle a Rival with fewer ships: raid an ambition's leader, skirmish ships                                |      14.5 |      19.2 |      21.4 |
| tax        | tax for a resource you want and can hold, or a Captive                                                    |      13.3 |      14.4 |      19.5 |
| influence  | influence a card you don't lead where one agent outnumbers or ties, wanted Guild cards first              |       5.8 |       8.4 |       4.8 |
| ship       | build ships where Rivals are                                                                              |       2.6 |       3.5 |       2.3 |
| move       | move every fresh ship to take a planet with a Rival city or room to build                                 |      19.8 |      27.1 |      40.6 |
| gate       | otherwise move every fresh ship into a free gate                                                          |       0.0 |       1.1 |       3.9 |
| repair     | repair, cities first                                                                                      |       0.6 |       1.1 |       1.6 |
| hit        | damage your own fresh ships first, destroy damaged Rival pieces first                                     |       0.9 |       1.3 |       2.8 |
| take       | take a Guild card rather than steal a resource                                                            |       2.9 |       4.8 |       4.2 |
| steal      | steal the resource you want most, from the leader                                                         |       5.1 |       5.6 |       7.4 |
| discard    | discard the resource you want least                                                                       |       0.9 |       1.0 |       0.8 |
| arrange    | put the resources you want most in the slots that cost a raid the most keys                               |       1.3 |       1.0 |       2.5 |
| ambition   | declare an ambition you alone lead when a card offers one                                                 |       0.8 |       1.1 |       1.2 |
| stop       | stop whatever else a card offers                                                                          |       0.3 |       0.5 |       1.0 |

Rule 9.2.1 lets you rearrange your resources whenever you take one. I measured arranging against the league, with random arrangements in its place (40,000 games each).

#### Strategy guides

Arcs has few written guides. The advice below came from reviews at [Giant Brain](https://giantbrain.co.uk/2025/07/21/arcs-de-triomphe/) and [Space-Biff!](https://spacebiff.com/2024/04/23/arcs/), from BoardGameGeek threads the user pasted in, Francis Snyder's [A Low Key Guide to Winning Base Arcs](https://boardgamegeek.com/thread/3223590/article/43588991#43588991) among them, and from a summary of guides and videos the user pasted in. Each piece became a variant, played against the league. The gains are points of win rate over the default of the day (80,000 games, ±0.3 points; 40,000, ±0.5; or 20,000, ±0.7).

| advice                                                       | 4 players | 3 players | 2 players | verdict                  |
| ------------------------------------------------------------ | --------: | --------: | --------: | ------------------------ |
| declare early: ties too, with 5 or more cards                |      +0.2 |      +0.1 |      +1.3 | adopted, with the next   |
| secure Court cards whose suit your ambitions count           |      +0.5 |      +0.9 |      +0.5 | adopted, with the next   |
| raid the Rival who leads an ambition                         |      +0.8 |      +0.5 |      +0.2 | adopted, with the rest   |
| all three together                                           |      +1.6 |      +2.7 |      +1.8 | adopted as v8            |
| "if a card says Union on it, you need it": place Unions      |      +1.6 |      +4.3 |      +1.9 | adopted as v9            |
| moving a fleet leaves cities open: the other way, guard none |      +1.7 |      +3.0 |      +4.3 | adopted as v10           |
| guard with two ships instead of one                          |      -3.7 |      -2.3 |      -1.3 | rejected                 |
| use Farseers' and Lattice Spies' Preludes too                |      +0.1 |       0.0 |      -0.7 | within the noise         |
| and secure the guide's god-tier Court cards first            |      -0.5 |      +0.1 |      -0.2 | within the noise         |
| seize with the card with the fewest pips                     |      +0.5 |       0.0 |       0.0 | within the noise         |
| keep the cards that declare your ambitions                   |      +0.2 |      -0.7 |      -0.2 | within the noise         |
| keep a surpassing card for later                             |      -0.4 |       0.0 |      -1.9 | rejected                 |
| wait to surpass until the last seat                          |     -17.1 |     -18.5 |     -25.2 | rejected                 |
| pick the card to copy with by its suit                       |      +0.4 |      -0.1 |      -0.7 | within the noise         |
| lead with the suit whose actions you need                    |      +0.2 |      +0.1 |      -0.8 | within the noise         |
| resources by tier: Relic and Psionic, then Fuel and Weapon   |      -0.8 |      +0.3 |      -0.9 | within the noise         |
| spend resources to influence                                 |      -0.6 |      +0.3 |      -1.9 | rejected                 |
| influence late, after chapter 2                              |      -3.1 |      -4.3 |      -5.0 | rejected                 |
| influence only a card with at most 1 agent on it             |      -6.1 |      -7.7 |      -8.8 | rejected                 |
| the same, at most 2 agents                                   |      -3.6 |      -4.1 |      -5.3 | rejected                 |
| seize rarely: never                                          |      -1.8 |       0.0 |       0.0 | rejected; adopted in v13 |
| seize at most once a chapter                                 |      -1.2 |      -3.0 |      -5.4 | rejected                 |
| declare late: not in chapter 1                               |      -1.7 |      -1.9 |      -3.0 | rejected                 |
| declare late: wait for 3 or fewer cards in hand              |      -6.9 |      -5.7 |      -5.0 | rejected                 |
| declare a tie at any hand size                               |      -1.5 |      +0.2 |      -1.0 | rejected                 |
| declare where you'd come second                              |      -1.0 |      -1.9 |      -2.6 | rejected                 |
| declare Warlord or Tyrant to get pieces back                 |      -2.1 |      -1.2 |      -0.8 | rejected                 |
| raid only from chapter 3                                     |      -0.3 |      +0.6 |      -0.1 | within the noise         |
| cities only in chapters 1–2                                  |      -4.6 |      -5.2 |      -3.4 | rejected                 |
| the same, through chapter 3                                  |      -2.2 |      -2.5 |      -0.8 | rejected                 |
| at most one city beyond the first in chapter 1               |      -1.1 |      -0.5 |      -0.8 | rejected                 |
| park a ship in each gate                                     |      -9.0 |     -11.2 |     -12.6 | rejected                 |
| battle only with 4 ships or more                             |      -8.2 |      -4.8 |      -7.8 | rejected                 |
| battle only with 6 ships ("fleets in stacks of six")         |     -13.6 |     -13.0 |     -11.7 | rejected                 |

Waiting to declare, seizing rarely and staying out of influence fights all lose for the default. The guides write them for people, who can read when a table will gang up on a leader. The default can't. So it does better declaring and fighting as early as it can. Hard, though, does all three some of the time: it declares later, seizes once or twice a game and influences less (see "What good play looks like"). So the guides' advice holds in some situations. A rule for Medium has to find those situations.

#### Playouts

`scripts/decisions.ts` plays every option out at a sample of the default's decisions, with the hidden cards dealt again, and lists where another option plays out clearly better. Its first lead misled: at 4 players, moving instead of influencing played out better at 63 of 277 influence decisions, but a default that moves first loses 2.8 to 3.9 points. One playout's best option is the best of many noisy ones, so `decisions.ts` now plays it again against the default's pick on fresh deals. A rule also changes every decision it touches, the bad ones too.

Its second lead paid. Playouts kept preferring Guild card Preludes that the default never played, at many different steps. Each became a variant (40,000 games against the league, ±0.5 points):

| from playouts                                                            | 4 players | 3 players | 2 players | verdict                      |
| ------------------------------------------------------------------------ | --------: | --------: | --------: | ---------------------------- |
| discard a Guild card to muster 3 ships where Rivals are, first           |      +2.2 |      +2.7 |      +0.8 | adopted in v11               |
| the same, only when nothing else applies                                 |      +0.8 |      +1.2 |      +0.6 | –                            |
| gain all you can with Mining and Shipping Interest, first                |      +1.7 |      +0.9 |      +0.3 | adopted in v11               |
| the same, only when nothing else applies                                 |      +0.6 |      +1.1 |      +0.2 | –                            |
| steal with Silver-Tongues, first                                         |      +0.5 |      +0.5 |      +0.1 | adopted in v11               |
| take a Guild card rather than steal a resource                           |      +0.4 |      +1.7 |      +0.5 | adopted in v11               |
| before ending the turn, move every fresh ship toward Rivals (advance)    |      +0.5 |      +1.6 |      +0.9 | adopted in v11               |
| advance, then a random action rather than end the turn                   |      +0.2 |      +2.2 |      +1.4 | adopted in v11               |
| move before influencing                                                  |      -2.8 |      -3.9 |      -2.9 | rejected                     |
| all of the adopted together (80,000 games)                               |      +5.1 |      +7.3 |      +3.4 | adopted as v11               |
| v11: otherwise move every fresh ship into a free gate (80,000 games)     |      +0.1 |      +0.4 |      +3.6 | adopted as v12               |
| v12: influence for Guild cards a declared ambition counts (80,000)       |      +1.8 |      +2.5 |      +1.3 | adopted in v13               |
| v12: never seize (80,000 games)                                          |      +1.6 |       0.0 |       0.0 | adopted in v13               |
| v13: move before influencing, where influence is worth much less         |      -2.6 |      -2.2 |      -1.5 | rejected                     |
| v13: pivot with any card rather than copy                                |      +0.8 |      +0.2 |       0.0 | within the noise             |
| v13: pass rather than lead when you alone lead every declared ambition   |      -0.7 |      -3.2 |      -5.7 | rejected                     |
| v13: the same, with 2 or more declared                                   |       0.0 |      -1.2 |      -1.8 | rejected                     |
| v13: on Mobilization turns, move before influencing                      |      -2.9 |      -2.5 |      -1.0 | rejected                     |
| v13: the same, and gates too                                             |      -7.7 |      -7.5 |      -3.2 | rejected                     |
| v13: pivot rather than copy with the same card                           |      +0.9 |      -0.3 |       0.0 | within the noise             |
| v13: pivot with an Aggression card before copying (80,000 games)         |      +2.5 |      +1.6 |      +0.4 | adopted as v14               |
| v13: the same, Administration cards too (80,000 games)                   |      +2.6 |      +1.6 |      +0.6 | within the noise of the last |
| v13: the same, Construction cards too (80,000 games)                     |      +0.9 |      +0.2 |      -0.4 | rejected                     |
| v13: seize from chapter 3                                                |      -4.2 |     -10.5 |      -9.7 | rejected                     |
| v13: seize from chapter 4                                                |      +0.4 |      -2.9 |      -3.1 | rejected                     |
| v14: seize with the lowest Construction or Mobilization card, holding 2+ |      -9.5 |     -17.0 |     -18.3 | rejected                     |
| v14: the same, holding 4 or more                                         |      -7.1 |     -12.8 |     -14.7 | rejected                     |
| v14: pass rather than lead with only Construction and Mobilization cards |      -4.7 |      -5.1 |      -5.2 | rejected                     |
| v14: pivot 1s and 2s only of Aggression and Administration               |      -0.4 |      -0.2 |       0.0 | within the noise             |
| v14: advance only toward more Rivals than where the ships are (8,000)    |      -0.4 |           |      +0.1 | within the noise             |
| v14: never move out of a system you control (8,000 games)                |     -33.5 |           |     -44.2 | rejected                     |
| v16: with Gatekeepers, battle at a gate with its 2 extra dice            |      -0.1 |      +0.2 |      -0.1 | within the noise             |
| v16: battle at even fresh ships                                          |      -0.2 |      -0.4 |      +0.3 | within the noise             |
| v16: battle with any fresh ships, as Rebel does                          |      -1.7 |      -1.2 |      -0.3 | rejected                     |
| v16: never battle at random, with or without Leaders & Lore              |      -0.4 |      -0.1 |      +0.3 | within the noise             |
| v16: never spend a resource at random                                    |      +0.2 |      -0.4 |      +0.2 | within the noise             |
| v16: never end the turn at random with pips left                         |      +0.6 |      -0.3 |      -0.8 | within the noise             |

Playouts at the card decisions alone (leading, following and seizing), with the default everywhere else, beat the default 61.7% to 50.5% at 2 players (2,000 games, ±2.2 points, 16 redeals a decision, `--test playouts-16`). So card play has the most room left. At 4 and 3 players, playouts seize at 6% and 8% of the default's holds, and pass at 13% of its leads. Every rule for when to seize or pass lost, by up to 18 points. When to seize depends on more than a rule here can see, which is a learned model's job.

#### From Hard's action model

`scripts/overrules.ts` plays Hard bots and groups the action decisions where the action model overrules Medium by the Medium rule that would have made them. In 300 games of 4, the model overrules 27% to 54% of each main rule's decisions. Its commonest swaps became variants (8,000 games against the league, ±1.1 points):

| v14 with                                         | 4 players | 2 players | verdict          |
| ------------------------------------------------ | --------: | --------: | ---------------- |
| repair a ship before building one                |      -1.0 |      -0.1 | within the noise |
| at most 3 skirmish dice                          |      -5.0 |      -3.2 | rejected         |
| at most 4 skirmish dice                          |      -2.8 |      -1.1 | rejected         |
| skirmish instead of raiding an ambition's leader |      -2.7 |      -1.9 | rejected         |
| at most 3 skirmish dice, and never raid          |      -5.5 |      -4.2 | rejected         |
| move toward Rivals as well as room to build      |      -4.0 |      +0.5 | rejected         |
| battle at even ships, as Hard battles more       |      -1.0 |      -0.8 | within the noise |
| battle one ship behind                           |      -0.5 |      -0.8 | within the noise |
| battle counting damaged ships too                |      -0.5 |      -0.3 | within the noise |

Every one lost or stayed within the noise. The model makes each swap only in some situations, and a blanket rule makes it in all of them.

### Hard: the learned models

#### Card play

Hard r3 is the default with its card play (leading, following and seizing) chosen by trees instead of rules. Against the league it wins 55.2%, 69.0% and 82.2% at 4, 3 and 2 players, where v14 wins 43.7%, 57.3% and 70.2% (80,000 games each, ±0.4 points). That's +11.5, +11.7 and +12.0 points, more than v11 to v14 gained together. A game takes about twice as long.

| round | fit to the games of | trees |   4p |   3p |   2p |
| ----- | ------------------- | ----- | ---: | ---: | ---: |
| 1     | v14                 | 294   | 51.5 | 66.5 | 80.6 |
| 2     | v14, round 1        | 307   | 53.2 | 68.1 | 81.6 |
| 3     | v14, rounds 1 and 2 | 500   | 55.2 | 69.0 | 82.2 |

Round 1's data is every card decision of one seat in 1,500 default games at each player count: 157,597 decisions. Each option played out on 16 redeals of the hidden cards, the same redeals for every option, with everyone playing the default after. An option's value is the seat's Power less the best Rival's, plus 10 for a win, centered on the decision's mean. LightGBM fit 294 trees to those values from 45 numbers about the board and 9 about the option, the last of which is whether the default picks it. On held-out decisions, its picks beat the default's by 0.12 to 0.27 points of value a decision.

Round 2's data is round 1 playing every seat, in the games and in the playouts: 163,144 more decisions. Its trees fit both rounds' data. Generating it took 71 minutes, since the learned player plays out too. Round 3 did the same with round 2, for 162,209 more, and fit 500 trees to all three rounds. It gained +2.0, +0.9 and +0.6 over round 2. Fitting on to 807 trees gained another +0.3, +0.3 and +0.6, within the noise, for 20% slower games. Round 4 gained nothing beyond the noise: -0.3, +0.1 and +0.4. So the rounds stop at 3. The trees know only what the features say, so new features are the next gain.

`decisions.ts --hard` plays `hard` everywhere and samples only the decisions it leaves to the default's rules. At 4 and 2 players, playouts clearly prefer another option at 15% and 19% of them: moves, influence, battles and taxes most. Four rules from its swaps, on `hard`, against the league (40,000 games, ±0.5 points):

| hard with                                                | 4 players | 3 players | 2 players | verdict          |
| -------------------------------------------------------- | --------: | --------: | --------: | ---------------- |
| into a gate, leaving one ship behind                     |      -1.6 |      -1.4 |      -0.7 | rejected         |
| before a gate, move to outnumber the Rivals' fresh ships |      -0.6 |      +0.8 |      +0.4 | within the noise |
| repair before taxing                                     |      -5.5 |      -3.7 |      -1.8 | rejected         |
| steal a resource rather than take a Guild card           |      -2.8 |      -3.4 |      -1.8 | rejected         |

#### Action decisions

A second model makes `hard`'s action decisions: what to do with each action, what to spend, and when to end a turn. Its data is one seat's action decisions in 600 games at each player count, with round 3 playing every seat: 104,624 decisions in 58 minutes. Each decision plays out the default's pick and up to 7 other options, on 16 redeals. A battle offers up to 300 options, so the candidates leave out moves of only some ships and battles that mix dice, other than the default's pick. LightGBM fit 240 trees from the same 45 board numbers and 31 about the option: its kind, the system's ships, control, buildings and resource, the ships moved, the dice, the Court card's agents, and whether the default picks it. On held-out decisions its picks beat the default's by 0.96, 0.75 and 0.08 points of value a decision at 2, 3 and 4 players.

In games it gained far more than the held-out numbers suggest (20,000 games, ±0.7 points):

| against    | 4 players | 3 players | 2 players |
| ---------- | --------: | --------: | --------: |
| the league |      +3.9 |      +5.9 |      +7.3 |
| hard r3s   |      +9.6 |     +15.4 |     +18.8 |

Against a table of round 3 bots, it won 35.1%, 48.8% and 68.5%, where round 3 wins its fair share. A game takes about 1.7 times as long: 0.63 ms on 20 cores.

Round 2's data is round 1 playing every seat, in the games and in the playouts: 108,934 more decisions in 169 minutes. Its 233 trees fit both rounds' data. On held-out decisions its picks beat the default's by only +0.21, -0.02 and -0.01 points of value a decision at 2, 3 and 4 players. In games it gained as much again as round 1 (20,000 games, ±0.7 points):

| against        | 4 players | 3 players | 2 players |
| -------------- | --------: | --------: | --------: |
| the league     |      +9.3 |      +7.4 |      +3.2 |
| action round 1 |      +8.8 |     +10.4 |     +14.0 |

For action rounds, the held-out numbers don't predict the gain in games. So games decide whether a round goes in.

Two independent sets of 16 full-game playouts of the same options agree with a correlation of only 0.35 at 2 players and 0.20 at 4 (271 and 195 decisions). Most of a full game's outcome is luck after the decision. So round 3 plays each option out only to the end of its chapter, on 32 redeals. That costs 0.4 times as much and agrees with full games better than another set of full games does. Round 3's data is round 2 playing every seat: 111,997 decisions in 67 minutes. Its 377 trees fit all three rounds' data. Fit to its own data alone, it lost 9 to 18 points, and so did a fit to round 2's data alone. Fit together (20,000 games, ±0.7 points):

| against        | 4 players | 3 players | 2 players |
| -------------- | --------: | --------: | --------: |
| the league     |      +2.0 |      +1.3 |      +0.7 |
| action round 2 |      +2.1 |      +2.3 |      +3.0 |

Round 4 did the same with round 3: 112,032 more decisions in 86 minutes. It gained nothing beyond the noise: +0.0, +0.2 and +0.3 against the league, and -0.2, +0.9 and +0.9 against a table of Hard (20,000 games, ±0.7 points). So the action rounds stop at 3 too.

Playouts at the card decisions themselves won 61.7% against defaults at 2 players and 31.0% at 4 (2,000 and 1,000 games). The trees don't play out anything, so they cost a fraction of that.

#### The Court

Three more action rounds tried to teach the model the Court, each against the league and against a table of Hard (20,000 games each, ±0.7 points):

| action round                                                   |   4 players |   3 players |   2 players |
| -------------------------------------------------------------- | ----------: | ----------: | ----------: |
| 5: features for the Court cards, agents and Guild cards held   | +0.8 / -0.3 | +0.8 / -1.1 | +0.2 / +1.4 |
| 6: each Guild card held counts its worth at a playout's end    | +1.6 / +1.3 | +1.1 / -0.5 | -0.1 / -1.9 |
| 7: influence and secure decisions played out a chapter further | +3.0 / +2.2 | +2.5 / +1.9 | +0.2 / +2.4 |

Round 5's new numbers took only 1.3% of the trees' gain. Round 7 gained for Hard alone, but under search it lost: 47.3%, 53.4% and 68.2% against a Hard field, where the online Hard of the time with round 3 won 47.9%, 56.7% and 70.2% (2,000 games each, ±2.2). The search already sees what the longer labels teach, and a new model only reshuffles which 8 options it races. So round 3 stays.

A Guild card's worth comes from `scripts/gift.ts`: it gives a card to a random seat at a chapter's start, against the card out of the game, with Hard in every seat. Over 200,000 games of 4, a Guild card is worth 1.1 to 4.1 Power by the game's end, about 2.3 on average.

#### Search

`src/search.ts` plays Hard's top options out on redeals of the hidden cards to the end of the chapter, with Medium playing on. Every row but the last takes the best Power margin. Against a Hard field (1,000 or 2,000 games each):

| player                         | 4 players | 3 players | 2 players |
| ------------------------------ | --------: | --------: | --------: |
| Hard                           |     23.9% |     32.7% |     49.2% |
| top 2 on 16 redeals            |     31.7% |     43.4% |     57.8% |
| top 3 on 32 redeals            |     37.9% |     48.3% |     65.3% |
| top 5, racing up to 64         |     40.3% |     49.9% |     68.9% |
| that, keeping the model's pick |     42.9% |     54.8% |     68.1% |
| that with the top 8            |     47.9% |     55.5% |     72.0% |
| the online Hard                |     66.4% |     75.7% |     85.6% |

The race plays options 8 redeals at a time and drops one once it's 2 standard errors behind the leader. The model's pick wins if it's still in the race at the end.

The online Hard scores a playout by a seat's chance of winning from the board as the next chapter starts. `src/chance.ts` holds that model, LightGBM trees fit to 200,000 games. The better judge made two more searches pay: Hard's top 4 card plays, and every option of a small decision, like where hits go or what to steal. One seat of it against three of the Hard before it wins 48.3% of 4-player games (400 games, ±5).

These lost or tied when Power margin was the score: searching card plays, playouts to the game's end, Hard playing on in the playouts in place of Medium, the top 12 or every candidate, a win worth 30 instead of 10, scoring against the Rivals' mean Power, Guild cards held worth 2 or 4 Power at the playout's end, and playing Court decisions a chapter further. A model fit to the search's own playouts gained 1.5 points for Hard alone and lost 3.4 under search.
