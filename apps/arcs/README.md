# Arcs

Arcs is a game of fleets, cities and a shifting Court for 2 to 5 players, designed by Cole Wehrle. Originally published by Leder Games, Buried Giant Studios owns it now. Each round, you play action cards in a trick-like way. The cards' actions move ships, build, battle, tax and win over the Court. Power comes from ambitions: goals that players declare during the chapter and score at its end.

This is a strategy guide written by a simulator. The simulator plays millions of games of the base game by the rules and measures what wins. Every piece of advice below comes with the numbers behind it. The cheat sheet comes from measuring rules one at a time for a bot. "What good play looks like" comes from the strongest bots' games.

The advice is only as good as the simulation. The simulation follows Buried Giant's rules library. Where the rules leave something open, the appendix says how the simulator reads it. Nobody has checked the simulator against real tables.

**This guide has blind spots.** Everything in it comes from bots playing bots. A card or tactic the bots play badly looks worse than it is. Sprinter Drives loses 9 to 16 points for a bot that takes its extra move every time, and about 2 for one that turns it down. A card or tactic the bots play badly against looks better than it is. The bots guess hidden Conspiracies only by who led each ambition when the Conspiracy went down. So the Conspirator wins far more among bots than among people. The bots don't bluff, read a table, or gang up on a leader the way people do. They barely negotiate. Treat a number here as what works against bots like these. Where people's results exist, the campaign section sets them beside the bots'.

Known gaps, each of which could change the advice once it's closed:

- **Summits.** Bots barely negotiate. They answer proposals, but they rarely call a Summit or propose one. So Favors, trades and the Fates that run on them, the Magnate first, look weaker here than at a table of people. A bot that calls every Summit and proposes the trade both seats' playouts favor won no more than one that never does (6,000 campaigns each, ±0.04 of a fair share). Its playouts end with the next chapter, and Medium plays them out. A trade pays off over a whole Act, through Favors and resources that Medium seldom uses well.
- **Conspiracies.** Bots guess a Conspiracy only when it could name the player who led its ambition alone when the Conspirator placed it. Guessing that way cut Medium's Conspirator from 75% wins to 66% (8,000 campaigns each). Rivals who always guessed right would cut it further. A guesser that infers the color from play isn't built yet.
- **The base game's league.** Medium's rules beat a league of earlier Medium bots. Rules can cycle, so "move everything, guard nothing" may lose to a table that raids unguarded systems. Nobody has measured that.
- **Act I objectives.** Hard bots almost never complete an A Fate's objective: 0% to 9% of the time, against 62% for people playing the Advocate. So the Act I advice below says little about completing your objective. It mostly says how A Fates do when nobody completes theirs.
- **Rare Fates.** Hard held most B and C Fates in only 40 to 70 campaigns each. The Admiral, the Planet Breaker and the Survivalist have only 95 to 118 campaigns each at a table of Hard.
- **Five players.** The bots play 5-player games, but every number in this guide comes from 2 to 4. Medium's rules were tuned at 2 to 4. Hard's models never saw a fifth player or a Mandate. Campaigns are for 2 to 4.
- **Rules not in the engine yet.** Rogue Admirals, attaching a card to the Council on its Decided side, frozen resources that can't be given, cards with resource slots, and resolving all hits before effects of harm. `RULINGS.md` lists them.
- **Unconfirmed readings.** Some campaign readings that no ruling covers are in `RULINGS.md`, and not all of them are confirmed. None of the ones tested moves a Fate's wins among bots by more than about 2 points. Claude Opus 5.5 wrote the simulator and this guide in Claude Code.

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

Take Upstart, Mystic or Elder if you can, and Railgun Arrays among the lore. Avoid Feastbringer, and Rebel at 2 players. The table is each card's win rate less the average seat's, in points. It comes from 100,000 games at each player count, with Hard in every seat drafting at random (±0.4 to ±0.8 points):

| leader       | 4 players | 3 players | 2 players |
| ------------ | --------: | --------: | --------: |
| Upstart      |      +7.6 |      +6.9 |      +7.6 |
| Elder        |      +6.5 |      +8.0 |      +8.1 |
| Mystic       |      +6.0 |      +4.9 |      +6.5 |
| Fuel-Drinker |       0.0 |      +1.8 |      +4.8 |
| Demagogue    |      -1.1 |      -0.8 |      -0.5 |
| Warrior      |      -2.7 |      -0.4 |      +4.5 |
| Rebel        |      -5.7 |      -5.5 |     -14.0 |
| Feastbringer |     -10.5 |     -15.2 |     -16.9 |

| lore              | 4 players | 3 players | 2 players |
| ----------------- | --------: | --------: | --------: |
| Railgun Arrays    |      +4.2 |      +4.4 |      +6.7 |
| Living Structures |      +1.8 |      +2.8 |      +2.0 |
| Repair Drones     |      +1.6 |      +2.0 |      +3.2 |
| Tool-Priests      |      +1.2 |      +1.2 |      +0.4 |
| Ancient Holdings  |      +1.2 |      +1.6 |      +2.1 |
| Hidden Harbors    |      +1.0 |      +2.1 |      +1.7 |
| Gate Stations     |      -0.5 |      -1.0 |      -1.3 |
| Cloud Cities      |      -0.8 |      -1.7 |      -2.9 |
| Gate Ports        |      -1.4 |      -2.5 |      -1.6 |
| Sprinter Drives   |      -1.5 |      -1.7 |      -2.7 |
| Signal Breaker    |      -1.5 |      -0.9 |      -1.6 |
| Galactic Rifles   |      -1.6 |      -2.0 |      -2.1 |
| Mirror Plating    |      -1.8 |      -2.4 |      -1.9 |
| Seeker Torpedoes  |      -2.0 |      -2.0 |      -1.8 |

Drafting the card worth the most gained 10.2, 8.6 and 9.8 points for Medium against the league, and 11.0, 7.6 and 6.5 for Hard (40,000 games each). Both draft by the table above, which Hard measured. Medium drafting by its own worths instead gained only +0.2, +1.6 and +0.5 points, and Hard drafting by Medium's lost 2.7 at 4 players (20,000 to 40,000 games). Feastbringer must give away a Guild card to declare, and Rebel moves at most 2 ships at a time.

Each card needs its own play, and the table assumes the bots' play below. Each number is what the play gained for Medium over its old play (100,000 to 200,000 games each, Medium in every seat).

- **Sprinter Drives:** turn down the extra move unless you meant to go further. Taking it after every move carried ships past where they meant to stop, and cost 7 to 14 points.
- **Living Structures:** nurture for resources you want. Prune a starport into a city on the planet whose resource you want most, and don't prune otherwise. Those plays took it from -1.6 points to +6.7 at 4 players.
- **Galactic Rifles:** no rule for firing helped. Never firing cost 1.2 points, and firing from the most fresh ships cost 2.7.
- **Rebel:** it rolls 2 extra dice in every battle, so battle with any fresh ships, whatever the odds look like. That gained 3.6, 4.7 and 9.3 points at 4, 3 and 2 players. Hard's own battle choices do better still.
- **Feastbringer:** it must give away a Guild card to declare, but declare anyway. Never declaring cost 6.9 points at 4 players.
- **Warrior:** it scores Empath at second place's Power even when first, so don't declare Empath. That gained 0.6 to 2.9 points for Medium and 0.8 to 1.0 for Hard.
- **Elder:** its Just does the same to Tyrant, so don't declare Tyrant. That gained 0.2 to 2.0 points for Medium and 0.5 to 1.9 for Hard. Influencing any card with Beloved, as Bold does, tied.
- **Demagogue:** Bold should influence every card it can. That gained 1.3 to 4.4 points. Influencing nowhere lost 2.5 to 4.7.
- **Fuel-Drinker:** it discards its Fuel when Tycoon scores, but declare Tycoon anyway. Never declaring it lost 1.9 to 3.1 points.
- **Mystic and Fuel-Drinker** gain a resource when they pivot to tax. Pivoting with Administration cards for it didn't pay: Mystic tied, and Fuel-Drinker lost 0.9 to 1.2 points.

Medium builds Cloud Cities, gate cities and gate starports when its other rules pass, and that's about right. Never building each one lost up to 2.0 points for its lore card. Building gate cities or gate starports before anything else lost 0.3 to 1.1 (200,000 games each, Medium in every seat).

### What Hard knows that the rules don't

Hard's card model beats Medium's card play by 11.5 to 12 points. That's more than every rule Medium gained from playouts put together. Its action model adds 11.8 to 15.8 more. Searching its best actions online adds more again: at a table of Hard bots without the search, it wins 47.9%, 55.5% and 72.0% at 4, 3 and 2 players, nearly twice its fair share at 4.

Rules drawn from Hard's choices mostly lost for Medium. Hard battles more, copies more, seizes now and then and influences less, but only in some situations. Each blanket rule made the swap in all of them. Two rules came through. Leading the highest card at 2 and 3 players and pivoting by the lead's suit gained 1.7 to 2.9 points. Copying Mobilization cards first, and copying on an Administration lead, gained 0.6 to 1.2.

## The Blighted Reach campaign

The Blighted Reach is a campaign of three Acts. Acts I and II have 3 chapters each, and Act III has 4. Each player plays a Fate. A Fate is a role with its own cards and an objective for each Act. You pick an A Fate from 2 at the start. After Act I you keep it if you completed its objective. Otherwise you pick a B Fate. After Act II, anyone who failed picks a C Fate.

An objective is a track. You advance along it, and you complete it when you reach 0. At the end of Acts I and II you lose a Power for every space you have left. In Act III, a completed objective wins the game at the end of a chapter. To win that way, you need at least 1 Power. Otherwise the most Power after Act III's fourth chapter wins.

### Reading the campaign numbers

- **Done** is how often a player completes that Act's objective with the Fate.
- **Left** is the average number of spaces left at the Act's end. Each one costs a Power at the end of Acts I and II.
- **Wins** is how often the player holding the Fate wins the whole campaign.
- Hard plays one seat against Medium bots, both as they play online. Hard races its best actions and every card play to the end of the chapter, on 16 deals of the hidden cards. It scores each playout by its chance to win the campaign, which a learned model estimates from the board. Medium plays the Fate advice below. A Hard that also raced the Fate decisions that aren't actions tied in win share: 2.51× a fair share to the online Hard's 2.57× (960 campaigns, ±0.08). Those decisions are leaving the Empire, Parade Fleets, calling a Summit and exporting.
- I ran 240 campaigns for each Fate, at 2, 3 and 4 players in turn, on 2026-12-09. In each run, Hard picked that Fate whenever it was offered. Hard reaches a B or C Fate only after failing an objective. So it held a B or C Fate in only 38 to 67 of its run's campaigns. **Campaigns** is that count.
- A fair share of wins is 36% here, averaged over the player counts.
- **The Fate-player** plays for its objective, the way people seem to. It's Medium with steps that chase the objective. Where the Fate advice below cites the Fate-player, it played one seat through Act I against Medium bots. Its wins there are its chance to win the campaign from the end of Act I, from playouts with Medium in every seat.
- **The noise.** With 240 campaigns, a done rate is within about 6 points. With 50, it's within about 14.
- Medium's numbers come from 40,000 other campaigns with the online Medium in every seat, on 2026-12-09. Each Fate was held in 4,000 to 30,000 of them. Medium picked by an older list. It never held the Admiral, the Planet Breaker or the Survivalist.
- **Hard everywhere: fate-won** is how often a seat that held the Fate won the campaign still holding it, with Hard in every seat (3,000 campaigns at 2 to 4 players, 2026-12-10). A Fate kept into a later Act can still fate-win. The other Hard columns come from Hard against Medium, so this one is from a different table. HRF's post gives no fate-wins by Fate. For the C Fates, its 39% completion with Power is close to one, pooled.
- **People** are about 200 campaigns that real players finished at 3 and 4 players on [HRF](https://hrf.im/play/arcs-br), an online version of the campaign. Haunt Roll Fail made HRF. They counted those campaigns in May 2026 in the BoardGameGeek thread [Full Campaign on HRF](https://boardgamegeek.com/thread/3666431/article/47677264#47677264). There, **wins** is how often a player who picked the Fate won. A fair share is about 29%. Each Fate was picked in only 25 to 60 of those campaigns, so these numbers are rough. They're noisy in other ways too. People chose their Fates. Their tables mixed skills. HRF counted only finished campaigns. HRF's rules differ from ours in places. Read them as a gut check on the bots, not as a target.

### What the campaign rewards

- **Hard wins with any Fate.** It won 83% to 89% of campaigns with each A Fate. Its share of wins ranged from 2.42 to 2.61 times a fair share. Those differences are within the noise of ±0.17. The Fate matters less than playing well.
- **Play to win the campaign, not to finish the objective.** Each space left costs a Power at the end of Acts I and II. Hard scores its playouts by its chance to win the campaign. It ends Act I with 3 to 10 spaces left, and wins 83% to 89% of campaigns (240 campaigns each). It completes the Advocate only 7% of the time. Completing an A Fate is worth little, as the next section shows. Medium ends Act I with 9 to 16 spaces left on most Fates.
- **The other players' Fates don't matter until Act III.** In 40,000 campaigns with Medium in every seat, an A Fate's chances didn't depend on which Fates sat beside it. In Act III they did. Nearly all of that came from the Conspirator.

### The campaign cheat sheet

Medium plays these rules in campaigns, and so does Hard between its searches. With all of them, Medium wins 1.81 times a fair share at a table of Medium bots that play none of them. I measured each rule by dropping it alone, in 40,000 campaigns on 2026-12-10. **Worth** is how much of a fair share Medium loses without the rule. The noise on each is about ±0.02.

| Rule                                                                                                                                       | worth |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----: |
| Pick Fates by the list in "Which Fate to pick".                                                                                            |  0.32 |
| In each Act's setup, place a city before a starport, on the planet whose resource you want most, in the cluster with the fewest buildings. |  0.13 |
| Upgrade your Flagship whenever you can, with a city before a starport.                                                                     |  0.06 |
| Stay in the Empire. Leaving whenever you can costs this much.                                                                              |  0.04 |
| When the Council resolves, resolve its edicts, not its crises.                                                                             |  0.04 |
| When you govern, enforce the Policy in place. Don't change it.                                                                             |  0.04 |

- **A Favor is worth little among bots.** I copied campaigns at the start of a chapter in Act I or II. In one copy a Rival gave a seat a Favor. Both copies played on with Medium in every seat. The Favor gained 0.3 points of campaign wins (±0.4, 29,843 campaigns). Giving a Rival a resource cost 0.7 points (±0.7). Trading a resource for a Favor cost the same. Bots rarely call Summits, so they seldom cash a Favor in. At a table of people, a Favor likely buys more (see the known gaps).
- **As the Founder, leave the Empire in Act I's first chapter or not at all.** At 3 and 4 players, leaving early completes the objective and costs no wins among bots. At 2 players, stay (see the Founder below).

### What completing a Fate is worth

Players who complete their objective win more often. But they were often ahead already, so that comparison overstates what completing is worth. Instead, I copied campaigns at the end of Act I or II. In one copy I completed one seat's objective. In the other I failed it, with its spaces left. Both copies played on to the campaign's end, with Medium in every seat. The difference in that seat's wins is what completing is worth. That's 40,000 campaigns at 2, 3 and 4 players in turn, on 2026-12-09.

| Fate      | campaigns | wins, done | wins, failed | worth | Fate           | campaigns | wins, done | wins, failed | worth |
| --------- | --------: | ---------: | -----------: | ----: | -------------- | --------: | ---------: | -----------: | ----: |
| Caretaker |     2,469 |        40% |          36% |  +4.0 | Hegemon        |     2,865 |        49% |          30% | +19.3 | 0%   |
| Partisan  |     2,439 |        41% |          37% |  +4.0 | Pirate         |       673 |        35% |          26% |  +8.2 | 0.1% |
| Magnate   |     2,537 |        45% |          41% |  +3.4 | Blight Speaker |     3,547 |        43% |          36% |  +6.8 | 0%   |
| Believer  |     2,588 |        40% |          38% |  +2.5 | Warden         |     4,197 |        44% |          39% |  +4.9 | 0.1% |
| Admiral   |     2,493 |        36% |          35% |  +1.4 | Peacekeeper    |     2,175 |        33% |          34% |  -0.2 | 0%   |
| Steward   |     2,467 |        32% |          30% |  +1.1 | Pacifist       |     4,819 |        34% |          36% |  -1.7 | —    |
| Advocate  |     2,489 |        38% |          38% |  -0.1 | Pathfinder     |     1,428 |        26% |          28% |  -2.1 | 0%   |
| Founder   |     2,518 |        35% |          36% |  -1.5 |                |           |            |              |       | 0%   |

- **Worth** is in points of campaign wins. The noise is about ±2.6 points for an A Fate. For a B Fate it's ±1.8 to ±4.9.
- **Completing an A Fate is worth little.** Every A Fate's worth is within the noise. Failing still costs a Power for each space left, and these seats failed with 5 to 16 spaces left. Act I's Power barely decides the campaign.
- **Completing the Hegemon is worth 19 points.** No other Fate comes close. The Pirate, the Blight Speaker and the Warden are worth 5 to 8. The Peacekeeper, the Pacifist and the Pathfinder are worth nothing.
- **After a failed B Fate, the bots did best with the Conspirator.** Its holder won 61% to 66% of campaigns. The other C Fates' holders won 12% to 35%. Bots guess Conspiracies only by the ambition's leader when each went down, so expect less at a table of people (see the Conspirator below).
- **Under Hard, completing is worth almost nothing among bots.** I made the same copies with Hard playing the seat after the copy, against Medium, on 2026-12-10. The A Fates pooled were worth +1.0 (±4.3, 400 campaigns). The Hegemon was worth +4.2 (±4.1, 239 campaigns). The Planet Breaker was worth -0.4 (±5.7, 255 campaigns). Hard won 84% to 97% of these campaigns whether it completed or not. Wins that high leave little room for any worth to show.

### With Hard in every seat

The tables below seat Hard against Medium. Strong players face strong Rivals, so I also played 3,000 campaigns with Hard in every seat, at 2, 3 and 4 players in turn, on 2026-12-09. Each Fate below was held in 242 to 2,236 of them. A fair share of wins is 33% here, averaged over the seats. **Done** is how often the holder completed that Act's objective. **Wins** is how often the holder won the campaign.

| A Fate    | done | wins | B Fate         | done | wins | C Fate      | done | wins |
| --------- | ---: | ---: | -------------- | ---: | ---: | ----------- | ---: | ---: |
| Magnate   |   0% |  35% | Hegemon        |  90% |  52% | Conspirator |  52% |  53% | 0%   |
| Steward   |  11% |  35% | Pathfinder     |  23% |  39% | Overlord    |  30% |  36% | —    |
| Believer  |   4% |  34% | Pirate         |   6% |  36% | Guardian    |  28% |  32% | 0.1% |
| Partisan  |  11% |  33% | Warden         |  42% |  31% | Naturalist  |   5% |  17% | 0.1% |
| Advocate  |   2% |  32% | Pacifist       |   7% |  29% | Redeemer    |  11% |  16% | 0%   |
| Caretaker |  16% |  32% | Blight Speaker |  22% |  28% | Judge       |   2% |  15% | 0%   |
| Founder   |   0% |  30% | Peacekeeper    |   1% |  28% | Gate Wraith |   2% |  14% | 0%   |

- **The A Fates still barely differ.** Their holders won 30% to 35% of campaigns. Hard completes them rarely, and that's the right play: completing an A Fate is worth little (see above).
- **The Hegemon is the B Fate to take at a strong table.** It completed Act II 90% of the time and won 52% of its campaigns. A kept Hegemon won 52% of all campaigns it reached Act III in (1,007).
- **The Conspirator still leads Act III among bots.** It won 53% of its campaigns. The next best C Fate won 36%. Bots guess Conspiracies only by the ambition's leader when each went down, so expect less at a table of people.
- **Strong Rivals cut every other Fate's completion.** With the same Hard against Medium, the Blight Speaker completed 48% and the Warden 51%. Here they completed 22% and 42%. The Pathfinder fell from 29% to 23%. The Pacifist fell from 12% to 7%.
- The Founder's 0% comes from staying in the Empire. The Founder advances only as an Outlaw, and the online Hard never leaves. Medium leaves in chapter 1 at 3 and 4 players, which costs it no wins (see the Founder below).
- Nobody held the Admiral, the Planet Breaker or the Survivalist. The Hard in this table picked by an older list, which put each of them last in its Act. So on 2026-12-10 I gave one seat each of them, with Hard in every seat. The Admiral won 37% and never completed (100 campaigns). The Planet Breaker won 38% and never completed (118 campaigns). Most ended Act II with 1 of its 6 Fragments. The Survivalist won 37% and completed 33% (95 campaigns). All three won about a fair share, within ±10 points.

### Which Fate to pick

You pick from 2 Fates three times: at the start, after Act I and after Act II. Pick the one higher on this list. After Acts I and II you may also keep a Fate you completed. I copied campaigns at each pick, gave one copy each Fate offered, and played both on to the end with Medium in every seat. **Edge** is how many points of campaign wins a Fate gains over the average Fate offered beside it. That's 80,000 campaigns on 2026-12-09, about 6,000 picks of each Fate (±0.8 points). Medium and Hard both pick by this list.

| A Fate    | edge | B Fate         | edge | C Fate              |  edge |
| --------- | ---: | -------------- | ---: | ------------------- | ----: |
| Magnate   | +2.8 | Hegemon        | +4.4 | Conspirator         | +13.0 |
| Believer  | +0.9 | keep Caretaker | +2.9 | keep Hegemon        | +10.7 |
| Partisan  | +0.6 | Warden         | +2.8 | keep Warden         |  +7.9 |
| Advocate  | +0.1 | Blight Speaker | +1.8 | keep Blight Speaker |  +5.3 |
| Founder   | −0.5 | keep Steward   | +1.5 | keep Pathfinder     |  +3.0 |
| Admiral   | −0.6 | Pacifist       | +0.6 | Judge               |  −0.3 |
| Caretaker | −1.5 | keep Partisan  | +0.1 | keep Pacifist       |  −1.2 |
| Steward   | −1.9 | Peacekeeper    | −0.3 | Guardian            |  −1.3 |
|           |      | Pathfinder     | −2.6 | Overlord            |  −2.2 |
|           |      | Planet Breaker | −3.2 | Naturalist          |  −2.3 |
|           |      | Pirate         | −4.1 | Gate Wraith         |  −2.9 |
|           |      |                |      | Redeemer            |  −3.8 |
|           |      |                |      | Survivalist         |  −6.0 |

- **The A Fates barely differ.** Only the Magnate and the Steward stand out from the noise. Pick the one whose objective suits the map.
- **Take the Hegemon after Act I.** It gains the most, and most after the Admiral (+6), the Steward, the Believer and the Caretaker (+5).
- **After Act I, keep a completed A Fate over the Planet Breaker, the Pirate or the Pathfinder. Switch to the Hegemon.** That held for every A Fate the bots complete often. Keeping lost 15 to 32 points of wins against the Hegemon. It gained 8 to 22 points against the other three. The Founder is the exception: keeping it lost to every B Fate but the Pathfinder, by 12.5 points on average. These come from forking each completed Fate's pick on the same dice, keep or switch (300 to 1,600 forks a Fate).
- **After Act II, keep a completed Hegemon, Warden or Blight Speaker.** Keeping one beats every new C Fate but the Conspirator. Among bots, the Conspirator beats even those. Bots guess its Conspiracies only by the ambition's leader when each went down (see the Conspirator below).
- **The player count moves the C Fates most.** The Conspirator's edge is +9.3 at 2 players and +17.0 at 4. The Overlord's is +0.5 at 2 players and −4.4 at 4.
- **The Survivalist gains least.** It does worst after the Hegemon (−16) and the Pathfinder (−13). The Survivalist wins least for Medium, but Hard completed it as often as any C Fate but the Conspirator. Pick it only if you'll play for it.

### Act I: the A Fates

| Fate      | Hard: campaigns | done | left | wins | Medium: done | left | People: done | wins | Hard everywhere: fate-won |
| --------- | --------------: | ---: | ---: | ---: | -----------: | ---: | -----------: | ---: | ------------------------: |
| Caretaker |             240 |  32% |  6.5 |  84% |          10% |  8.9 |          43% |  24% |                        0% |
| Steward   |             240 |  29% |  9.1 |  85% |           4% | 13.6 |          42% |  36% |                         — |
| Partisan  |             240 |  24% |  3.3 |  87% |           6% |  5.0 |          48% |  28% |                      0.1% |
| Believer  |             240 |  16% |  3.9 |  88% |           0% |  7.4 |          24% |  30% |                      0.1% |
| Advocate  |             240 |   7% | 10.4 |  88% |           0% | 15.2 |          62% |  23% |                        0% |
| Magnate   |             240 |   0% | 10.0 |  83% |           0% | 10.0 |          40% |  27% |                        0% |
| Admiral   |             240 |   0% | 11.8 |  89% |            — |    — |          27% |  28% |                        0% |
| Founder   |             240 |   0% | 16.0 |  84% |           0% | 15.6 |          37% |  33% |                        0% |

- **Founder.** Leave the Empire in the first chapter of Act I, or not at all. You advance only as an Outlaw: 3 for each ambition you win and 1 for each system you control at a chapter's end. Parade Fleets lets you leave the Empire when you declare. An early Outlaw has the whole Act to collect spaces. A late one completes almost nothing. I copied campaigns at a moment the Founder could leave, with Medium in every seat: one copy left and one stayed, on the same dice. Leaving in chapter 1 completed the objective 27 to 51 points more often than staying. Leaving in chapter 2 or 3 completed it 0 to 8 points more (4,437 pairs). At 3 and 4 players, leaving in chapter 1 costs no wins among bots. A Medium Founder that left only then won 0.99× a fair share, and one that never left won 1.02× (±0.06, 2,000 campaigns each). The early leaver completed Act I 27% of the time at 3 players and 18% at 4. People complete it 37% of the time. At 2 players, stay among bots. Leaving there completed it 48% of the time and cut wins from 51% to 44% (666 campaigns each). People's numbers have no 2-player campaigns. Against Rivals who play only the base game's rules, leaving costs wins even in chapter 1: 1.62× a fair share, against 1.83× for staying. Once you're an Outlaw, spread out: make the move that adds a system to your control. The Fate-player doing that completed it 29% of the time instead of 12%. Its wins went from 32.6% to 30.6% (4,000 campaigns each). The Hard in this table never leaves. It ended Act I 16 spaces short and still won 84% of campaigns.
- **Steward.** Win ambitions as First Regent. Securing the Imperial Council makes a Regent First Regent, so guard it. Secure it whenever you can. Influence it while a Rival has as many agents there as you. Medium playing that way completed it 14.9% of the time instead of 6.3%, with 8.9 spaces left instead of 13.0. Its wins didn't change (20,000 campaigns each).
- **Advocate.** While you hold Guild Overseers, use Guild cards that discard themselves (3 each) and Recover with Guild Investigators (2 each). A card whose Prelude discards it may be discarded with no effect, and that still advances 3. So Recover whenever you can, discard those cards whenever you can, secure Guild cards and use their Preludes. Medium playing that way completed it 12.0% of the time instead of 0.1%, with 9.1 spaces left instead of 15.0. Its wins didn't change (20,000 campaigns each). Guild Overseers still blocked 29% of its Preludes: it allows them only while you're first or second in a declared ambition. Influence Guild cards instead of taxing, on the card where your agents are closest to a Rival's most. Securing them is what feeds the discards and the Recovers. The Fate-player doing that completed it 24% of the time instead of 15%. Its wins went from 36.4% to 38.8% (4,000 campaigns each).
- **Partisan.** Take the initiative (1 each time), and win ambitions without that resource's Outrage (2 each). Even Medium ends close. Keeping the initiative earns nothing. So when you'd lead without declaring, lead your lowest card, let a Rival surpass, and take it back. When you follow, surpass with the lowest card that beats the round's best. Medium doing both completed it 7.5% of the time instead of 6.0%, and won as often (20,000 campaigns each). Don't seize with Partisan Seizing: its Outrage blocks your ambitions. Medium seizing whenever it could completed it 4.8% of the time and won 33.9% instead of 38.2%. Pass your first leads of a chapter while you hold 5 cards or more and nobody has passed. Passing hands the initiative to the next player, and you advance again when you take it back. The Fate-player doing that completed it 20.5% of the time instead of 11.6%. Its wins went from 36.1% to 35.1% (6,000 campaigns each).
- **Caretaker.** Golems. You advance 2 per Golem you hold when you win an ambition, and 2 whenever anyone spends one. You take a Golem with Awaken, an Influence action at a gate you control. So send ships to the gates with Golems, Awaken there, and spend each Golem you hold. Medium playing that way completed it 20% of the time instead of 0%, with 7.1 spaces left instead of 18. It won 1.70× a fair share instead of 1.65× (6,000 campaigns).
- **Believer.** Win ambitions. You advance by the pips on the Faithful stack's top card, or 10 once it's empty. The stack starts with a 1-pip card on top, and each Teach takes one card off. Teach whenever you can, so each ambition you win is worth more. Hard teaching whenever it could completed it 28% of the time instead of 3%, and ended with 3.0 spaces left instead of 5.5 (240 campaigns). Its wins didn't change.
- **Magnate.** Summits. You advance 2 for each Favor or resource a Rival gives you, and 2 for each export of 3 resources. Both happen only in a Summit. You call one only when you secure the Imperial Council or an Event lets you. That's about 1.5 Summits an Act. Call every Summit you can, and export in it. Medium doing that ended with 8.3 spaces left instead of 10.0, and won 39.9% of campaigns instead of 40.8% (20,000 campaigns each). Hard did that and ended Act I with 7.7 spaces left instead of 10. That saved about 2 Power and cost no wins (240 campaigns). Finishing it takes Rivals who give you Favors and resources. Bots rarely do. Medium offering each Rival a resource for a Favor completed it 3% of the time (6,000 campaigns). Proposing trades that played out well for both seats left 8.3 spaces and completed it 0.1% of the time (6,000 campaigns). People completed it 40% of the time.
- **Admiral.** As a Regent, Imperial ships placed while you win an ambition, and Trophies from battles with attacking Imperial ships. Attacking with Imperial ships whenever Medium could cut only 0.6 spaces and cost 0.09× of its wins (6,000 campaigns). The ships come from Use Imperial Foundries, which replaces a Loyal ship at each of your starports. Its Edicts resolve only on an Event or the Council. The bots build no starports in setup. With a starport and the Foundries whenever it was winning, Medium still ended with 12.2 spaces left.

### Act II: the B Fates

A failed A Fate picks one of these. Hard picks the Pacifist, the Warden and the Blight Speaker most often.

| Fate           | Hard: campaigns | done | left | wins | Medium: done | left | People: done | wins | Hard everywhere: fate-won |
| -------------- | --------------: | ---: | ---: | ---: | -----------: | ---: | -----------: | ---: | ------------------------: |
| Hegemon        |              59 |  98% |  0.1 |  92% |          49% |  2.1 |          31% |  31% |                       48% |
| Warden         |              59 |  51% |  4.4 |  86% |          14% |  8.0 |          33% |  24% |                        6% |
| Blight Speaker |              67 |  48% |  3.5 |  73% |           7% | 10.4 |          26% |  24% |                        5% |
| Pathfinder     |              55 |  29% |  5.2 |  94% |          22% |  5.8 |          48% |  24% |                       10% |
| Pacifist       |              58 |  12% |  4.8 |  90% |          13% |  4.9 |          29% |  22% |                      0.6% |
| Pirate         |              49 |  10% | 12.5 |  86% |           3% | 14.2 |          25% |   8% |                         — |
| Peacekeeper    |              50 |   0% | 10.4 |  86% |           2% | 10.3 |          14% |  14% |                        0% |
| Planet Breaker |              49 |   0% | 10.6 |  90% |            — |    — |          28% |   7% |                        0% |

- **Blight Speaker.** Blight beside your ships when you win an ambition, and Blight you spawn with Spore Ships. Hard completes it about as often as the Warden, and less often only than the Hegemon. People completed it less often than most. Three quarters of Hard's progress came from winning ambitions beside Blight (240 campaigns). The rest came from Spore Ships.
- **Warden.** Seats you control (2 each) and cities in your Fiefs. You control a Seat when you control its system. You don't need to be its Lord.
- **Pirate.** Resources in your Hoard, and types you hold more of than each Rival.
- **Peacekeeper.** Weapons held and Weapons planets controlled.
- **Pathfinder.** Clues, then the Portal (8). Each Clue rules planets in or out. A Check says the Portal shares the Clue's cluster or its symbol. An X says it shares neither. Fly the Flagship to the nearest planet the Clues still allow, and uncover a Clue at every stop. Medium playing that way completed it 24% of the time instead of 1% (40,000 campaigns), with no change in wins.
- **Pacifist.** No Trophies (2 a chapter) and no Captives (1), and Psionics spent while Empath is declared. Walk your Witnesses to Psionic planets, control them, and flip them. Each flip puts a Psionic on Well of Empathy and lets you declare Empath. Then spend the Well's Psionic in your Preludes. Medium playing that way completed it 14% of the time instead of 0% (40,000 campaigns), with no change in wins. Loyal Empaths lets you spend any resource as Psionic, and those spends advance you too (Leder's card FAQ). So Loyal Empaths turns every resource into objective progress while Empath is declared. On HRF, any resource spent in a Prelude under Empath advances you, even without Loyal Empaths. That's easier than the card. With HRF's rule, Medium completed it 31% of the time instead of 14%.
- **Hegemon.** Banners on the map at a chapter's end, twice if you won an ambition. You need 14 over 3 chapter ends. Three Banners standing at each end, with an ambition won each chapter, makes 18. You plant a Banner where your Flagship sits on a planet with no Rival or Imperial ships and no Rival buildings. Blight doesn't stop you. Plant a Banner every time you can, and fly the Flagship to the nearest open planet when you can't. Fly it by Slipstream when you can, rather than with a move. Medium playing that way completed it 88% of the time, and won 1.57× a fair share (3,000 campaigns against Medium). Moving it without Slipstream completed it 37% of the time, for 1.20× a fair share. People completed it 31% of the time. Slipstream Drive is a free Prelude once a turn, and so is each Banner, so a Banner every turn is within the rules: the engine reads both cards as HRF does. Rivals who raided Banners didn't slow Medium's Hegemon (`HISTORY.md`). A table of people may hunt the Flagship harder.
- **Planet Breaker.** Hammer Fragments (1 each), then Break World (6). The Hammer comes only with all 6 Fragments. Completing the objective takes every Fragment and a broken world. You can complete it, but playing for it lost campaigns for both bots. The Void Chroniclers call the Admiral its best lead-in, since a Regent takes Fragments with Imperial ships. So I measured it after the Admiral. Medium with a plan completed it 11% of the time and held the Hammer in 27% of campaigns (20,000 campaigns). The plan sends the fewest ships that control a Fragment's planet, plays the suit its next step needs, and breaks a world once it holds the Hammer. Its holder won 20.8% of campaigns, where plain Medium won 26.7%. Rivals who never contested it didn't help: the plan's own pips are the limit, and most Hammers came only in the Act's last chapter. Hard with the same plan completed it 20% of the time and won 76%. Without the plan, Hard never completed it and won 86% (70 campaigns each, ±10 points). Take Fragments when they're on your way, and play for Power.

A kept A Fate goes on to its Act II objective. Hard completed the Believer's 81% of the time (16 campaigns), the Caretaker's 33% (24), the Advocate's 17% (6), the Steward's 3% (29) and the Partisan's 0% (27). The Believer's Act II advances by all the Power a won ambition gives, the city bonus included. The card says to count the bonus. A kept Magnate advances for each Monopoly it gains at an Edict and for each it holds at a chapter's end. Declare at every lead for Merchant League's 2 resources, take them of the type you're closest to monopolizing, and secure the Imperial Council once you hold more than half of a type. Medium playing that way completed it 7.3% of the time instead of 3.0%, with 6.9 spaces left instead of 7.5 (3,000 campaigns against Medium, about 600 kept). People completed it far more often.

### Act III: the C Fates

A failed B Fate picks one of these. All C Fates score at a chapter's end, and a completed one wins at once. Hard picks the Conspirator most often.

| Fate        | Hard: campaigns | done | left | wins | Medium: done | left | People: wins | Hard everywhere: fate-won |
| ----------- | --------------: | ---: | ---: | ---: | -----------: | ---: | -----------: | ------------------------: |
| Conspirator |              53 |  96% |  0.1 |  96% |          65% |  1.3 |          39% |                       35% |
| Guardian    |              52 |  60% |  3.4 |  81% |          10% |  9.6 |          13% |                       26% |
| Survivalist |              41 |  58% |  2.9 |  83% |            — |    — |          30% |                         — |
| Redeemer    |              40 |  45% |  3.3 |  80% |          13% |  5.7 |          20% |                       18% |
| Overlord    |              56 |  45% |  6.4 |  82% |           8% | 12.1 |          13% |                       36% |
| Naturalist  |              38 |  13% | 10.1 |  74% |           0% | 13.6 |          19% |                       18% |
| Gate Wraith |              46 |   6% | 13.7 |  78% |           0% | 17.7 |          12% |                       14% |
| Judge       |              52 |   0% |  4.8 |  79% |           0% |  5.0 |           9% |                       16% |

- **Conspirator.** Conspiracies on ambitions: each correct or unrevealed one scores. It's the strongest Fate among bots. Medium completes it 80% of the time. People won 39% of the campaigns where they picked it. That's the most of any C Fate, but only about 1.3 times a fair share. Bots make it easy: they guess a Conspiracy only when it could name the player who led its ambition alone when you placed it. With Medium holding the Conspirator against Medium Rivals that guess that way, it won 66.0% (8,000 campaigns). Against Rivals guessing the leader at the time of the guess, it won 75.2%. So place Conspiracies on players who won't keep the lead. Don't always name the leader, either. Against those Rivals, a Conspirator naming whoever was second won 69.6% when it did so a quarter of the time, and 73.5% half the time, up from 66.7% (8,000 campaigns each). Rivals who knew you bluff would guess less, so expect less of that gain at a table. Our engine also reveals a Conspiracy on a declared ambition that nobody qualified for, and counts it wrong. HRF leaves it face down, where it scores. A table that hunts Conspiracies cuts its lead, but not below the other C Fates. With Medium holding the Conspirator against Medium Rivals (20,000 campaigns each), it won 64.5% when Rivals never guessed. It won 72.4% when they guessed at random whenever they could, since each wrong guess advances it. It won 46.1% when they guessed only right, which no table can beat. A fair share there is about 36%, and the other C Fates won 21% to 26%. That last number, 1.3 times a fair share, matches people's. Scoring reveals only the Conspiracies on ambitions that scored. Each one still face down advances you 1. It stays to score again the next chapter. When you declare, you place a Conspiracy in place of a marker. That ambition doesn't score, and the Conspiracy stays hidden. So declare at every lead while you have Conspiracies left, with your lowest card. Medium playing that way completed it 80% of the time instead of 60%, and won 2.40× a fair share instead of 1.84× (3,000 campaigns against Medium). Securing a card can place more, in boxes with no marker. At 4 players the track starts at 6, so three hidden Conspiracies finish it in two chapters. A Rival removes one only by guessing its color right, after securing a Vox card or a card with your agents. A wrong guess advances you 1. The Void Chroniclers' [guide to the Conspirator](https://boardgamegeek.com/thread/3467021/a-void-chroniclers-guide-to-conspirator) gives the same advice from play: "flood the zone". Keep 2 or 3 Conspiracies on ambitions nobody declares, and use them as a cushion for riskier predictions. Hard's play agrees: 95% of its Conspiracies that scored sat on ambitions nobody declared (240 campaigns). Only 5% were correct predictions.
- **Guardian.** Win Tyrant or leave it undeclared for Material and Fuel Captives, and Edenguard for Material and Fuel planets.
- **Redeemer.** Win Keeper or leave it undeclared (3), and scrap Relics (2 each).
- **Overlord.** Resources and planets that match your Outrage.
- **Naturalist.** Win Blightkin or leave it undeclared for systems you hold with fresh Blight.
- **Gate Wraith.** Passages when you win an ambition, and Passages again while you hold the Twisted Passage. Each Passage counts every time you score, so break gates early. You break one by catapulting from a planet with a starport to its own cluster's gate. That uses up the starport. Hard breaking a gate whenever it could completed it 16% of the time instead of 11%, on 56 campaigns. That's within the noise.
- **Judge.** Ambitions tied for first place. You need 6 ties in 4 chapters. Hard managed about 1, and never completed it in 52 campaigns. It still won 79% of them, by Power. Our engine counts ties the way HRF does. Judge Sets Agenda lets you declare any ambition, for second place's Power. Use it on an undeclared ambition already tied for first, with the cheapest marker. Medium playing that way ended with 4.5 spaces left instead of 5.0. It won 25.6% of campaigns instead of 24.6% (60,000 campaigns). The Arbiter lets you give pieces away before scoring. Giving one whenever it made a tie cost Medium 2 points of wins.
- **Survivalist.** Captives or Bunkers when you win an ambition, and Blight Crises at Bunkers. Hard never picked it on its own. When it had to, it completed the objective about as often as the Guardian. Only the Conspirator did better.

A kept B Fate goes on to its Act III objective, and a kept A Fate too. Hard completed a kept B Fate's 75% (the Blight Speaker) to 100% (the Pirate) of the time, on 5 to 58 campaigns each. A completed one wins. No Peacekeeper reached Act III.

### Campaign Kit One

Campaign Kit One is Buried Giant's November 2026 print-and-play update to the Blighted Reach. It changes the core cards: titles, Summits, the Imperial Policies, the Council's timing and Guild Envoys Convene. It also tweaks about a dozen Fates. The simulator plays it behind an option, off by default. Everything above, and all of people's numbers, are on today's cards. `RULINGS.md` lists the kit readings nobody has confirmed yet.

These numbers compare the two rule sets with the Fate-player in every seat, 5,000 campaigns each, on 2026-12-15. A Fate held in fewer than about 300 seats tells you nothing. Otherwise a done rate is within 1 to 2.5 points. The kit's Fate-player has two steps of its own, for the Founder and the Pathfinder, described below.

Fates the kit changes:

| Fate        | Act | Done, today | Done, kit | Wins, today | Wins, kit |
| ----------- | --- | ----------: | --------: | ----------: | --------: |
| Admiral     | I   |        1.1% |      0.0% |       31.1% |     29.2% |
| Magnate     | I   |       40.5% |     49.1% |       35.8% |     35.4% |
| Magnate     | II  |        6.1% |      8.5% |       25.1% |     28.7% |
| Believer    | I   |        2.7% |      4.0% |       32.7% |     32.2% |
| Caretaker   | I   |       10.6% |     10.1% |       32.3% |     33.9% |
| Pathfinder  | II  |       35.7% |     29.0% |       20.0% |     18.4% |
| Hegemon     | II  |       83.3% |     79.7% |       51.2% |     50.9% |
| Peacekeeper | II  |        8.3% |      8.3% |       24.3% |     27.8% |
| Pacifist    | II  |       23.6% |     24.5% |       27.6% |     28.2% |
| Judge       | III |        4.8% |      6.5% |       14.7% |     14.8% |
| Steward     | I   |       25.2% |     75.1% |       35.2% |     35.5% |
| Steward     | II  |        8.0% |     15.4% |       32.2% |     31.7% |

- **Admiral.** The kit's new Act I objective is 20 spaces. The Fate-player never completes it, and it ends Act I with 15.9 spaces left. Ambitions give 2.6 spaces: it wins about 1 ambition as a Regent, with the Empire in 2.4 clusters. Trophies give 4.0. Placing Imperial ships gives almost nothing. Requisition Ships and the kit's Escalation both place them at Regents' starports, and bots build 0.05 starports a campaign. Building starports to place at didn't move the spaces left.
- **Magnate.** It gains the most: 9 points of Act I completion, with wins unchanged.
- **Pathfinder.** The kit makes Uncover an Influence action. Today's card makes it a free Prelude action. So the Pathfinder finds the Portal less often: on 1.67 spaces a campaign against 2.20. With its Flagship where it can uncover, the kit's Fate-player leads or follows for an Influence pip. That's worth about 4 points of completion. The Pathfinder still completes 7 points less often than on today's cards.
- **Hegemon.** Down 3.6 points, near the noise.
- **Peacekeeper.** Completion is the same: its Weapons held and Weapons planets controlled give the same spaces on both rule sets (1,600 campaigns each). Its wins rose 3.5 points, probably from the gate ships the kit has it place at Peace. That cause is unchecked.
- **Believer, Caretaker, Pacifist and Judge.** Within the noise, or close to it.
- **Steward.** The kit's Steward starts as First Regent. Its objective advances by the chapter's number each time it resolves Govern the Imperial Reach, and by the Power it scores as First Regent. It completes Act I three times as often, with the same wins. The Fate-player never picks the Steward on its own, since it ranks lowest in its list, so its rows come from 8,000 campaigns that dealt it to one seat.
- **Pirate.** The kit changes only its Act III, which the Fate-player reaches too rarely to measure.

Fates with no tweak, which the kit's core changes moved:

| Fate        | Act | Done, today | Done, kit | Wins, today | Wins, kit |
| ----------- | --- | ----------: | --------: | ----------: | --------: |
| Founder     | I   |       28.8% |     35.2% |       30.4% |     31.7% |
| Advocate    | I   |       35.0% |     27.9% |       34.2% |     34.2% |
| Warden      | II  |       42.9% |     47.6% |       34.9% |     34.3% |
| Warden      | III |       39.1% |     43.0% |       39.1% |     43.0% |
| Conspirator | III |       62.6% |     58.8% |       63.2% |     60.1% |
| Partisan    | II  |       14.9% |     13.2% |       27.6% |     23.6% |

- **Founder.** Under the kit, a Regent becomes an Outlaw only by declaring an ambition and placing an Outlaw title on the card. So leave in Act I's second chapter as well as the first. Leaving only in the first, the Founder completes 23.9% of the time. Leaving in both, it completes 35.2%, more than on today's cards, with the same wins.
- **Advocate.** Guild Envoys Convene now buries unagented Guild cards at every Council, at every player count. That costs the Advocate most of its 7 points. With the burying turned off, it completed 37.4% (3,000 campaigns). Guarding those Guild cards with agents didn't help.
- **Warden.** It gains 4 to 5 points in Acts II and III. Its Seats and Fiefs give the same spaces on both rule sets (1,600 campaigns each), so the cause is still unknown.
- **Conspirator.** It loses 4 points. Its Conspiracies land and survive at the same rates on both rule sets, so the cause is still unknown.
- **Partisan.** It loses 4 points of wins in Act II, on about 400 seats, near the noise.

## How the bots compare

The bots online at arcs.visnup.com are meant to be good company: challenging, interesting and fun to play against. Hard also plays the campaigns behind this guide.

One player against the league (80,000 games each, ±0.3 points). The online Hard searches its options as it plays. That makes it slow, and I measured it on only 2,000 games (±1.3 points at most):

| player                    | 4 players (fair 25%) | 3 players (fair 33.3%) | 2 players (fair 50%) |
| ------------------------- | -------------------: | ---------------------: | -------------------: |
| Hard, online, with search |                91.0% |                  97.4% |                99.2% |
| Hard, without search      |                67.1% |                  80.8% |                92.2% |
| Medium                    |                43.0% |                  56.7% |                70.7% |
| Medium's first version    |                 9.3% |                  12.5% |                26.1% |

Medium wins 99.9% of 4-player games against random players, and all of them at 2 and 3 players (10,000 games each). At a table of Hard bots with card play only, Hard with action round 1 wins 35.1%, 48.8% and 68.5% at 4, 3 and 2 players. At a table of those, Hard with action round 2 wins 33.7%, 44.2% and 64.3%. At a table of those, today's Hard wins 27.1%, 35.4% and 53.5% (20,000 games).

## Appendix: under the hood

### How the simulator reads the rules

`src/game.ts` plays the base game by Buried Giant's rules library, with all 31 base Court cards. `src/game.test.ts` checks the rules and each Court card. Where the rules or the components leave something open, `RULINGS.md` lists the simulator's readings. A game among Medium bots takes about 1.3 ms on one core at 4 players.

### Medium's rules, and where they came from

#### Versions

Each version is the default after a round of changes, played in one seat against the league: a default from every version, in turn, in the other seats. A fair share is 25%, 33.3% and 50% at 4, 3 and 2 players, and the noise is about ±0.3 points (80,000 games each, `scripts/sim.ts --field league`).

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

Round 5's new numbers took only 1.3% of the trees' gain. Round 7 gained for Hard alone, but under search it lost: 47.3%, 53.4% and 68.2% against a Hard field, where the online Hard with round 3 wins 47.9%, 56.7% and 70.2% (2,000 games each, ±2.2). The search already sees what the longer labels teach, and a new model only reshuffles which 8 options it races. So round 3 stays.

A Guild card's worth comes from `scripts/gift.ts`: it gives a card to a random seat at a chapter's start, against the card out of the game, with Hard in every seat. Over 200,000 games of 4, a Guild card is worth 1.1 to 4.1 Power by the game's end, about 2.3 on average.

#### Search

`src/search.ts` plays Hard's top options out on redeals of the hidden cards to the end of the chapter, with Medium playing on, and takes the best Power margin. Against a Hard field (1,000 or 2,000 games each):

| player                               | 4 players | 3 players | 2 players |
| ------------------------------------ | --------: | --------: | --------: |
| Hard                                 |     23.9% |     32.7% |     49.2% |
| top 2 on 16 redeals                  |     31.7% |     43.4% |     57.8% |
| top 3 on 32 redeals                  |     37.9% |     48.3% |     65.3% |
| top 5, racing up to 64               |     40.3% |     49.9% |     68.9% |
| that, keeping the model's pick       |     42.9% |     54.8% |     68.1% |
| the online Hard: that with the top 8 |     47.9% |     55.5% |     72.0% |

The race plays options 8 redeals at a time and drops one once it's 2 standard errors behind the leader. The model's pick wins if it's still in the race at the end. Against the league, the online Hard wins 91.0%, 97.4% and 99.2% at 4, 3 and 2 players (2,000 games each).

These lost or tied: searching card plays too, playouts to the game's end, Hard playing on in the playouts in place of Medium, the top 12 or every candidate, a win worth 30 instead of 10, scoring against the Rivals' mean Power, Guild cards held worth 2 or 4 Power at the playout's end, and playing Court decisions a chapter further. A model fit to the search's own playouts gained 1.5 points for Hard alone and lost 3.4 under search.
