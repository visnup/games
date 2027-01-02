# Rulings

These are the engine's readings where the rules or the components leave something open. Each list says whether the user confirmed it.

## The base game

The user confirmed all of these on 2026-12-04.

- Adjacency: systems sharing a thin border are adjacent (rule 4.3.2). In each cluster the planets form a chain, `c.1`–`c.2`–`c.3`, so `c.1` and `c.3` aren't adjacent. Neighboring clusters' planets share a thin border only at 2.3–3.1 and 5.3–6.1, which the FAQ confirms. Thick cracks separate clusters 1|2, 3|4, 4|5 and 6|1.
- A resource fills the leftmost empty open slot. A city returning to the board moves resources out of the slots it covers, into the leftmost empty ones. After every gain, and any discards it forces, the player arranges their resources (`arrange`), as rule 9.2.1 allows. The options fill the slots that cost a raid the most keys first, since an empty slot can't be raided. Options that only swap resources between slots of equal cost count as one. The user asked for this on 2026-12-05. For a bot, that's the whole list. A person gets every other layout too, since 2026-12-31, whenever there are two that differ in raid cost. When none differ, the engine places the resources and doesn't ask: the user ruled on 2027-01-01 not to bother people with the extra decisions.
- A path marker over an out-of-play cluster joins the gates on either side of it. Over two out-of-play clusters side by side, the path joins the gates on either side of both.
- Pips by card, and the dice faces, come from arcs-ttpg's textures and dice templates.
- Surpassing with a 7 always seizes the initiative when nobody has seized it yet.
- Every Loyal ship in the battle system attacks, fresh or damaged.
- With no agent in supply, Outrage covers its slot with a placeholder (`owed`). The next agent to enter the supply replaces it, before the next decision (`settle`). Clearing Outrage clears placeholders first.
- A catapult stops after 30 hops, so a random player can't bounce forever.
- When the Court deck runs out, the Court row stays short.

The user confirmed all the Court card readings on 2026-12-04:

- Populist Demands declares without the zero marker.
- Skirmishers may reroll any skirmish dice, hits too.
- Elder Broker's Trade needs both halves: a resource of the city's type to take, and one of yours the Rival lacks to give. Trade is neither a tax nor a steal (the user ruled 2026-12-28, in place of a ruling of 2026-12-04). So a player can tax the city too, in either order, and Trade there again. The Truce Law doesn't stop a Trade between Regents at Imperial ships. The FAQ on rule 5.2.2 counts a new action as the standard one only when it contains it.
- A Union leaves its owner's Guild cards while it waits by a played card. Nobody can steal it then, and it counts for no ambition.
- A Cartel's supply goes with the card when someone steals it. Nobody can steal from the supply itself (FAQ, rule 23.1.12).
- A 2-player mulligan draws the top 6 of the action discard pile, then puts the old hand on the bottom. In the base game's Chapter 1, the pile is then shuffled (the user's ruling, 2026-12-28). Setup shuffles after the mulligan (3.1.2.6), and later chapters shuffle before it (6.2.4). The campaign's setup doesn't shuffle the pile (3.2.2.11).
- Farseers looks at one Rival's hand, picked first. Then the swap is one choice: a card to give and a card to take (the user's ruling, 2026-12-26). The look comes even when your own hand is empty. Only the swap needs a card to give (23.1.29). With the Rival's hand empty there's nothing to see.
- Mining and Shipping Interest gain as many as the player picks, up to their empty slots. They steal what the supply lacks, from the Rivals the player picks. Those steals are one steal, so Keeper's Trust is checked once, before the gain (the designer, LederCards/cards#186: "you can mass-steal before Keeper's Trust kicks in"). In a raid each steal is its own.
- Outrage Spreads provokes Outrage without ransacking. The player taking the turn picks the order (22.1.2, the user's ruling 2026-12-16). The engine uses turn order as a simplification. The order changes only when Sycophants triggers.
- Pressgang may return a Captive for nothing. The rules forbid gaining from an empty supply, but nothing forbids the return.
- Abduct needs a card with at least 1 Rival agent. Abduct on an empty card captures nothing, which is the same as leaving the pip unused.

## Five players

Five players follow the Beyond the Reach print-and-play's fifth-player kit: all 28 action cards, a 5-card deal plus each player's Mandate (`MANDATE` in `cards.ts`), 27 Power to win, and markers that pay a third place. The user ruled on 2026-12-14:

- A Mandate that leads gets 1 pip. A Mandate that pivots gets as many pips as the lead card.
- A Mandate may copy and may be discarded to seize. Its back names its owner, so it returns to them each chapter. Hard's redeals leave every Mandate where it is.
- The fifth color is pink.
- Players tied for a place each take the next place down, and nobody else takes it. Players tied for third get nothing (the user's ruling, 2026-12-28). After a tie for first, the next player takes third. No text covers third place in a tie: 6.2.1.1 knows only two places. The designer wrote that the markers "help compensate for the fact that ties are going to be more common" (Kickstarter update 7, 2026-04-20).
- The Court row stays at 4 cards (the user's ruling, 2026-12-29). The rules give 3 cards at 2 players and 4 at 3 or 4 (3.1.1.8: "Draw **3 cards (2 players)** or **4 cards (3–4 players)**"). No text gives a count for 5 players. The kit lists what changes, then says "That's it!"
- 5 Player Mix Up 2 prints a second "5C" on planet 6.2. It's 5B. Both the April kit and Kit Two print the typo.

Five-player readings from the texts, 2026-12-29. The user hasn't confirmed them:

- A Mandate that leads takes any action and may declare any ambition. The card prints "Any Action", and the "?" in its corner is the 7s' mark for any ambition.
- Any card may Surpass a Mandate lead. Among Surpassers the highest number takes the initiative, and a tie goes to the tied player nearest the leader clockwise. A following Mandate never Surpasses: it has no number to be "higher than the lead card" (5.2.2.1).

## Leaders & Lore

Leaders & Lore follows Leder's FAQ and errata, in `../../../buriedgiantstudios/cards/content/{faq,errata}/arcs/en-US.yml` (read at its 2026-11-16 commit):

- Attuned and Insatiable gain on a Copy or Pivot's tax or Nurture that a pip paid for. A tax of an empty stack still gains them.
- Tactical and Charismatic: the engine offers only a move or influence that leaves a legal battle or secure. The FAQ undoes any other. The Tactical move may catapult.
- Committed's 2 dice are mandatory.
- Sprinter Drives moves any group of the fresh ships that just moved, from a gate they were dropped in too. It catapults from a Loyal starport. It isn't recursive.
- Sprinter Drives follows a Catapult move from a Seeker or a Slipstream Drive: "When you **move** fresh Loyal ships". It also follows a gate the ships broke. F2203 says they "end their Catapult move", and Sprinter Drives comes "after all Catapult moves". It follows each of Passage Storms' moves too (the user ruled 2026-12-30). A judge had said no, since "Move" isn't bold there. But most cards that give a move don't bold it, like Tactical and Predictive Sensors, and that card's FAQ says you "take moves".
- Gate Stations: a gate city with no other city in its cluster has no type. Taxing it gains nothing but still takes a Captive. Destroying it Provokes no Outrage.
- A gate holds at most one starport and one city. Cloud Cities holds one per planet, and is offered even when a slot is free.
- Signal Breaker ignores a rolled intercept. Mirror Plating's added intercept still counts.
- Galactic Rifles ignores battle modifiers. So the Elder's Beloved doesn't stop its ransack.
- Prune swaps only buildings in a planet's slots.
- Nurture taxes only the player's own cities, even with Empath's Bond. The FAQ on rule 23.1.15: abilities for Loyal buildings "do not apply to buildings you are using 'like they are Loyal.'"

Readings of lore cards that meet. A judge that saw only the published texts ruled on each on 2026-12-24. The user hasn't confirmed them:

- A city or starport that replaced another is a new piece. So a city that Prune, Annex or a build put where a taxed one stood can be taxed this turn (rule 7.1.2: "You cannot tax a city more than once per turn." Rule 22.3.5: "return it and place another piece in its place."). A starport placed this turn can build a ship, even where one that built stood (rule 7.2.1: "Each starport can only build one ship per turn.").
- No ruling covers this one: when a system has two starports and one has built, the engine takes the one that leaves as the one that built.
- The attacker picks dice after Predictive Sensors' moves, with or without Railgun Arrays ("before the attacker collects dice").
- Cloud Cities: the player picks which slot's resource pays. The rest stay where they are (FAQ on 9.2.1: "Can I rearrange resources when I lose a resource? No, only when gaining.").
- Empath's Vision, Seeker Torpedoes, Skirmishers, Hunter Squads and Tricky: the attacker orders the ones that apply (rule 22.1.2). Its FAQ names "After rolling dice in battle: Skirmishers and Empath's Vision". Each card rerolls once. Two cards may reroll the same die.

Two readings from the rules, after a player's feedback on 2026-12-23:

- A payment asks which copy of a resource goes, when the copies cost a raid different keys (the user ruled 2026-12-28). The player can't rearrange after losing one. It covers Reach Congress, the Machine Mind, the Arbiter, Imperial Sponsor, Reconcile with the Outraged, Ceasefires' Weapon and Blight Fury's Psionics. Ceasefires asks before the action starts, so before any dice. Blight Fury asks before the fury resolves. Both also offer a copy on a card, like Arsenal Keepers' Weapons. The cheapest copy is listed first. It covers Evergreen Vaults and the Relics that Shatter the Relics scraps too.
- Starting resources go in the 2 leftmost slots "in the order shown", and nobody rearranges them. The FAQ on rule 3.1.2.4: "They always go in your two leftmost slots."
- Players see the setup card before they take a leader or lore card. Leaders & Lore replaces only the Starting Placement and Starting Resources steps, and the setup card comes before both.

The user confirmed these Leaders & Lore readings on 2026-12-07:

- Cryptic's agents on the Material and Fuel Outrage slots are Outrage of both.
- Railgun Arrays' hit comes before the attacker picks dice, as the card says. After the hit, the attacker picks dice for the ships left (`railgun` task).
- Galactic Rifles rolls at most 6 dice, since there are only 6 skirmish dice. Everything after the roll happens as in a battle (rule 7.7.2 on): a city it destroys Provokes Outrage and ransacks.
- Gate Ports captures on a Sprinter Drives move too. Sprinter Drives grants another move, and Gate Ports triggers on moves.
- A gate city destroyed Provokes Outrage of each of its types. It ransacks once, since it's one city.

The Leaders & Lore pack's cards follow these FAQ answers:

- Overseer: Ruthless works once a turn, on a tax or a build. The hit, its Outrage and its ransack come before the action again (7.7.4). The action again needs no pip, and it may yield nothing.
- Corsair: Tricky rerolls once.
- Noble: Connected triggers again on Populist Demands' declaration. No card drawn by Connected triggers on that declaration.
- Shaper: Mythic may place a Cartel's resource. The Shaper catapults from any gate, a gate with a Gate Ports starport too.
- Quartermaster: Resilient counts starports after the battle.
- Raider Exosuits sets no limit against a defender with no buildings anywhere. Against Pirate Fleet's boarding, the attacker uses one or the other.
- Rebel with Predictive Sensors moves at most 2 ships from each adjacent system. Predictive Sensors can't catapult.
- Force Beams ignores Disorganized and doesn't trigger Gate Ports. It moves into the Twisted Passage, not out of it.
- Upstart with Empath's Bond: "any" means non-Loyal. Callow still can't tax a city the Upstart doesn't control.
- Keeper's Trust counts a Cartel's resources. Keeper's Solidarity counts every resource held.
- Tycoon's Ambition works with no Material or Fuel. It discards none from a Cartel.
- Tyrant's Authority can't annex without a piece of that kind in the Loyal supply.
- Survival Overrides may destroy a Loyal ship with no target.

Readings of the pack. A judge that saw only the published texts ruled on each on 2026-12-16. The user hasn't confirmed them. An "Open" line names a question the texts leave open and the way the engine goes:

- Archivist: Learned draws 5 from the lore nobody laid out or drafted, the base box's and the pack's together (rule 2.3.6: "14 lore cards in the base game and 14 lore cards in the Leaders & Lore pack"). Learned draws from the lore deck. The unchosen cards of the setup row stay out of the pool (the user ruled 2026-12-17).
- Overseer: the tax again happens even when the hit destroyed the city (card FAQ: "When you destroy a city to tax, you first provoke outrage, then gain the resource from taxing."). A tax again of a destroyed Rival city takes a Captive (rule 7.1.1.3: "If you tax a Rival city, you also capture 1 agent of that Rival from their supply, even if you didn't gain the resource."). A tax again of a destroyed Loyal city takes none. A damaged Rival building the hit destroys goes as in battle: a Trophy, Outrage and a ransack. A build again places its ship even when the hit destroys the starport, as the tax again does: "take that action again with it" (the user ruled 2026-12-31, reversing their ruling of 2026-12-16 from rule 7.2.1's "at a Loyal starport"). No official source answers it. Players on Woodland Warriors' #arcs-rules said yes on 2024-06-12 and 2024-08-27. Haunt Roll Fail and open-arcs place the ship too.
- Nurture is a tax of a Loyal city (rules FAQ 5.2.2: "the Nurture action on Living Structures contains the Tax action"). So Ruthless and Mythic trigger on it, and Principled forbids it.
- Corsair: Tricky counts each type among the resources the Corsair has. A Cartel's supply counts (L21 FAQ: "A player has the resources on Cartel cards."). An empty Cartel adds no type.
- Agitator: Irregular replaces any rolled intercept, even with no fresh defending ship (rule 7.7.1.4.2: "If you rolled any number of intercept, the defender intercepts you"). It discards an unfrozen Weapon resource when there is one. A frozen Weapon counts for the hits and stays (rule 13.3.1).
- Noble: Influential's second influence can't be Execute or another new action (8.2, below). Proud holds for every ambition. Hegemon's Valuable still gives its Banner Power to a Noble who places nowhere: "Gain this Power even if you didn't gain Power from placing" (the user ruled 2026-12-16).
- Anarchist: Inspiring needs a Loyal ship there, fresh or damaged (Force Beams writes "fresh Loyal starport" where it means fresh). It taxes empty slots in a planet's printed slots only. A Rival city taxed under Inspiring takes a Captive. Taxing an empty slot gains the planet's resource (the user ruled 2026-12-16).
- Shaper: Mythic's resource comes from the board or from a Cartel, and the player picks which. No text orders them (card FAQ: "Yes, you can use resources from a Cartel card for Mythic."). The engine offers the Cartel's as a separate option. The placed resource leaves play and stays over the icon. Mythic doesn't trigger on Inspiring's empty-slot tax, since that taxes no city ("After you tax a city").
- Quartermaster: Resilient counts every starport in a system it controls, damaged ones too, whoever owns it. It ignores a Flagship's starports ("on the map").
- Predictive Sensors: one move from each adjacent system. Railgun Arrays' hit comes first. The attacker orders the two (rule 22.1.2), and the hit first never costs the attacker more. Its moves trigger Sprinter Drives (the Rebel's FAQ treats them as moves). The Sprinter move comes right after Sensors' move, before the attacker collects dice: Sensors says "move", and Sprinter triggers "When you **move** fresh Loyal ships" (the user ruled 2026-12-17).
- Force Beams: any number of any owner's ships, none included. The player who guides picks whether a Flagship is one of them. Survival Overrides and Force Beams act on players' and Imperial ships, not Blight (Blight isn't a ship). The Movement Law limits the Imperial ships a Regent guides (Josh Yearsley, LederCards/cards#123; the user took his answer 2026-12-28, in place of a ruling of 2026-12-17). Each Loyal ship in the Guide brings one, damaged ships and the Flagship included. Rivals' ships bring none. An Outlaw guides any number, since the law binds Regents. So does a Regent who ignores the law. One under Martial Law guides none.
- Raider Exosuits: "no defending buildings" means none of the defender's in the battle system (rule 7.7.1.2: "defending pieces").
- Empath's Vision: one reroll of any subset of the battle's dice, assault, skirmish and raid together (rule 7.7.1.4: a battle rolls once). The player picks each kind's dice, then the engine rerolls them all. It rerolls Galactic Rifles too.
- Empath's Bond taxes like a Loyal city only a Rival city the player doesn't control. A Rival city the player controls taxes as usual, with a Captive. The judge ruled that Empath's Bond removes the Captive there too. The engine disagrees: "like they are Loyal" only widens what's legal (rule 23.1.15 FAQ), and rule 7.1.1 already lets the player tax a Rival city they control. The user agreed on 2026-12-30. The engine offers one tax per city (rule 7.1.2).
- Warlord's Terror and Tyrant's Ego spend one Trophy or Captive per Prelude action. They're offered only when an influence or secure is possible. Terror isn't offered with no agent in supply: rule 22.3.1 limits pieces to the box (the user ruled 2026-12-17).
- Tycoon's Ambition: "before taking any other actions" means before any other Prelude action this turn. Declaring Tycoon and seizing the initiative aren't actions.
- Tycoon's Charm: one exchange per Material or Fuel held when it starts. A gain may match the resource discarded, even from an empty supply, since the discard returns first.
- Tyrant's Authority keeps a damaged building damaged (rule 22.3.5: "If the old piece was damaged, the new piece is placed damaged.").
- The campaign's lore deck holds all 28 lore cards, the base box's and the pack's (the user ruled 2026-12-16).

## The campaign

The campaign follows these rulings, from `rules/faq.yml` and the cards repo's `faq/arcs/en-US.yml` and `errata/arcs/en-US.yml` (read on 2026-12-07 at cards 9c23d34 and rules d9915d3). In the cards FAQ, each `faq:` block belongs to the `card:` line after it.

In the engine:

- "Like they are Loyal" means no control needed and, for a tax, no Captive (rule 23.1.15). Imperial Authority taxes that way.
- Securing the Council doesn't refill its place in the Court, and no attached card slides down. The Council never leaves the Court. It leaves only as a reminder (rule 16.3.3).
- Council Intrigue can flip a Council that's out of the Court. The Council returns to the Court and doesn't resolve that round.
- For an Imperial Demand, the First Regent alone picks which resource each Regent gives (rule 19.2).
- Objectives that advance at the end of a chapter advance after ambitions score (rule 6).
- An objective marker stops at 0 (rule 12.5.1).
- Free buildings past the supply are proxies (the Free States' Empty Supply rule). Any other replace does nothing when the supply is empty (rule 22.3.5).
- Song of Freedom frees only a city its securer controls. In its Crisis, a tie for the most Power goes to the tied player nearest the initiative in turn order.
- Diplomatic Fiasco counts agents after the card's own agents return.
- A Rival can force a resource off Merchant League by returning a Favor in the Call to Order. It costs 1 Favor: the resource has no raid cost (the user ruled 2026-12-16).
- Frozen resources count as resources you have (rule 13.3.1), so Merchant League's count for ambitions.
- Guild Overseers counts second place in an ambition worth 0 Power. It blocks Guild cards' Prelude actions and new actions. It doesn't block abilities like Galactic Bards'.
- The Partisan doesn't advance for keeping the initiative. No Outrage stops the Partisan advancing for Tyrant.
- Informants: with several cards tied for the highest number, the giver picks. A hand of only Event cards can't spy.
- The Admiral advances for agents taken as Trophies when a battle's destroyed city ransacks the Court. The Admiral doesn't advance for an undeclared ambition.
- The Raid Dice Limit allows raid dice against the Empire and the Blight, since neither has a Loyal building on the map (rule 7.7.1). Their keys find nothing to steal.
- Golems aren't resources. Nobody trades them in a Summit in Act I. A raid can take them. The Hearth always has room, so a Rival's spent Golem can always go to the Hearth's holder. The Warrior Golem doesn't override the Truce Law.
- Spreading the Faith (errata): attach first, then scrap. No attach, no scrap.
- Destroying a Free city Provokes Outrage. Its ransack takes nothing, since a ransack secures cards with the defender's agents and the Free States have none.
- Dealmakers: the Court refills after the Rival secures, before the Bargain's influence and secure.
- Ancient Holdings' slot holds a Golem.
- Taking a Golem needs no empty slot. With none, it bumps a resource, and the taker discards (rule 9.2.1). That covers raids, Transfer Golem, Stone-Speakers and the Unstable cards' When Secured.
- Ancient Holdings transfers like other lore, with its resource or Golem (card FAQ, Knowledge Set Free).
- The Magnate's exception tracks pieces (`lent`): a Rival giving back a piece the Magnate gave them this Summit advances nothing.
- Stone-Speakers rolls the event die. Its Court Crises reroll both dice, since that roll wasn't for an Event card (rules, Court Crises).
- A protected Guild card has `keys: 0`, and no raid or steal takes it (rules, Protected Guild Cards). Guild Struggle's Crisis, Guilds Withdraw, Call to Pilgrimage and Transfer Guild Support can't move one either. A player with no other Guild card gives or buries nothing. Rule 13.1.1: "Protected Guild cards cannot be removed from the holder's play area". The rules FAQ on 17.2.1.4 says you can't give one away, even by agreement.
- An attached Vox card resolves its When Secured when its card is secured (rules, Attaching Cards). A Crisis that buries or discards a card with an attached card slides the attached card down with the card's agents, and no card is drawn (13.2.4: "If a card is removed from the Court in any way and it has an attached card, refill the Court by sliding down the attached card. Place all agents from the removed card onto the previously attached card."). Breaking Worlds returns its agents, and Sate and Feast Day scrap theirs, because their own text says so. The attached card still slides down for them, with no agents.
- Players choose Fates secretly and reveal them together (`picked`).
- Act II setup tucks Partisan Seizing (03) under the map, so a later switch of Fate keeps the Outrage (card FAQ, Partisan Seizing).
- Command Chaos and Plot to Kidnap attach their card from a player, the card play area or the Court row, as a Court card or an attached card. The card FAQ rules out the discard pile and the Court deck. No text excludes the Court row. A Court card that leaves the row slides its attached card down with its agents (13.2.4).
- Counting covers everything in the play area (rules, Resources: Counting). Honor Guard's Weapons and Rebuke of the Keepers' Relics count the Hoard, Vault, Arsenal, Well, Cartels, Monopolies, Merchant League and the Trust.
- The Young Light never sits beside a card with a Union. A Union sits only by a face-up card of its suit, and a Faithful card is "a new suit" (F813). A card takes one Union (card errata on the Unions).
- Book of Liberation's "cannot harm" covers every harm: battles, the Warrior Golem and Break World. Breaking Gates isn't harm (F2203: "This does not count as harm"). So a Free building on the gate returns as normal, and a Free or Member's starport may still be the one that returns.
- Disgrace: harming any Free building ends a membership (card errata). So does choosing the Free States as defender, even with no hits (card FAQ). That choice resolves after hits and before raids.
- The Armistice scatters its agents in When Secured, onto cards already in the Court, before the refill (rules, Secure).
- Banners are harmed and repaired like buildings (F1003). A destroyed Banner is a Trophy (`tattered`, `spoils`). Breaking Worlds puts Bunkers and Banners on its card (card FAQ).
- Break World harms every building on the planet with no hits. Its buildings go on the card, not to Trophies, and nobody ransacks (card errata).
- Witnesses the Pacifist controls may ride along with any move of their Loyal ships, Catapults included (card FAQ). They may ride along with Imperial ships alone too, by the user's ruling of 2026-12-29: F1402 says "ships", and no text asks for a Loyal one. Control counts before the ships leave. The Pacifist chooses for each move how many go (F1402: "You may **move** Witnesses you control").
- Claim Fief attaches only above a card with no attached card (rules, Attaching Cards). The Seat is mandatory when there's a city for it (card errata). A forced claim with no such card ignores that requirement (rules, Forced Attach).
- Feudal Law: a Lord who chooses their Vassal as defender in the Fief harms them, even with no hits, and so does a Vassal who chooses their Lord (card FAQ).
- Blight Society's Psionic is offered before Anger's Blight Crises too.
- The Arbiter's limit counts only resources. Trophies and Captives go to any Rival (card FAQ).
- Feudal Courts: a ransack is a secure, so the ransacker must be the Fief's Lord or a Vassal. A Seat that returns takes its Court token (card errata).
- A lone Bunker doesn't let the attacker roll raid dice (card FAQ: "Bunkers by themselves do not enable raiding").
- The attacker picks which building takes each hit, the Bunker included. A destroyed Bunker is a Trophy (`wrecks`), and it counts for Warlord.
- The forced Forgive needs no empty slot. The Rival discards if full (card errata).
- Ire of the Tycoons bars the Guardian from Tycoon, but the Guardian may declare Tycoon as Edenguard (card FAQ). Its Tycoon declare is always Edenguard.
- The Twisted Passage: "Rival" means another player, so players may battle Imperial ships and Free buildings there. It's a gate, so Gate Stations and Gate Ports build there, and its cities are Psionic.
- Passage Storms hits each piece there once. Blight is Tough, so one hit does nothing. A Flagship takes one hit as a whole, on its rightmost Armor, then Upgrade (20.5.1; the user ruled 2026-12-16). Nobody takes Trophies.
- The Believer's Act II advances by all the Power an untied first place gains, city bonus included. The card says to count it, with an example of 5 and 5 advancing 10.
- The Pacifist's Spread Empathy advances for each Psionic spent in the Prelude while Empath is declared. A resource spent as Psionic through Loyal Empaths counts too (card FAQ of 2025-10-10, which replaces the v1 FAQ PDF's "Only Psionic resources count" of 2025-01-13; the latest FAQ wins, the user ruled 2026-12-16). A Psionic token spent as another type, like Fuel through Loyal Pilots, counts too (the user ruled 2026-12-16). HRF advances for any resource paid in the Prelude while Empath is declared (`game.scala:1182`), which the FAQ's question rules out. That reading took `fated`'s Pacifist from 13.5% complete to 30.8%, with wins unchanged at 68% (20,000 campaigns each, 2026-12-10). So HRF players' Pacifist rates are on an easier rule.
- The Warden's "each Seat you control" counts a Seat in a system the Warden controls. The card's next line says "Lord" where it means Lord, and HRF counts system control too (`fate-warden.scala:2314`).
- The Pirate's Embarrass Your Rivals with Riches advances 2 for each type, as the printed card shows (arcs-ttpg's `f12b.jpg`). The cards repo's text lost the 2 in its 2024-08-19 "symbol fixes" commit (f039aeb), which turned `symbol:2` into an empty clock. HRF advances 2 too.
- The Judge's Balance the Reach counts only declared ambitions. The rules define first place only for an ambition that scores, one with a marker in its box (rules, Scoring Ambitions). An ambition nobody qualifies for has no first place, so it never counts. HRF reads it the same way.

Campaign readings no ruling covers, not yet confirmed by the user:

- Ships that a Blight Crisis or the intermission destroys return to their supplies. Nobody takes them as Trophies.
- A Regent may battle with Imperial ships alone where the Presence Law lets them act. Requiring a Loyal ship moved no Fate's wins or completion by more than about 2 points (2026-12-10).
- An Event card can't be the card discarded to seize. A 2-player mulligan keeps Event cards.
- The Call to Order's caller may return a Rival's Favor to force that Rival to Promise Favor to the caller. The returned Favor's agent is the one the Rival gives. No text forbids it: 17.1.1 lets the caller force Negotiation actions "you choose, _**targeting you**_".
- Use Imperial Foundries replaces a damaged Loyal ship with a damaged Imperial ship. Bots get the choice in about 1 Admiral campaign in 200 (2026-12-10).
- An Imperial Authority tax never takes a Captive. It works on any city in an Empire-controlled system, the Steward's control there included. The rules FAQ on 23.1.15 reads "like they are Loyal" as "you don't take a Captive." The engine offers one tax per city. So a holder who controls an Outlaw's city there can't choose the ordinary tax and its Captive.
- A Regent with no resource, Trophy, Captive or agent for a Demand becomes an Outlaw only if the First Regent chooses. Always exiling moved `fated`'s fair share by -0.017 (±0.021, 40,000 campaigns, 2026-12-10).
- A Rival's Golem costs its slot's keys to raid. A flat 1 key moved a Golem-raiding Caretaker's fair share by +0.022 (±0.022, 2026-12-10). Medium never raids Golems.
- The player who spends or discards a Golem picks the Rival's empty slot it goes in. The Rival rearranges it the next time they take a resource or a Golem. The leftmost empty slot instead moved a Caretaker's fair share by -0.002 (±0.021, 2026-12-10).
- A player may discard a Golem in place of a resource only when a Rival has an empty slot or holds the Hearth. Otherwise they'd keep it. Bots never discard a Golem (none of 13,839 chances, 2026-12-10).
- A Golem in a slot that closes moves to an open slot. The resource there joins the ones to discard. The holder then picks what to discard, the Golem included (9.2.1: "you must discard resources you cannot hold").
- Dealmakers' Bargain: the Rival needs more agents on the card than each other player, the Steward included. The Rival resolves the card's When Secured. The Bargain's influences and secure are the plain actions. The Steward takes them if they can, and the influences stop when their agents run out.
- All 4 Golems flip to Awake in every Act II and Act III setup, those on the map too. The Golems law does it with or without a Caretaker (F505: "In Act II/III **setup,** Golems flip to Awake."). Among bots no Golem is on the map by then (1,500 campaigns, 2026-12-10).
- The Protector Golem's spender picks each damaged ship to repair, one at a time, of any owner and in any number (F506: "Repair _**any**_ ships of your choice.").
- The Warrior Golem destroys every damaged ship in the system, so its spender can't use it where one of those ships is protected (F506: "Destroy _**all**_ damaged ships"). A Regent can't use it on a damaged Imperial ship, nor on a Rival Regent's where Imperial ships are. Josh Yearsley ruled the same way on Freedom Fighters (LederCards/cards#102), and the user carried it over on 2026-12-31. Loyal ships return to the supply. It leaves Blight alone, since Blight aren't ships. Before that ruling, sparing nobody moved a smiting Caretaker by +0.008 (±0.021, 2026-12-10). Medium never smites.
- The spender picks which Rival gets a spent Golem. It goes there Sleeping.
- Stone-Speakers takes any number of Rivals' Golems, none to all (F504: "take any Golems from Rivals"). The engine offers every set, all of them first. For a Caretaker who always hushes, taking one cut Act I completion from 28.8% to 22.7%, with wins flat (20,000 campaigns, 2026-12-10). Medium never hushes. On a declare before the turn begins, the turn never starts, Prelude included. On a declare mid-turn, the turn loses its pips and Prelude. On another player's turn, as after a Bargain, the Caretaker has no turn to end, so the card does nothing ("If you do").
- Golem Beacon wakes the Golems it takes when its user is in first place alone for a declared ambition.
- A Faithful card copies face down, so the engine offers one copy for it. A Faithful card scrapped by Teach leaves the game.
- A Faithful 7 that Surpasses may still seize by discarding a second card.
- Faithful Disciples needs first place alone in the ambition just declared, counted after the declare.
- Teach's suit is any planet type where the Believer has a Loyal city.
- Act II setup: a gate with a Flagship has ships, so it gets no Blight.
- A Flagship builds its 1 ship a turn (2 with a Ship Crane) on top of what starports in its system build. The ship is damaged if anyone but its builder controls the system, the Empire included (7.2.2: "controlled by anyone other than you").
- A Flagship that attacks with no fresh starport on its board collects no die. Other Loyal ships there still collect theirs.
- A hit on a Flagship with no Upgrade left does nothing. A destroyed Upgrade or Armor is a Trophy, like a building.
- In a Crisis, hits go to other fresh Loyal ships, then to the Flagship's Armor and Upgrades, then to damaged ships.
- A Control Array tax never takes a Captive, like Imperial Authority's (AID10A: "_(Don't take Captives.)_").
- A player with no ships on the map places 3 ships at a gate of their choice (FAQ on rule 20.1.1). Then they place the Flagship in any system with Loyal pieces, that gate included (20.1.1: "Place a Loyal Flagship piece in a system with Loyal pieces."). The FAQ says step D of the Intermission. The engine does it at the Flagship's setup, since players pick a Flagship Fate in step F.
- Tax Collectors: the taxer picks the supply or the Outlaw's board. The board is an option only when the Outlaw has that resource.
- Hunter Squads rerolls like Seeker Torpedoes: the attacker picks which assault faces to reroll, once.
- Empire Falls hits each Imperial ship once: fresh ones become damaged and damaged ones are destroyed.
- "Bury this if you're an Outlaw" also buries the card when an Outlaw secures it.
- The Regent who takes Imperial Quorum's Imperial Action picks Escalation's system.
- Imperial Protectors spares a system with a fresh Imperial ship, as its reminder says.
- The Partisan's "play an action card while you have the initiative" is leading. A follower who seizes does it after playing.
- People's Hero advances by the Partisan's Guild cards after the Outrage clears.
- Clearing Outrage returns an agent only if one is missing from everywhere else an agent can be.
- A Partisan who switches Fates after Act I scraps Partisan Seizing and clears their Outrage, as the card says.
- Outrage Spreads' Crisis reads the rolled planet as the rolled symbol's planet in the rolled cluster.
- Imperial Defectors replaces Imperial ships only as far as the Outlaw's supply goes. The rest stay. The player taking their turn picks which ones, or the player with initiative when nobody is (22.1.2). With no Outlaw it does nothing.
- An Outlaw who secures Command Chaos buries the attached Officers before they may become a Regent.
- The Admiral's Act II counts a Trophy taken in any battle, attacking or defending. Every capture of a Regent's agent counts, Gate Ports and Abduct included (F712B: "for each Regent agent you capture").
- Monopolies: the holder's own supply counts toward "more than half". The total in play is 5 minus the resources on the 2-player ambition boxes. A deal needs consent only from a third-party holder. The engine doesn't offer a forced resource deal that needs consent, unless Call to Order compelled it.
- War Profiteering adds the Weapons the holder has. A Cartel's or a Monopoly's supply adds to its ambition. The Weapon Cartel's adds to Warlord only with War Profiteering. The Weapon Monopoly prints Warlord, so its supply always adds there.
- A scrapped Golem is nowhere. The Seeker moves the Flagship too. The Protector's Crisis repairs Rivals' and Imperial ships.
- Lore under Librarians' attachment counts as securing lore, so the Caretaker advances 2.
- A Liaison offers its resource on every Copy of its action. The player may decline it (F405: "you may gain 1 Material"). A Liaison's Prelude attaches to any Court card with no agents and no attached card, the Council included (13.2.1: "a card in the Court that does not have an attached card").
- Guild Struggle gives to the next seat in turn order. A protected Guild card can't be forced in a Summit.
- Advocate's Demand: a Rival with no agent and no Favor of anyone's gives the card. An Advocate with neither gives no Favor. Guild Overseers leaves before the failed Resolution counts suits. Its search treats cards of one id as one.
- Faithful cards print the any-ambition symbol, so they declare any ambition. Doctrinal Faith covers every declare on the turn the player plays a Faithful card, face down too (F822A: "You cannot declare ambitions this turn that have the Wisdom Ideal."). It covers no declare on another player's turn.
- The Set Doctrine edict asks whoever holds The Young Light as a Guild card.
- Plot to Kidnap's When Secured shuffles the action discard pile.
- Political Intrigue: left is the next seat. A player with no agent and no Favor of anyone's gives none. With 2 players the moon gives the one Rival 2 Favors.
- A Favor given may be the giver's own agent, or a Rival's Favor the giver holds. Political Intrigue and Advocate's Demand both allow it (the designer, LederCards/cards#147). The player the verb names picks: the giver for "give", the taker for "take".
- Book of Liberation builds a Free building where the Founder could build a Loyal one, outside Empire-controlled systems. It takes the Free States out of the Founder's battles.
- Commonwealth Membership: a Member taxes Free cities on planets, builds ships at Free starports, builds beside Free buildings, repairs them and Catapults from Free starports, wherever no fresh Imperial ship is. Those pieces are fresh.
- The Armistice stops a Member's battles against Members and the Free States, and their other harm. An Armistice on its own in the Court does the same, and securing it there scatters its agents and tucks it (F216: "While this is in the Court", and its FAQ: "When it is secured in a future Act, it will again return to behind Edict 25."). Securing it scatters the card's agents one at a time, the securer's own included (F216: "You must place _**all**_ agents from here"). The securer places every agent and may split them in any way. Any other Court card takes them, Court-token cards included, since placing isn't influence. A Decided Council doesn't, and neither does it take Empire Falls' agents (the designer, LederCards/cards#85 and #185). The refill card comes later and isn't a destination. The secured card's When Secured sees no Loyal agents. Any Member may hold the least Power alone, a lone Member included.
- The Commonwealth Ambition: the Founder places the marker on the ambition they just declared, once a chapter. A winning non-Member gains double first and second place plus their city bonus. A neutral win at 2 players gains nothing. The Founder's "win an ambition" still reads individual places.
- The player to the Pathfinder's right picks the Portal's planet (`hide`), any planet on the map, as the card says. Medium makes the Pathfinder's way there long: each hop costs 1, a hop into Blight or a Rival's system 1 more, and a cluster where the Pathfinder can't pay for a Clue 3 more. Players only see what a Clue's X or Check says, and the search's redeals draw the Portal from the planets the Clues allow. Clues stay on the map until all 6 are out. A seventh comes off the map, and the player to the Pathfinder's right picks which (F903: "If you have none in your supply, take it from the map.").
- The Pirate picks its Haven, then places its 2 True and 2 False Rumors, each on a different planet on the map (`rumors`). Medium hides the Haven farthest from Rivals' ships. It spreads the Rumors over as many clusters and symbols as it can, so they point at as many planets as can be. The search's redeals draw the Haven from the planets the Rumors a seat has seen allow.
- Blight doesn't stop a Banner. Blight is neither ships nor buildings ("Destroy all buildings in systems that have Blight and no ships"). HRF reads it the same way. Until 2026-12-08 the engine counted Blight, and no bot ever completed the Hegemon.
- The Planet Breaker's broken buildings go to `rubble`. A Rival answers the Hammer with a battle there, through `resist`.
- The Pirate picks the Hoard or their slots for each stolen resource (F1202: "You may place resources you steal here.").
- The Pacifist picks the Well or their slots for each Psionic they take. The rules FAQ on 9.3.1 says cards that hold resources "effectively “have resource slots”". A flipped Witness is a sixth Psionic (`minted`).
- The Blight Speaker, Pacifist, Peacekeeper and Warden replenish 1 ship a system, each system once.
- The Peacekeeper picks Arsenal Keepers or their slots for each Weapon they take, stolen ones included (F1503: "When you take a Weapon, you may place it here instead."). Oath of Peace returns every Trophy but Blight to its owner's supply. That covers a ransack's agents, Execute, the War Demand, and Trophies a Rival gives (the user ruled 2026-12-27). The rulebook uses "gain" loosely for Trophies: "Have the most Trophies on your player board (gained in battle)". Warlord still scores, and then the Peacekeeper's Power goes back. With a Peacekeeper, no Weapon goes in the Warlord box in Act II at 2 players.
- The Warden: a Fief's cities are the cities on the map in the cluster, the gate's included, and no Flagship's. Feudal Law's harm is a hit or a choice of defender: a Lord's on a Vassal in the Fief, or a Vassal's on the Lord, Provokes Outrage of each planet type in the cluster that has a city. Raids aren't checked. A raid always follows a choice of defender, which already counts as harm. The Lord title cards aren't cards in the engine.

The user confirmed these campaign readings on 2026-12-07:

- A Regent adds all of the Imperial ships in the battle system or none. 14.3.2 doesn't say "any number". The Rogue Admirals FAQ's "any number" covers only a Regent attacking another Regent, where the Imperial ships split between the two sides. There the attacker picks how many fresh and how many damaged ones attack, and the rest defend. A hit on either side lands on that side's ships.
- Act II setup, 2 players: each of the 2 number die rolls places its cluster's 3 resources, so the same cluster rolled twice places 3 of each of its types.
- Slipstream Drive's "other ships" take Imperial ships along under the Movement Law.
- Imperial Quorum: 0 can be the most, so a lone Regent has the most starports and the most cities, even with none built.
- The Pacifist's Forgive takes an Outrage slot's agent as the Favor even when the slot holds a placeholder. The next agent to enter that player's supply replaces it. On 2026-12-28 one judge read it the same way. The other said nobody can Forgive a player who has only placeholders, since a Favor is an agent (17.2.1.3).
- A Resettle with no ship in supply removes the Flagship without a ship in its place.

The user confirmed these campaign readings on 2026-12-09:

- The Guardian's Act III objective starts at 20, 18 or 16 at 2, 3 and 4 players, as the card prints. HRF (`../../../haunt-roll-fail`) starts it at 15.
- A declared ambition that nobody qualifies for is still declared, and it still scores ("Score each ambition that has any number of ambition markers"). The Qualifying rule's own example calls it declared. So it blocks "or it's not declared" for the Guardian, the Redeemer and the Naturalist, and its Conspiracies are revealed. With nobody in first place, each counts as wrong. HRF counts it as undeclared and leaves its Conspiracies facedown. HRF's reading changed no Fate's completion or wins by more than half a point (20,000 `fated` campaigns for each of those four Fates).

The user confirmed this campaign reading on 2026-12-10:

- A Guild card whose Prelude discards it may be discarded in the Prelude with no effect, as HRF allows ("Discard Guild Cards with No Effect", `game-common.scala:1234`). Guild Overseers' first-or-second-place limit applies. An Advocate holding Guild Overseers advances 3 for each. A Union counts when it's placed: its Prelude says "discard this card". A Liaison doesn't: it attaches (F401B: "a Guild card that discards itself"; question 194, Sonnet and Opus).

The user confirmed these campaign readings on 2026-12-11:

- Song of Freedom's Crisis frees any Loyal city of the player with the most Power, controlled or not. The card FAQ's "you must control it" covers the When Secured. HRF reads it the same way.
- Spore Guides: the Naturalist picks each agent that returns from the Court (`spores`, one `recall` at a time).
- A Flagship's starport Upgrades and Armor are Loyal starports in its system for Use Imperial Foundries and Escalation's fallback (rule 20.6.1, `starports`). Imperial Quorum's counts already include them (`built`).
- A player has the resources on their Cartel cards (card FAQ, Keeper's Trust), so `owned` counts a held Cartel's supply. Cartels and Monopolies never share a campaign: only a failed Magnate adds the Cartels, and only a kept one brings the Monopolies.

The user confirmed this campaign reading on 2026-12-14:

- Golem tokens' Sleeping sides are all the same. Only the Awake side shows the kind, so nobody knows a Sleeping Golem's kind on the map. A player's Golem shows its kind ("Its Awake side is public if a player holds it", F505). No Golem returns to the map. Two other campaign tokens hide information face down, and the engine already hides both: the Pirate's Rumors and the Conspirator's Conspiracies (arcs-ttpg's `set.jpg` and `set-back.jpg`). The other two-sided tokens show public state on both sides: the Believer's Ideals, the Pathfinder's Clues and Pilgrims, the Planet Breaker's Fragments, the Pacifist's Witnesses, the Peacekeeper's Ceasefires and Blight. Banners, Seats, Courts, Bunkers and the Portal print the same face on both sides.

The user confirmed this campaign reading on 2026-12-15:

- A card's type is the word printed at its bottom: a Guild card says Guild, a Vox card Vox, a lore card Lore. The cards repo's tags record it. Every card printed Guild or Vox there is a `guild` or `vox` card in the engine (checked 2026-12-15).
- A lore card is a card with "Lore" printed at its bottom. The cards repo tags those cards Lore ([buriedgiant.visnup.com/arcs/t/Lore](https://buriedgiant.visnup.com/arcs/t/Lore)). So Build the Largest Collection counts the base game's and Leaders & Lore's lore and the 24 Fate lore cards, such as the Golem Hearth and the Pirate Hoard. Fate ability cards like Witnesses don't count.

The user ruled on 2026-12-27:

- A Summit proposal's actions resolve at once (17.2.2: "simultaneously take any number of Negotiation actions"). So each needs its own piece, one its giver has before the deal. Nobody can pass on what the same deal brings. A slot the deal empties can hold a resource it brings.

Act III readings no ruling covers, not yet confirmed by the user:

- Blight Society and Blight Fury: "Blight you control" is the Blight in a system you control. A Blight move is the move action's, one hop with any of the Blight there. Loyal ships can go along in the same move: the bold "**move**" modifies the standard action (8.3). A Catapult move leaves the Blight behind. Blight Society's agent scrap counts each action (a pip, a Guild card's action), so one battle scraps one agent. Blight Looms, Blight Panic, Harvest and Spawn scrap one too (F2102: "if you **damage** or **destroy** Blight"). Its Psionic spares the systems with any of the Naturalist's Loyal ships, damaged ones too.
- Vow of Fairness offers each Trophy and Captive as its own steal for 1 key, beside the raid's other steals. The attacker takes them one at a time in any order (7.7.5: "one at a time"). The Arbiter's limit is the Rival's empty slots when scoring starts.
- Vow of Fairness covers Material and Fuel in the Judge's Captives: they're Captives, so a raid steals each for 1 key, frozen or not (13.3.1 binds only the holder). The Material or Fuel goes to the thief's Captives, never a resource slot. Only a thief with a Green Vault of their own freezes it (judge 208).
- Sworn Guardians stops that steal: Material and Fuel in the Judge's Captives are still the Judge's resources, and "cannot" is absolute unless a card says "ignore" (22.4.2). It doesn't cover Captive pieces or Trophies. A Rival who steals Sworn Guardians first then steals the Material for 1 key (judge 210).
- Feudal Courts (`courts`): a Court token goes on the card just influenced, if it had no agents. The limit covers the influence and secure actions. For Dealmakers' Bargain, it covers the Rival who secures the card, and not the player who takes the Bargain (judge 228). An influence of any card's counts, Bargain's and Command Chaos' included. A ransack takes a card with a token only when the ransacker is the Fief's Lord or a Vassal and destroyed the city in that Fief (F1618: "they can secure a card that has a Court token only if they destroyed a city in the respective Fief"). That sentence adds a condition. It doesn't lift the Lord-or-Vassal limit.
- The Caretaker's grand ambitions always scrap: their last lore card other than the Golem Hearth, and a Golem they have.
- Warden's Levy ships take 2 hits each, like ships. The first hit damages a fresh one, and once all are damaged the next destroys one (`scarred`).
- A single hit left over on a Bunker at the end of a battle does nothing. Bunkers are Tough, and rule 15.1.2 says of Tough: "One hit does nothing."
- A Bunker's destroyer picks which of the Survivalist's Captives to scrap. No color comes first (F1803: "they scrap 1 Captive that you have"). Material and Fuel in the Survivalist's Captives are Captives: the destroyer may scrap one, and Vow of Survival may keep one for a Bunker. A scrapped one leaves the game. A repair clears all its hits. Blight Crises hit only ships, so they never harm a Bunker.
- Sower of Division: "get the initiative marker from Surpassing" means it changes hands. A Partisan who keeps it by Surpassing places nothing. The Rival's slot counts as their Outrage, without discards. When the Rival clears it, the agent goes back to the Partisan.
- Conspiracies: the secure's refill offers each of the Conspirator's unprotected Guild cards and each ambition box with no marker. A protected card can't go (13.1.1: "Protected Guild cards cannot be removed from the holder's play area"). A Council secure doesn't refill, so it offers nothing. Neither does a secure of Passage Storms, which stays in its space.
- A Rival who secures a Vox card with another Vox card attached guesses once for each, as HRF does.
- The Overlord's setup Outrage goes on any planet type, and its 2 ships on any planet of that type.
- A Psionic Monopoly holder who must consent to the forced Forgive and hasn't been forced blocks it.
- Judge's Chosen: nobody holds it until the first Judge Sets Agenda. The Chosen moves, battles with and repairs the Judge's ships the way a Regent does Imperial ships, without Loyal ships of their own. The Judge's Flagship rolls its die. It moves only when the Chosen picks it (the 2026-12-20 reading below). A Chosen who is also a Regent acts with both fleets. Choices carry the Judge's ships in `judged`, apart from `imperial`. The Judge's ships ignore the Movement Law.
- Each Rival of the Pirate guesses the Haven among the planets they control, in turn order, before the winner is named. A Rival who controls no planet doesn't guess.
- The Redeemer's Relic scrap and the Haven guesses come after the chapter's other scoring. A completed objective is checked after the Relic scrap (`verdict`).
- Resettling is offered at the start of Act III's first chapter, to each C Fate with a Flagship. It goes in turn order with the Peacekeeper's Ceasefires, the Overlord's 2 ships for Outrage, and the Gate Wraith's first Passage, since each can change who controls a system (3.3.6: "If player setups affect each other, resolve them in turn order.").
- The Gate Wraith's Breaking Gates returns the building that enabled the Catapult: a Loyal, Free or Rival (Catapult Overdrive) starport, or the Slipstream Drive. With more than one, the Wraith picks (F2203 FAQ: "Choose any one legal starport or Slipstream Drive.").
- A Passage token's gate is out of play like a blocked cluster's. Its buildings return to their supplies. Its ships, Blight, Flagships, Golems and Witnesses go to the Twisted Passage.
- The setup's Passage goes on any gate the Wraith picks. Its ships and tokens go to the Twisted Passage (the designer, buriedgiantstudios/cards#9: "Place any ships and tokens in that gate into the map center.").
- Blight a Crisis places on a gate with a Passage goes to the Twisted Passage, and so do ships the Golem of the rolled cluster's gate gathers. A Blight Crisis of a rolled cluster leaves the Twisted Passage alone, since it's in no cluster.
- Every ship destroyed while a Gate Wraith plays goes to The Dead Live, Imperial ships and Crisis losses included. Trophies of ships taken this chapter return there after scoring, whoever holds them. A ship Trophy handed to its owner goes there too (F2204: "Destroyed ships that would return to a supply are instead placed on this card").
- Blight in the Twisted Passage has Blight Crises, and Blight Society moves it out like ships. Players move out of it with the move action. A move out of it rerolls the event die, for ships or Blight. A piece that leaves any other way doesn't (F2206 FAQ: "you only reroll the die when you use the normal movement rule").
- Passage Storms' When Secured moves ships of the securer from the Twisted Passage to any planets, one move at a time, until they stop.

## Campaign Kit One

A campaign made with `kit` plays Campaign Kit One. The user ruled on 2026-12-14:

- The kit's Vox cards replace every copy with their id, the Fate sets' copies included.
- Free States Revolt's securer picks how many resources to gain.
- Free States Revolt frees only a Loyal or Rival city. Replacing a Free city with a Free city isn't a replace.
- Petition Council is a Summit action like the others. Any player may ask the First Regent's consent in a proposal, freely or in a trade, and the Summit's caller may force it by returning a Favor. The kit folded the Call to Order into the Summit's actions (Kickstarter update, "The Campaign Print-and-Play Arrives!"). With no First Regent nobody can consent, so nobody can Petition.
- The kit has no Revive the Empire. With no Regents, whoever secures the Council may take the First Regent title and becomes a Regent.

The user ruled on 2026-12-15:

- Ransacking secures any Court card with the defender's agents, a Vox too, as rule 7.7.2's Step 2 says. A ransacked Vox resolves its When Secured. In a campaign the Imperial Council counts only In Session, when anyone could secure it. This replaces the 2026-12-04 reading that Ransack takes only Guild cards: the user had raiding in mind.
- Online games split the action discard piles by default (rule 22.8). Cards played face up go to a face-up pile. A draw takes the face-down pile, shuffled with the face-up one first when it's short. Teach scraps from the face-down pile. Plot to Kidnap searches both. Sims keep one pile.
- Any card that says you may discard it to do something can simply be discarded, in every game. The card FAQ says so on Farseers, Galactic Bards, Lattice Spies, Silver-Tongues, the Cartels and others. This widens the 2026-12-10 reading, which the engine offered in campaigns only.
- The Monopolies Crisis returns the held Monopoly with the fewest resources. An unheld Monopoly is already in the supply, so it can't return there.
- An Outlaw's Ransack may secure the Imperial Council in Session, and takes the agents there as Trophies. A Regent's may not, as the card says.
- Becoming a Regent: the Summit's caller may return a Favor of the First Regent to force their consent, as with Petition Council.

The user ruled on 2026-12-25:

- An attacking Pacifist keeps their Trophies and gains no Psionic under Well of Empathy. "Unless you were attacking" limits the whole of "return them and gain 1 Psionic for each Trophy returned". Today's card also leaves an attacker's Trophies alone.

Rulings from the texts, 2026-12-25 (the `ruling` skill):

- Judge's Chosen breaks a tie for first only while ambitions score: "When **scoring** ambitions, if you tie for first place, you get first place." Whether a seat is winning, and Faithful Disciples, Conspiracies and Rebuke of the Keepers, still count the tie.
- The Chosen who ties for first has won the ambition, for grand ambitions too. So a tied Chosen in Tyrant fails the Hegemon's "No Rival won the Tyrant ambition". Winning "means you get first place" (12.5.2), and cards supersede the rulebook (22.4.2).
- Well of Empathy returns Trophies the Pacifist takes defending or outside battle, each for a Psionic.
- When an Outlaw title and the Council both resolve at a round's end, the player with initiative picks their order: "If no one is taking a turn, the player with initiative chooses" (22.1.2). Flipping first makes the new Outlaw steal from the Trust at the Council. Resolving the Council first lets them still take the First Regent title.
- With more than one Outlaw title, the player with initiative picks who becomes an Outlaw next (22.1.2). The last Regent to go pays for the Trust. The engine asks only when the First Regent is one of them, since no other order matters.

Rulings from the texts, 2026-12-26, after an audit of Kit One (the `ruling` skill). These hold with the kit or without it:

- Edicts resolve by the number printed on each card, and each checks its condition when it comes up: "Resolve all Edicts in order from lowest number to highest" (rule 19). The Imperial Quorum's Action and Policy go to the Regents with the most built after the Demand.
- War's Imperial Action with too few Weapons: the First Regent picks who gets them. The campaign rulebook of April 2024, p. 21: "In War, if there aren't enough Weapons to give out, you choose which Regents get them." Campaign Kit One's War card says only "Each Regent gains 1 Weapon". There the player with initiative picks (22.1.2; the user ruled 2026-12-30). All gain at once, so a Weapon one Regent discards isn't the next one's.
- The Pirate may declare either statement, both or neither: "You **choose** to declare truthfully". Each one declared is a grand ambition.
- Control of a gate counts before the ships move in. So an Outlaw's gate ends a Catapult that brings Imperial ships, and Gate Ports captures nothing where the Empire has control.
- Fire Rifles needs 2 hits to damage a Blight, and 2 to destroy a damaged one. An odd hit is lost (15.1.1: "One hit does nothing").
- Sworn Guardians protect the Imperial Trust from the Council's steal. The Trust sits on the First Regent's tile, so it's theirs.
- The Truce Law binds Pirate Smugglers, Control Array and a Fief Lord's tax. They ignore control only. Imperial Authority names the Truce Law, so it's exempt.
- A Diplomatic Fiasco attached to the Council resolves its Crisis. A Crisis that buries it leaves the Council.

And these hold with the kit:

- Govern with Authority has no kit version, so Act III's Steward plays it as printed. It gives no Probate.
- Another player with the Monopoly may consent to a forced Transfer Resource. The caller's Favor returns only if they do.
- Peace Dividends short of ships: the Peacekeeper picks the gates, and must place every ship they can (22.3.4).
- Judge's Chosen wins a tied Edenguard or Blightkin too.
- Well of Empathy returns a Trophy the War Demand takes, and those Blight Panic takes outside the Pacifist's own attack.
- The First Regent may Petition the Council on their turn in Negotiations with nobody else's consent.
- The Summit's caller may force Petition Council, Becoming a Regent, Broker Peace and Share Rumor any time in the Summit. They can't use a Favor gained in it.
- A power that discards action cards can't discard an Event card: "cannot be discarded".
- Regents can't capture Regent agents from the Council by any means, Abduct included. The Admiral gets no spaces for the agents returned.

The user ruled on 2026-12-28:

- A forced Cede System or Delegate Authority replaces as many pieces as it can, for a Favor each. "You cannot replace your last ship on the map" is absolute (22.4.2), so that ship stays. A piece the caller has no replacement for stays too (22.3.4, and the FAQ on 22.3.5). A Spy returned to pay goes home first, so it can replace an agent. The caller picks which pieces stay (17.1.1), and must afford every piece that can be replaced. On Discord, YggdrasilsYeoman says a force names a whole system and needs "enough to flip every single piece" (2026-12-12). Nobody there answers for a piece that can't be replaced. The other reading is that the force then fails.

When Guild Envoys buries a card from the Court, its replacement takes the same spot, as after a secure. No text says where it goes. It's our choice, and the user hasn't ruled on it.

## The new Court deck

A game made with `vaults` deals the 31 cards of Lost Vaults & Fated Leaders' "New Court Deck (Base Game)" (`KC01` to `KC31`). The judges ruled on 19 questions about them on 2026-12-26. The kit has no FAQ, so these are readings from the texts. Each card's test in `src/vaults.test.ts` checks them.

The engine departs from the judge on two:

- **Logistics Chief** (KC09): "place any Loyal ships on the map at Loyal starports, repair all Loyal ships at Loyal starport, then build a ship at each". It moves ships that are already on the map (the user ruled 2026-12-26). The judge placed any number of ships from the supply (rule 22.3.3).
- **Voice of Triumph** (KC20): "score and clean up a declared ambition", "Resolve exactly as in chapter end". It returns only the scored ambition's markers, all of them if players declared it more than once. It flips none (the user ruled 2026-12-26). The judge returned every ambition's markers and flipped the lowest.

**Seizing and passing**

- Any seize triggers "when you seize the initiative", a card's included. A seize that can't happen triggers nothing (rule 23.1.25: "You cannot do this if you have the initiative marker or if someone has already seized the initiative this round").
- A seizer has the marker at once (5.2.3.1: "take the initiative marker and lay it down to show it is seized"). In the round, the player who led still leads it, and a card that asks "the player with initiative" asks the seizer, as Passage Storms does when it's drawn. Between rounds no round is left to finish: a Lord who secures Song of Freedom in Lords Gain Power and seizes leads the next round, and a Rival may seize in that round. "While you have the initiative" still means leading (the Socialite, below).
- Both ways of passing trigger "when you pass the initiative": by choice, and with no cards left (rule 5.1.2). A skipped turn isn't a pass.
- Labor Boss seizes at the end of a Pivot's turn, if no pip was spent. The Prelude's resource actions spend no pips. A Mandate isn't a Construction card.
- Mercenary Outfit and Data Eater may be discarded for all the pips after someone has seized. They don't seize then.
- Highborn gains any number and mix of resources, and its player then discards what doesn't fit (rule 9.2.1). Its declaration belongs to the round that ended. A player may discard it with no marker free (Lesser Regent's FAQ).

**Taxing, moving and building**

- AutoClerk taxes with any pip of a Construction card, and with a Copy's pip when the lead card is Construction.
- Pillager Gang's second tax is a full tax. It captures again. It works on a Loyal city too.
- Smugglers recruit at any planet of the type in play, with no piece or control there. Only a steal shuffles them into the Court deck.
- Elite Pilots' move is a standard move, so it may Catapult. It isn't offered in the battle that stole the card. Fixer Crew works at once.
- Logistics Chief's ships are built damaged where a Rival controls the system (rule 7.2.2).
- Hijack needs no ship on the map.

**Outrage and cities**

- Bliss Monger skips one Outrage. Its player still ransacks (rule 7.7.4). A second city destroyed in the same battle provokes Outrage.
- Brainwasher replaces any Rival city on the map. A damaged one stays damaged (rule 22.3.5: "Replacing a piece does not destroy it"). It gives no Trophy and no Outrage.
- Tax Riots and Starport Strikes, revealed, damage every city or starport. A damaged one goes home. The Court dealt at setup reveals nothing.
- Tax Riots, secured, taxes every Loyal city or none, and skips the ones already taxed this turn without Warlord's Cruelty. Starport Strikes' builds share the limit of 1 ship a starport each turn.

**Ambitions**

- Tax Riots makes Tyrant's markers score negative Power. The city bonus stays positive. A player's Power can go below 0. With no agent in the supply, nobody can tax a Loyal city. An agent in your own Captives counts for Tyrant.
- Parade-Masters scores second place's Power even when nobody is second or players tie for it. The city bonus isn't paid twice. Third place still scores at 5 players: the card takes only second place's Power, and this is our reading.
- Seeker counts itself: a Relic card drawn makes its player discard Seeker.
- Sweeping Protests returns the declared marker with the most Power for first place. No two markers tie on it.
- War Propaganda, Peace Talks and Keepers' Jubilee change only the lead player's own card. The zero marker still goes on it.
- War Propaganda, secured, steals a Weapon card or takes one from the discard pile. It searches the deck only when neither has one. Taking a card isn't securing it.
- Voice of Triumph can't end the game. A player can declare the ambition again.

## The new leaders and artifacts

A game made with `artifacts` uses Lost Vaults & Fated Leaders' setup, its 11 artifacts (`KA01` to `KA11`) and the 6 new leaders who aren't Fated (`LEAD17` to `LEAD22`). The judges ruled on 17 sets of questions about them on 2026-12-26. The kit has no FAQ, so these are readings from the texts. Each card's tests are in `src/artifacts.test.ts`.

The user ruled on three on 2026-12-26:

- **The Monolith** (KA04): a raid can't take one tucked card on its own. It takes the whole artifact for 3 keys. The judge left this open.
- **Ancient Prophecy** (KA10): 0 becomes the chapter's number, so the bonus alone can win ("act like you have +3 Captives"). The judge said a player with none of the thing can't qualify (rule 6.2.1.2).
- **Emperor's Writ** (KA08): its player discards it in the cleanup after they use it. Unused, it stays. The judge discarded it at the end of Chapter 1 either way.

The engine departs from the judge on one more. The judge said a raid can't take an artifact, since rule 7.7.5 names only resources and Guild cards. Every artifact prints a raid cost of 3 keys, and three say what happens when a player steals them. So a raid takes one for 3 keys.

**Setup**

- Each player draws from all 26 leaders, the four Fated Leaders included. The picks and the artifacts stay hidden until everyone has picked.
- A player who gathers support picks any card in the stack. The rest of the stack goes to the action discard pile. The gathered card is on top of the 6 dealt in Chapter 1. A 2-player mulligan redraws as many cards as the player holds.
- With more than 1 lore card each, the row holds enough for everyone. Each player searches the archives once, then drafts the rest from the row. This is our choice: the kit has no such option.
- With 5 players the stack has 3 cards, since the hands leave no more. This is our choice too.
- The holder writes Ancient Prophecy's ambition at the end of setup. The card gives no time.

**Artifacts**

- An artifact isn't a Guild card. Sworn Guardians don't protect one, and Silver-Tongues can't steal one. A discarded one leaves the game.
- A declaration by any means triggers "when you declare an ambition". The player picks the order.
- Jade Box's resources count for ambitions. Nothing spends, steals or discards them ("cannot be removed"). The thief picks which one stays.
- The Monolith's tucked cards count by suit, for ambitions and for Weapon icons. Their abilities do nothing. Outrage doesn't discard them.
- Hegemon's Scepter influences on any cards, the same one again included. The chapter's number is the most.
- Void Key damages every ship on the map. Its player's own destroyed ships go home.
- Crystal Egg and Soul Waters gain and steal in any mix, from any Rivals. Glass Diadem returns exactly the chapter's number, or all the Rival has.
- Emperor's Crown holds the highest of the 3 markers while nobody has placed it. Its player may place that one or the highest Available one.
- Emperor's Writ takes the marker just placed. That ambition is then undeclared. Undeclared ambitions count as scored in cleanup, so Captives and Trophies go home.
- Herald's Trumpet scores in full, city Power included. An ambition it scored counts as scored in cleanup. Its win goes to the earlier in turn order on a tie.
- Ancient Prophecy may add to its ambition each time that scores.

**Leaders**

- Imperator taxes each Loyal city not yet taxed this turn. It spends no pip.
- Creative counts a covered lead card as 0.
- Pretentious, Rigid and Pompous discard before the Prelude. A player with no resource discards nothing ("When you Copy, you must", where Generous says "To declare").
- Scrappy counts hits either side took, from intercepts and self-hits too.
- Messy stops only Construction pips. A Copy of a Construction card spends one.
- Oracle may name any number from 1 to 7. The Rival picks which matching card to give. The Oracle may give the same card back.
- Efficient repeats the Copy's first action, with other details if its player likes. It costs no pip.
- Crafty's card stays in hand.

## The Fated Leaders

The new Leaders & Lore deals Lost Vaults & Fated Leaders' four Fated Leaders too (`ZEALOTS` in `src/artifacts.ts`). Each brings a piece of a campaign Fate. The judges ruled on 18 questions about them on 2026-12-26. The kit has no FAQ, so these are readings of the cards against the rulebook and the campaign's laws. `src/fated-leaders.test.ts` has the rulings' tests.

The user ruled on two on 2026-12-26:

- **Faithful cards share a suit.** A higher Faithful card on the same side Surpasses a Faithful lead, and the Oracle can ask for "Faithful". The campaign's law says "Faithful cards are a new suit of action cards".
- **Material and Fuel in Captives are Captives.** Tyrant's cleanup, Keepers' Jubilee, Glass Diadem, and Pressgang reach them. The Green Vault's FAQ says "Your resources in your Captives box are still Captives". The judges split.

**The Lightbringer**

- The six scrapped cards stay hidden and never come back. The setup stack comes from the deck after the leaders, so it can hold a Faithful card.
- Each of the five ambition boxes gets its own random side, which never changes. The player sees them before choosing the Doctrine's side.
- The player holds the Last Testament along with the artifact they were dealt.
- A Faithful card can Copy, and any card can Copy a Faithful lead. Its pips mix its side's actions freely.
- The Last Testament flips the Doctrine before the lead declares. Off the lead, the other side is a 1-pip Pivot that flips nothing. Only its holder may play that side.
- The Doctrine limits only the ambitions a Faithful card itself declares. A declaration covers its number as usual.
- "Win an ambition" is first place alone. The steal is mandatory, and Sworn Guardians doesn't stop it. A raid steals the Last Testament for the 1 key it prints.
- A card that names a suit never applies to a Faithful card. Any Faithful card Surpasses a Mandate.

**The Firebrand**

- The player picks the first Seizing card, face up, before starting resources. Every cleanup replaces it until the stack runs out.
- Anyone may seize by provoking the shown Outrage. It happens when any seizing does and takes no card. It works with none of that resource, and with an empty hand.
- It's seizing the initiative, so cards that react to that do. Bliss Monger may stop the Outrage, and the seize stands.

**The Edenlord**

- The kit names an "Edenguard marker" and prints none. We take it for the Evergreen Vaults card, the one the leader's icon names.
- Evergreen Vaults is for every player, on any declaration, in any mix, each time. It takes from resource slots, Ancient Holdings' included. It doesn't take from a Cartel's supply or Jade Box.
- Material and Fuel in Captives count for Tycoon and Tyrant. Tyrant's cleanup returns them to the supply. Tycoon's doesn't.
- A raid can't take them, except from a Judge with Vow of Fairness (below). "Steal 1 Material" and "discard all Material" can.
- Righteous Fury skips the Outrage, in battle or out. The Trophy and the ransack stay. Other ways to provoke that Outrage still work.

**The Profiteer**

- The Weapon Cartel is one of the Court deck's top 5 cards. Nobody looks where.
- War Profiteering is for every player. Weapon resources, Guild cards, the Monolith's tucked cards, and the Weapon Cartel's supply count. A player with Weapons and no Trophies can win Warlord. Only Trophies go home in cleanup.
- After scoring, the Weapon Cartel makes Rivals discard Weapon resources only.
- Calculating works on any seizing, once each. It gains what the supply has, and Outrage doesn't stop it. A discarded Weapon Cartel returns its supply first.

## Reach Politics

A game made with `politics` plays with one of Lost Vaults & Fated Leaders' 6 Politics cards (`src/politics.ts`). The judges ruled on 10 questions about them on 2026-12-26. The kit has no FAQ, so these are readings of the cards against the rulebook. `src/politics.test.ts` has each ruling's test.

- **Setup.** The scrapped cards stay hidden. The starting Court comes from the mixed deck.
- **Chaotic.** A secured Vox card resolves first. Its space then refills. Then every other card is buried, the one just drawn included, and the Court refills with agents left in their spaces. A card drawn this way happens "When Revealed", in cleanup too. A Ransacked Vox card counts as secured.
- **Corrupt.** The Prelude secure still needs more Loyal agents than each Rival ("secure"). Outrage doesn't stop it. The card's own Prelude waits for a later one.
- **Cordial.** Only a resource counts as "a matching resource". A Guild card or a Cartel's supply doesn't. A securer with full slots takes it, then discards one of their choice. The agents stay either way. A Ransack takes Trophies, so it doesn't apply there.
- **Bloody.** Each captured agent is its own choice. It covers every capture: Secure, Tax, and cards. A Ransack takes no Captives, so it asks nothing.
- **Bloody and When Secured.** The choice comes before the card's When Secured. Keepers' Jubilee returns Captives, so the order matters. This is our choice.
- **Pragmatic.** It applies to every securing, Ransacks and card effects included. The securing it replaces must be legal. All the player's agents on the first card go home, and Rival agents stay. The first card isn't secured. The top card leaves no space to refill.
- **Pragmatic and "When Revealed".** Tax Riots happens once, when it's revealed on top of the deck. It doesn't happen again on entering the Court ("draw" isn't "reveal"). "While in the Court" waits until it's there.
- **Conniving.** Shift costs a Move. Adjacent is side by side, with no wrap. It contains an influence, so the Noble's Influential applies to it.

## Reach Features

A game made with `feature` plays with one of Lost Vaults & Fated Leaders' Reach Features (`src/features.ts`): the Current, the Psionic Storm, Lost Vaults, or the Void. The judges ruled on 11 questions about the first three on 2026-12-26, and on 30 about the Void. The kit has no FAQ, so these are readings of the cards against the rulebook. `src/features.test.ts` has the rulings' tests.

- **Cleanup.** The Current and the Storm act after scoring and its effects, before the game can end. Their moves aren't the Move action, so no card reacts to them.
- **The Current.** A damaged ship that just reached its gate moves on with the rest ("then move all ships in gates"). Every gate's ships move at once, one gate each. An out-of-play gate is skipped, since its path marker joins its neighbors.
- **The Storm's tax.** It takes any Loyal ship there, damaged ones included ("Players with ships"). It costs a Tax and captures nobody. Each player may do it once on their own turn, even with no Psionic left to gain.
- **The Storm's cleanup.** The roll is compared with the supply before players discard. It hits each ship in the gate and its three planets once. Destroyed ships go home, and nobody takes Trophies. No player rolls, so Empath's Vision can't reroll it.
- **The Storm's discard.** It takes Psionic from resource slots, Ancient Holdings' included. It leaves Guild cards and Jade Box, whose resources "cannot be removed".
- **A Vault is a city that is neither Loyal nor Rival.** It fills its building slot. Taxing it captures nobody. Nobody can repair it.
- **Which cards reach a Vault.** "Any city", "a city" and "all cities" do: Annex, Summon, Empath's Bond, Ruthless, Mythic, Pillager Gang and Tax Riots. "Rival city" doesn't: Inspiring, Trade and Brainwasher. Song of Freedom doesn't, since a Vault has no player board to return to.
- **Battle.** The Vaults can defend alone, and Fire Rifles can target them. When a player defends, every Vault in the system joins their defending pieces. The attacker picks what each hit lands on. A Vault is a defending building, so raid dice are allowed. A destroyed Vault is a Trophy and provokes Outrage. It ransacks the defending player, or nobody when the Vaults defend alone.
- **Outside battle.** A Vault that Unearth or Ruthless destroys provokes Outrage and is no Trophy (4.7.1 needs "a Rival's pieces").
- **Unearth.** It needs only control of a fresh Vault. The artifact comes before the die, and stays whatever the die shows. With no artifact left it still damages the Vault and rolls. Empath's Vision can reroll the die.

- **The Void is one gate.** All its covered planets are one system. It borders what those planets bordered, and it gains no other gate ("Shares a thin border"). Gate rules reach it: Catapult moves, Gatekeepers, and one starport and one city from Gate Ports and Gate Stations. It has no cluster, so its city has no type, and Mass Uprising places nothing there.
- **A covered planet is no longer a planet.** It has no type and no building slots. At 2 players it doesn't add to the ambitions, since a Void marker isn't an out-of-play marker.
- **Mythic under a Void marker.** The Shaper's resource on a covered planet stays under the marker, out of the supply. No text returns it.
- **The Void's setup.** The marker goes on a random planet in play where no player starts. The number and event dice name the planet ("To determine a random planet, roll the number and event dice."). From a planet out of play or one where a player starts, it goes clockwise to the next that fits. So a planet after such ones comes up more often.
- **The Void's tax.** It costs a Tax. Only the controller may take it, once on each of their turns, for any of the 5 resources. They may name one the supply lacks and gain nothing. It isn't a city: it captures nobody, and Warlord's Cruelty doesn't lift its limit.
- **Ships destroyed in the Void.** They all go to the card, whoever owned them and whatever destroyed them ("Ships destroyed in the Void go here"). That covers self-hits, intercepts, Survival Overrides and Void Key. Buildings are still Trophies. Nobody can build the ships on the card.
- **The Void's cleanup.** One roll serves everyone. A player with fewer ships on the card than the roll places all of them, and the rest wait for a later chapter. With all five markers down, only the ships move.
- **Covering a planet.** Its ships join the Void as they are, damaged or fresh. Its buildings go home. Nobody takes Trophies, provokes Outrage, or ransacks, since no player destroyed them. A city built in the Void stays.

Three choices are ours, since the kit doesn't say:

- "Planets with no players" are the ones the setup card gives nobody.
- Each of those planets gets a Vault: 6 at 2 and 3 players, 7 at 4, and 8 at 5. The kit prints 6 tokens.
- With the new Leaders & Lore, players' own artifacts come first. At 5 players that leaves 6 artifacts for 8 Vaults.

The user ruled on two on 2026-12-26:

- **The closest planet** is the next one around the ring of planets, past gates, thick borders, and out-of-play clusters.
- **The number die** is the one in rule 2.5.12, which campaigns roll for Crises. It shows 1 to 6.

## Beyond the Reach's new Fates

A campaign made with `halls` deals Campaign Kit One's new Fates (`src/halls.ts`). It needs `kit`. The judges ruled on the questions about them on 2026-12-26. The kit has no FAQ, so these are readings of the cards' words.

The Boss:

- **A Clash.** The Clasher rolls 1 die plus 1 for each of their agents on the card. Each Rival there rolls 1 for each of theirs. The Clasher picks whose agents their hits take. The Rivals' hits take only the Clasher's agents ("take a Rival agent as a Trophy, and vice versa").
- **Where a Clash can happen.** Any card in the Court with the Clasher's agents, the Imperial Council included. Regents may take each other's agents as Trophies there. The engine offers no Clash on a card without Rival agents. The judge would allow one, but it does nothing, and the user ruled the same way on Abduct.
- **Mob Captain.** Only the Rival who is securing rolls and takes hits ("Clash against them"). The Clash costs its holder nothing. A Rival who no longer has the most agents has still spent the action pip.
- **Weapon icons.** Weapon resources and Weapon Guild cards, as War Profiteering counts them. The Mighty Do What they Will counts them for every player.
- **Violent Rhetoric.** Its Crisis does nothing with no ambition marker Available. In the Court it lets a player declare Tyrant or Warlord with any card, a 1 included. It lets nobody declare who couldn't already ("with any card number").
- **Retuck.** Mercenary Outfit and Data Eater say "retuck this", and nothing defines it. Kit Three prints both with "discard this". The engine discards them.
- **Mercenary Outfit** still gives all the pips when someone has already seized the initiative. The seize does nothing.

The Spymaster:

- **A card with a Spy** keeps its powers and its raid cost. It counts for no ambition, no suit, and no Outrage. It can't pay for a Prelude or a power that discards it. A power that discards nothing still works, like an Auditor's gain when its holder declares. A second copy with no Spy keeps every power, and that copy is the one discarded. It can still be buried, scrapped, or stolen.
- **Infiltrate.** The player spends a resource of the card's suit and places their own agent from their supply. A card holds one Spy, and a Rival can have Spies on several cards. The user ruled on 2026-12-26 that "with no Spy" means the card.
- **Secret War in the Court.** A free Spy may go on a card of any suit. Infiltrate is still once a Prelude.
- **Expose.** It follows any seize, a card's included. Taking the initiative by Surpassing isn't a seize (rule 5.3.1: "give the initiative"). Each holder rolls for the Spies on their own cards. A Regent may take a Regent's Spy as a Trophy.
- **The Crisis.** It resolves with the Fate Crises, before the Court's. Each Spy's owner steals, and the Spy goes back to its owner's supply. The player with initiative orders the steals. The engine asks only when a Spy is on Sworn Guardians, since no other order matters.
- **The Resolution** steals one card at a time, and the Spymaster steals Sworn Guardians first. It's buried, and the holder's other cards are bare (the user ruled 2026-12-28, because the theme fits it better). By 22.1.2 the player with initiative would pick the order, since nobody takes a turn in the Intermission. The engine takes the best order without asking.
- **A Spy whose card leaves.** It goes home when its owner takes the card, and when the card is buried or scrapped. When someone else takes the card, the Spy stays on it. A Spy whose card returns to the Court goes home too. Players on Buried Giant's Discord read both the same way (#arcs-discussion, 2026-11-25). They argued it from the words. Nobody official has ruled. The Act II Resolution's steal sends the Spy home too. That one is our reading: a Spy is a Rival's agent, and the card is now its owner's. The words don't settle it, and the user had no view (2026-12-26).
- **Protected cards.** Neither the Crisis nor the Resolution steals them (rule 13.1.1).
- **Comms Jamming.** "Resolve a Crisis" is the whole Crises step, with a new roll. The engine doesn't offer it when passing ends the chapter. When the next player passes too, that pass ends the jammed round (5.1.2: "then immediately end the round"): the card returns and the Crisis resolves, before the chapter ends if that was the last pass. A player with only event cards sits the round out. The one answer on Discord agrees: "forced to pass" (#arcs-discussion, 2026-11-21). Another player there noted that the rules only let the lead player pass.
- **The objective.** A tie for first isn't a win (rule 12.5.2). Two wins count the Spies twice.
- **Whisperers.** The Rival needs an agent in their supply. The judge would allow a Whisper that captures nothing. The user ruled the other way on Abduct.
- **Finder.** Its own Relic counts as a suit its holder has. A card with a Spy doesn't.
- **Info Dealer.** Spies pay in place of Favors of the Rival whose cards they're on, and one deal can take both. The Spies go back to the caller's supply. They count as Favors for nothing else. They pay the same way for what the caller forces later in the Summit, and for Broker Peace.

The Herald:

- **The edict.** One Herald edict is in force at a time, and the others do nothing. It resolves each time the Edicts resolve, last (its number is 95). The Herald picks the tucked card, and the Rival when there's a choice. With no card tucked or nobody to give it to, nothing happens.
- **Who gets the card.** Herald of the Emperor: any Rival who's a Regent, the First Regent included. Lowly and Mighty say "the player", so that can be the Herald. A tie goes to the earliest in turn order from the initiative (rule 22.1.1).
- **Cleanup.** It comes after scoring, so the cards still count for that chapter's wins. The Herald chooses the edict it adds. The card doesn't say who does. That one is our reading, from the setup, where the Herald chooses.
- **The Herald's Duty.** A Herald Guild that's discarded or buried goes back under it. A scrapped one is gone. One that another player takes stays with them.
- **When taken.** It fires on the edict's gift, a steal, and a trade. The FAQ counts giving and stealing as taking.
- **The Monarch and the Warrior.** All or nothing ("not fewer"). A player short of agents or ships places all they have, where they choose (rule 22.3.4). The Warrior's builds follow the Build action's limits: one ship a starport each turn, damaged where a Rival controls.
- **"You must declare … if able."** It applies to the lead card's declaration. Any lead card will do, a Faithful one included, and the zero marker still goes on it. The player may still pass. An ambition that's already declared is declared again. With two of the cards, the player picks one. A player with no marker Available, or whom an oath bars, isn't able. Edenguard can stand in for Tycoon, as it does for any declaration.
- **The Galactic Bards.** Seizing the initiative with them forces nothing. The judge thought it would. We read "ignoring your card number" as tying the duty to the card the player leads.
- **The objective.** It advances for any player's win, the Herald's included, once a win. A win in Edenguard isn't one the Builder or the Explorer lists. A tie for first isn't a win (rule 12.5.2).

The Councilor:

- **Shape Policy** needs the consent its card names. Council Seat needs a Rival First Regent. High Council Seat needs the First Regent, who can be the card's own player, or any Rival Regent in a Summit its player called. Prime Council Seat needs any Rival Regent. The deal names the Policy. An Outlaw can use all three. A Favor can force the consent, since the action gives and replaces no piece.
- **Keeping the Policy** flips the card and advances nothing.
- **Policy Agreement** flips back as soon as anyone calls a Summit, so its player can use Shape Policy in that Summit. It stays through the Intermission. Each new seat card starts on its front.
- **"The Imperial Policy cannot change"** leaves the First Regent one choice: enforce it.
- **"You cannot become First Regent"** stops the Council's title and the hand-over from a First Regent who becomes an Outlaw. The next Regent by Power gets the tile. With no other Regent, nobody does. A First Regent who flips High Council Seat stays First Regent.
- **"A new player becomes First Regent"** is any change of holder, back to an earlier one and to the Councilor included. Setup's choice doesn't count.
- **Winning an ambition** is an untied first place (rule 12.5.2). An Outlaw who wins none advances the Councilor even in a chapter with nothing declared.
- **Council Inquisitor's Administer** steals any one resource from a Rival First Regent's Trust, once a Summit, with any Rival Regent's consent. The First Regent loses no Power for it. A Favor can force it. Its Crisis resolves with the other held cards' Crises. Its holder picks the Rival Regent, who can't refuse. The X on its key tab protects it (rule 13.1).
- **Guide the Imperial Policy** counts when the Imperial Action resolves, after the Demand. War counts the Councilor too, while they're a Regent. Imperial, Free, and Blight Trophies count. Peace advances even when nobody paid. Escalation counts types of resource. The Councilor can be an Outlaw.
- **Council Privilege** works on any Regent's title, its player's own included, any number of times. A Favor can force Forgive. It can't force Honor, which replaces a piece. A Senior Regent title stays into the next Act.
- **Institute Policy Regime** resolves after Govern the Imperial Reach, and reads the Policy on top then. The regime in play goes back first, so at most one is ever out. It stays out until the edict resolves again, whatever the Policy does. "The player with Council Seat" is whoever has any of the three seat cards. No other reading gives the edict a player.
- **Imperial Protection** protects Rival Regents in every system of a cluster with an Imperial ship, fresh or damaged. It changes nothing else about control, movement, or defense.
- **Imperial Surveillance** covers every card a Regent secures. They still capture Outlaws' agents. Abduct and Whisper aren't securing.
- **Imperial Celebration** needs a Regent alone in first place and a Regent alone in second.
- **"No Rival wins Tyrant"** holds when nobody declared it, and when players tie for first.
- **"The First Regent changed players"** holds for the rest of the chapter, even if the title comes back. A title that nobody held and somebody takes isn't a change of players.
- **The Prime Council** is the Imperial Council for every card that names it. It has no line against Ransack, so a Regent can ransack it. An Outlaw's steal still costs the First Regent 1 Power each: the rulebook says so, and the card says nothing. The Councilor captures Regents' agents from it while they're a Regent. Any other Regent who secures it returns Regents' agents. A ransack takes them as Trophies, and Abduct captures them: the card returns them only "instead of taking them as Captives", and only When Secured (two judges, 2026-12-28).

The Radical:

- **Cadres** sit at planets of their own type, one to a planet, and fill no building slot. They count for no control. A gate holds none. Break World leaves one where it is.
- **Tough.** Two hits damage a Cadre, and two more destroy it. A single hit left over at the end of a battle does nothing.
- **Attacking a Cadre.** The Free States can be the defender where only a Cadre stands, since "harmed like buildings" makes it something to harm. The attacker can't roll raid dice there without a Free building. Destroying one Provokes no Outrage and ransacks nothing. It's a Trophy, worth 1 for Warlord, until Warlord scores. Then it goes back to the Radical. Rally can't place one that's a Trophy.
- **Strike** rolls 1 die plus 1 for each matching resource and Guild card, up to 6. No ships join. Self-hits and intercepts land on nothing. Battle powers the player holds don't change the roll. The Trophies go to the player who Strikes.
- **Who a Strike can attack.** Rivals, with the Truce Law ignored, the Blight, and the Imperial ships there. So a Regent's Strike can attack the Empire alone, as the FAQ on Rogue Admirals lets a Regent who ignores the Truce Law. Imperial ships can't join a Strike, because the Cadre attacks. The user thinks both are right but isn't sure (2026-12-27).
- **Ace Pilots and Repair Crew** (the engine has them as Elite Pilots, KC10, and Fixer Crew, KC04) don't work after a Strike. The Cadre attacks, and the player doesn't (the user ruled 2026-12-28). "They attack without Radical ships." The judges split. Nobody on Discord asks about it.
- **Strike under Ceasefires** doesn't count the Weapon that pays (a reading from the texts, 2026-12-28). Harm "means choosing as defender in battle" (13.4), so the Weapon is spent before the dice. A Cartel or Monopoly counts the supply, where the Weapon goes. With Growing Discontent, it goes on that card and nobody counts it. In a Prelude it's in neither until the Prelude ends, so nobody counts it then.
- **Freedom Fighters in a Rival's hands** still Arms and Strikes. That player's icons count, and they take the Trophies.
- **Act I's objective.** "A Cadre destroys a Rival ship" counts whoever Strikes, and any player's ship but the Radical's. An Imperial ship isn't a Rival's. "Attacking without a Cadre" means a battle, and it counts ships only.
- **"If you placed it"** covers every effect that has the Radical replace or place a Free city, When Secured included. The Crisis of Free States Revolt says "chooses", so its city counts 2 for whoever picks it. The Free cities setup places count too.
- **Rally** reaches any planet of the Cadre's type, with no presence needed. A fresh Cadre can go back where it stood, damaged.
- **Solidarity** attaches Free States Revolt when its player declares or wins an ambition. It does nothing when the card isn't tucked there, or when the Council already has a card attached. The Council marker returns to the Council, and the Council doesn't resolve that round. The card doesn't say what the marker does. That part is our reading.
- **Free States Revolt** goes back under Solidarity. The card prints ">F205", which is a card of the Founder's. Its Crisis lets Solidarity's holder pick their own city if they're a Regent. The city keeps its damage. Cadres count as Free pieces for the Imperial ships. When Secured works on a Loyal or Rival city its player controls. A Free city can't replace a Free city, as the user ruled for the Court deck's copy, whose words are the same.
- **The Court deck's Free States Revolt** is scrapped, whether it's in the deck or already face up in the Court (the user, 2026-12-27). The Court refills.
- **Tax Riots and Starport Strikes.** The Crisis hits every city or starport at a Cadre, a Free one included. A damaged one is destroyed, with no Trophy and no Outrage. The FAQ on Terror Strike (F620, F621) says a Crisis harms no one, so nobody takes Trophies or causes Outrage. When Starport Strikes is secured, damaged starports count, and so does a starport on a Flagship. Imperial ships aren't a Rival's. The Crisis reaches a Flagship at a Cadre too: its city or starport Upgrades and Armor (20.6.1). Armor doesn't stop it, because an Upgrade with Armor "cannot be hit or destroyed" (20.3), and the card damages. A damaged Upgrade is destroyed only once no Armor sits above it. Two judges agreed (2026-12-28).
- **Growing Discontent** takes every resource a card or rule has a player spend or discard. A resource that "returns" goes to the supply: the Imperial Trust's, the Green Vault's, and the Intermission's. A player who taxes or raids a Free city picks between the supply and Growing Discontent. When one is empty, it comes from the other.
- **In cleanup** the Radical may free one city, anyone's, for each empty supply. The owner's city goes back to their board. Nobody takes Outrage. Then everything returns, and then Stoke Discontent advances. The player with initiative chooses which of the two comes first (rule 22.1.2). The engine asks only when a city beside a Cadre could be freed, since no other order matters.
- **Stoke Discontent.** Damaged Cadres count. A fresh Imperial ship makes the planet the Empire's, whatever ships are there. Free buildings count only on planets with a Cadre that counts. The Chapter is the one that just ended. An Outlaw who holds First Regent advances for both.
- **Council Sympathizer's Psionic** counts for Empath and as an icon. It stays on the card when another player takes it. Raids can't take the Psionic alone. Other steals can. When the card is discarded, so is the Psionic. Psionic doesn't move between the card and the board (the user, 2026-12-27).
- **Guild Revanchism** needs the Cadre to be there still when the city falls. The Regent still places the agent and discards matching resources.
- **After the Radical.** Cadres in play, the Laws, and the lore cards stay when the player takes another Fate. Lines that name the Radical do nothing with no Radical in play.
- **Freestate Congress.** Each Free city at a Cadre takes one matching resource, so two cities take two. With none left it does nothing. Whoever secures it may gain the resources. Growing Discontent says players can gain them only from Free cities, and this card is the more specific one (rule 22.4.2).
- **Reach Congress** asks that its player be alone in first when they declare. Any number of the resources they hold can go on the box. They compete against everyone, their player included.
- **Freestate Ambitions.** Every resource on Warlord or Tyrant counts 1. A box in first place isn't a player who wins. After scoring, a box whose ambition a player won returns everything, 2-player setup resources included. The Radical returns one from every other box, declared or not.
- **"No Rivals win ambitions"** holds when nobody declared one, and when Rivals tie. The supplies are counted at scoring, before Growing Discontent returns anything.

The Socialite:

- **"While you have the initiative"** means leading. A Surpass, a card that seizes, and the extra card played to seize all come before the marker does. The Partisan's objective reads the same way.
- **"When you surpass the lead card"** covers any Surpass, even one lower than a Rival's.
- **Dance Caller** works on both ways of passing: by choice, and with no cards left. The new leader takes the zero marker on their card, whether they declare or not. The marker covers the number and doesn't change it, so the card still declares its printed ambition. If the Rival passes too, nobody takes the marker.
- **The chapter's early end** needs everyone with cards to pass in a row (rule 5.1.2.1). A player Dance Caller skipped hasn't passed.
- **Dance Caller after Act II** stays with its player, whatever their next Fate. No text removes it.
- **The Grand Ball** tucks 2 cards from the ones left after each deal, in each Act's setup and in each chapter's cleanup. An Event card can be one of them.
- **A swap** is one tucked card for one card in hand, in a Summit's Negotiations. One consent covers one swap. Another player can pay for the consent, but a deal can't say which cards they swap. The Socialite needs nobody's consent. The Summit's caller can return the Socialite's Favor for it, since it gives no piece. Everyone sees the card that goes in and the card that comes out.
- **"Set aside the Grand Ball"** keeps it in play. The card says to scrap Nectar Dealer in the step before, so "set aside" is something else. With no Socialite in play, the Summit's caller consents.
- **An Invitation** makes its player name an action card. They can name one that nobody holds, a card played this round included. Then they draw the bottom card of the action discard pile. With the pile empty nobody draws. It has no Crisis. Its text doesn't say where it goes, so it stays with its player and does nothing.
- **An Invitation and Events.** Events count as one kind of card. A player who holds one can't name an Event, and nobody can while the Grand Ball has one (the user ruled 2026-12-28). The text says "an action card you don't have that isn't tucked in the Grand Ball".
- **Naming an Event card** when two Rivals hold one: the first in turn order gives it. No text says who, and the user hasn't ruled on it.
- **Nectar Dealer** swaps with a Rival who has the resource. A swap gives and takes (rule 23.1.29), and the FAQ says only "gain" uses the supply. It needs no consent, and it isn't stealing. A Copy counts, and so does the extra card played to seize. A Faithful card and an Event card don't. The engine asks after the seize and before the Prelude.
- **The Partner tokens** stay where they are in cleanup, and flip. The Socialite can give the Future one to the Current Partner, who then stays Current. The new holder consents. The Rival who loses it doesn't need to.
- **The passed cards** go between the Socialite and the new Current Partner after each cleanup's deal. Act III's first deal is setup's, so it passes none. Any card can go, an Event card included. Only the two of them know which.
- **The grand ambitions** are 3 or more Spotlight tokens and 5 or more, counted together for the Socialite and the Current Partner. With 5 they fulfill both.
- **Spotlight tokens** go to no one when the supply is empty. Nobody can trade or steal them. A Rival's 2 Power each scores in every chapter of Act III, declared ambition or not, for the Current Partner as they stood before the flip.

The Machine:

- **Must Surpass.** A Machine with a card that can Surpass plays one of them, whichever it likes. It can't Copy, Pivot, or play an Event instead. It may still discard a card to seize.
- **Must Declare.** A Machine with the initiative leads a card that can declare, and declares with it. It can't pass, and it can't lead a 1. It's unable when no card in its hand can declare or no marker is Available. Then it leads or passes as usual.
- **The tokens.** Each ambition the Machine declares by any means takes one, up to 3. The token stays in the box when the marker leaves. Edenguard is its own box.
- **The objective.** It advances for all the Power a win gives the Machine, the bonus Power of its cities included. Second place and a tie count for nothing. A Rival's win of a marked ambition moves the marker back by the Power it gave them. It can go past 30. It can also undo a finished objective, which counts at the chapter's end (rule 12.8.1).
- **Expand the Machine Mind** advances the objective 3. The objective card says 3 and Machine Age's italic note says 2. Josh of Buried Giant: "Follow the objective card" (#arcs-discussion, 2026-11-17). With no Machine card left to draw, nobody can Expand. He said "Nope!" to that.
- **What an Expand costs.** The card just tucked counts, so the first costs 1 item. The Machine can't Expand unless it can pay in full. Resources differ by type and Captives by player. Trophies differ by player and by piece. A ship and a city of one Rival are two items, and so are a Captive and an agent Trophy of one Rival (the user, 2026-12-27). Nobody on Buried Giant's Discord had asked by then.
- **The tucked cards** stay out of the deck. The drawn card goes to the Machine's hand, and later into the deck, where anyone can draw it.
- **"?"** declares any ambition. The base game's 7s have the same mark, and the FAQ says a 7 declares any. The judges didn't have the printed 7s and left it open.
- **The initiative icon.** The 8s and the Machine's Event have the 7s' initiative icon, so Surpassing with an 8 seizes, and so does playing the Event (the user, 2026-12-27). The 0 and the other Events don't have the icon and don't seize. An icon is a rule the publisher doesn't repeat in words.
- **"Before your action."** The Machine acts once for each of its numbered cards a Rival leads, Surpasses, or Pivots with. That's after the Rival's Prelude and before their first pip. A Copy gives it nothing. A Rival who takes no action gives it nothing. The Machine takes one of the card's listed actions if it can, and pays nothing. It takes the plain action. A Guild card's own action needs a pip or a resource (rule 8.2).
- **Introspection.** Its number is 0 and its suit is its own, so nothing Surpasses it and it Surpasses nothing.
- **The Machine's Event.** Nobody can play it once an Event is played or the Council is tucked that round.

## The 2026-12-15 rules audit

The 2026-12-15 rules audit added these readings. Nobody has confirmed them:

- Farseers shuffles the cards it tosses before they go on the action discard pile (card FAQ).
- The Elder's and Warrior's Just and Violent: a tie for first is second place (rules, Ties), so a tied Just leader gains nothing.
- The Warrior's Violent: first place in Empath gains only second place's Power, with no bonus city Power ("gain Power for second place if you get first place"; the user confirmed 2026-12-16).
- A Loyal card's spend-as and Outrage exemption work in the Prelude that secured it. Neither is a Prelude action.
- The Psionic on Council Sympathizer can be spent in the Prelude that secured the card. 8.1.2 bars the card's Prelude actions, and 8.1 says those begin with "Prelude:". The spend is the resource's own action (9.1). Question 189, Sonnet and Opus.
- Weapons on the Pirate Hoard add to no ambition without War Profiteering (6.2.1). The Hoard's "add them to ambitions" is a reminder (22.4.3). Question 190.
- Every print of Imperial Defectors follows its errata: "You may resolve the Crisis in a cluster of your choice. Bury or discard this card." The player picks bury or discard whether or not they resolve the Crisis. Question 192.
- Incite Revolt destroys the damaged ships of Imperial and Rival Regents alike, whoever uses it. The Truce Law protects both (14.3.1), and the card ignores it.
- Guild Overseers' limit covers every action a Guild card prints, Abduct and Incite Revolt included.
- Ceasefires: each harming action in a cluster at Peace costs 1 Weapon and flips the cluster to War. In a Prelude, the Weapon returns to the supply at the Prelude's end (8.1.2). The Arsenal's Weapons can't pay, since they're frozen (13.3.1). Without a Weapon the harm isn't offered. Harm means battle, hit, damage or destroy. So Galactic Rifles, the Warrior Golem, Break World and Navy Reprisal's hit on Imperial ships pay too. Navy Reprisal's Crisis option doesn't pay. The Terror Strike FAQ says a secure that triggers a Crisis means "you are not harming anyone".
- Feast Day blocks Break World when the Hammer's planet in a Fief holds a Rival's building. A Rival's ship alone doesn't block it (F1103B: "This action harms all buildings on the planet."). Feast Day blocks Incite Revolt and the Warrior Golem in a Fief system with a Rival's damaged ship. Neither can skip that ship (F227: "destroy all damaged Rival and Imperial ships").
- Blight destroys a Banner in the Intermission when its system has Blight and no ships, and destroys a damaged Banner like a damaged building. The Banner returns to the supply. A Banner the Empire destroys returns to the Hegemon's supply. 14.4.1.1 gives the First Regent Trophies only for an Outlaw's attacking pieces.
- Blight Looms' When Secured takes the Blight it destroys as Trophies, like Blight Panic's (15.1.1: "Take Blight that you destroy as Trophies"). Blight Panic's errata calls its own words about Trophies a reminder of "the normal rule".
- Blight Panic's Crisis: each player picks the Court card their agent leaves, Blight Panic itself included.
- Passage Storms attached to a Court card resolves its Crisis before its host's, as any attached Vox card does (rule 18.3.1), whatever kind of card its host is. The user's ruling, 2026-12-15. Its Crisis then puts it under the Court deck's top card.
- Golem Worship's Crisis can return a city on a Flagship, Upgrade or Armor, and must when those are the only ones (F517: "must return 1 Loyal city"). 20.3.3 lists how Flagship buildings differ from ones on the map, and returning isn't on the list. Two judges agreed (2026-12-28). The engine never takes an Upgrade from under its Armor. No text covers that.
- The Intermission and Terror Strike leave a damaged Upgrade under Armor (20.3: "While an Upgrade has Armor, the Upgrade cannot be hit or destroyed"). When both are damaged, only the Armor goes: "Destroy all damaged" is one event (the user ruled 2026-12-28).
- The Advocate's Demand for a protected Guild card takes a Favor instead (card FAQ). With no Favor, nothing happens.
- Extortion counts "most" over everything the player has, the Trust and Merchant League included. The player picks the token: any of that type on their board, the Pirate Hoard or the Well of Empathy (F323: "must discard 1 resource of that type" names no slot). Frozen holdings and a Cartel's or Monopoly's supply stay. Tied players discard in turn order (22.1.1). The engine takes the types in a fixed order. The ruling gives that order to the initiative holder (22.1.2). A player whose most sits only in frozen holdings discards nothing.
- Content with Your Riches: the Magnate scraps the Monopoly of their choice, with every resource of its type they hold. A Magnate who holds the Well of Empathy scraps its Psionic with a Psionic Monopoly (F325B: "Scrap all resources in your play area"). The Well card stays with them.
- Transfer Lore moves the Golem Hearth's Golems with the card. The Green Vault's resources stay with the old holder (the 2026-12-21 reading below).

## The user's rulings, 2026-12-16

- The FAQ on 7.7.4 wins: a later Outrage in the same battle doesn't discard a card the attacker ransacked. The first audit (dfb7c96) had reversed this from the multiple-cities FAQ, which sets only the order.
- A steal takes from a Rival's play area, and the Pirate Hoard is lore in it. So a steal outside battle, a Cartel's Prelude and Silver-Tongues reach the Hoard. A Cartel's "Rivals discard all" discards from it too: the Hoard isn't a supply. Cards that hold resources have slots for them, so the Well of Empathy works the same way. Rule 19.2.1 says "cards such as Silver-Tongues can steal them", so a steal outside battle reaches the Trust. A raid doesn't.
- Rivals can steal and take frozen resources: Merchant League's, Arsenal Keepers' and the Green Vault's (the user's ruling, 2026-12-28). It replaces the ruling of 2026-12-16 that they stay out. The Imperial Demand takes them too, before a Favor. The campaign rulebook of April 2024 says so on p. 27: "However, Rivals can steal and take frozen resources, including for the Imperial Demand (page 20)." The current 13.3.1 drops that sentence and limits only "the player holding the frozen resources". The errata on 9.3.1 says of resources on cards: "Yes, you can steal resources off cards with Silver-Tongues!" A raid still follows each card: Merchant League prints no raid cost for its resources, and 9.3.1 says they "cannot be stolen in battle unless explicitly allowed".
- Fire Rifles isn't a Battle for "Copy or Pivot to battle" triggers: a Copied Fire Rifles triggers neither the Battle Liaison nor Tactical. The rules FAQ on 5.2.2 counts a new action only if it contains the standard action, as Nurture contains a Tax. The same goes for Abduct (Battle), and for Nurture and the Material Liaison. Tactical's move-first must end in a Battle itself. In a campaign Fire Rifles fires at a battle's defenders, the Empire and the Blight included, under the same protections. This replaces the morning's ruling the other way.
- The Closed Economy exempts the Magnate. [Closed Economy (F326A)](https://buriedgiant.visnup.com/arcs/c/ARCS-F326A) says "Regents other than the Magnate" and wins over [Closed & Open Economy (F327)](https://buriedgiant.visnup.com/arcs/c/ARCS-F327)'s "Regents", because F326A is more specific. F327 also points to the Economy card itself.

## The 2026-12-16 rules audit

The second audit added these readings. Nobody has confirmed them:

- Call to Action's Crisis: on a tie for the most resources, the first tied player in turn order draws (rule 22.1.1). Taking the When Secured action discards the card.
- Mass Uprising's Crisis destroys damaged ships only, not Flagship pieces or Blight. Blight isn't a ship.
- The Arbiter gives from the board, the Well and the Hoard. It doesn't give frozen resources: the Arsenal's, the Green Vault's or Merchant League's (rules FAQ on 17.2.1.4: "Can I give away frozen resources or protected Guild cards? No."). It doesn't give the Trust's or a Cartel's or Monopoly's supply.
- The Arbiter gives unfrozen Material and Fuel in the Judge's Captives as Captives. Each goes to the Rival's Captives, never a resource slot, and the Rival's empty slots don't limit it (card FAQ: "the limit of resource slots refers only to giving resources"; judge 209). Only a Rival with a Green Vault of their own freezes it.
- Breaking Gates counts the Slipstream Drive as used only on the Drive's own Prelude move. A pip's Move uses a starport (20.3.4.3: "Once per turn, in your Prelude, you may Catapult move"). Where a starport could also have launched the Drive's move, the Wraith picks one.
- An agent on a Rumor, True or False, is a Loyal piece in the Rumor's system, for building and for the Pirate's Haven alike (F1211's FAQ: "Do my agents on Rumor tokens count as Loyal pieces for things like building in the system?" "Yes!").
- Happy Hosts' holder may keep fewer Captives than the Banners allow.
- **Ships Happy Hosts captures are Captives of whoever captured them**, wherever the card goes. 23.1.4: "Place the prompted piece in the Captives box on your player board." A Summit can give one. Pressgang can return one, and Execute can make one a Trophy. A War demand can take an Outlaw's, never a Regent's or an Imperial one. The Machine can spend one, but not with an agent of the same player. Vow of Fairness lets a raid steal one. Two judges agreed (2026-12-28).
- **A Banner or a Bunker someone took is a Trophy like any other**, in a Summit, a War demand, Expand, Vow of Fairness and The Arbiter. A War demand can't take the Banner of a Hegemon who is a Regent, or the Bunker of a Survivalist who is one: "not Regent or Imperial pieces" (19.2). It returns to the supply when its own player gets it. "They can't be raided" (F1003) is about a Banner on the map. Two judges agreed (2026-12-28).
- Planet-Eater Loose's roll happens before the secure: under 3 hits, every agent stays on the card and the Court doesn't refill.
- Blight Society ignores Psionic Outrage. Rebuke of the Empaths spares the Arsenal, as frozen. It discards from the Hoard: "each player discards" is Rebuke's own discard, and the Hoard stops only Outrage's.
- Shatter the Relics against the Relic Cartel: the initiative holder picks which resolves first (card FAQ).

## Readings from the texts, 2026-12-20

- A Fate's laws stay in the rules booklet after its player switches Fates or fails, even when nobody holds that Fate. They leave only when a Resolution or Setup card scraps them "from the rules booklet", or by their own scrap clause (21.6.2.1: "Scrap the rest of your Fate Set that is not in play. Don't scrap anything that is in play"; 12.9: the booklet's rules "affect everyone").
- Judge's Chosen moves the Judge's Flagship like any of the Judge's Loyal ships, or leaves it behind. Nothing moves it unless the mover picks it (F2404 FAQ: "The Judge's Flagship is indeed their Loyal ship"; 7.3.1: "Move any number of Loyal ships").
- A Golem past its holder's open slots is discarded, and the holder picks which pieces to keep (9.2.1.1: "rearrange and discard resources as described in 9.2.1"; F505: Golems "can be discarded, rearranged, and spent for actions like resources"). It flips to Sleeping and goes to a Rival's empty slot or Golem Hearth (F505). A Hearth holder moves it onto their own Hearth instead. With no Rival slot and nobody holding the Hearth, the holder keeps it (F505: "If there are none, you keep it"). The user ruled on 2026-12-20 that it stays in its slot.

## Readings from the texts, 2026-12-21

- A card can attach to the Council on its Decided side, even while it's tucked under a played card. The FAQ on 13.2 says "It's technically still there". So Recover and the Liaisons' Prelude may use the Council either way when it has no agents and no attached card (judges, 2026-12-28 and 2026-12-29).
- Frozen resources and protected Guild cards can't be given, even when a returned Favor forces it (rule 17.2.1.4). Merchant League is the exception above. A forced deal offers only board-slot resources and Merchant League's, and a protected card's price is 0.
- Judge's Chosen uses the Judge's Flagship's Upgrades on their own turn: building ships there (Ship Crane), Slipstream Drive and Control Array (F2404 FAQ: "You could use their Flagship to build ships, Catapult move, tax using Control Array, etc."). An attack with the Flagship collects its starports' dice (the user ruled 2026-12-21). The Chosen builds their own ships at the Judge's Flagship, up to 2 a turn there, apart from their own Ship Crane. With Control Array the Chosen taxes any city in the cluster and gains the resource. The Judge's Slipstream Drive has its own reading, 2026-12-27. The Chosen assigns the attacker's hits, and they may land on the Flagship's Armor and Upgrades (20.4: "When attacking with a Flagship, its Armor and Upgrades are hit like ships").
- Judge's Chosen may repair a damaged Upgrade or Armor on the Judge's Flagship with a Repair action, one piece an action, their pick (judge 205: 14.1.2 calls repairing a ship an action taken with it, and 20.3.2 "When you **repair** your Flagship, repair an Upgrade or Armor.").
- The Green Vault's resources, once the card changes hands or is scrapped, stay in the old holder's Captives unfrozen (card FAQ: "still Captives, but they are no longer frozen"). They still count toward Tyrant, and toward Tycoon as resources (6.2.1). A steal outside battle can take them. A raid can't: the Captives box has no raid cost (7.7.5). Discards like Outrage reach them, and Transfer Asset can give them. They return to the supply when Tyrant scores (6.2.2.1). The Vault comes out only in the third act, so no Intermission follows. Their holder may spend them in a Prelude (the user ruled 2026-12-21).

## Readings from the texts, 2026-12-24

The user confirmed these on 2026-12-24:

- A planet with a Broken World token can break again. Prepare asks only for control (F1104: "Place a Hammer token at a planet you control"). Breaking Worlds then resolves in full, and the objective advances 6 again (F1101B). Planet-Eater Loose breaks a broken planet again too (F1111: "place a Broken World token on the rolled planet").
- Prepare returns only an unflipped Hammer token to the supply. Tokens on their Broken World side stay on the map.

## Readings from the texts, 2026-12-27

- A player short of ships for Mass Uprising or Gatekeepers places all they have, 1 to a system, in the systems they pick (22.3.4: "do the maximum possible"; 22.1.2: "the player taking their turn chooses their order"). BC26 says "place 1 ship in each system of that cluster", and BC08 says "place 1 ship in each gate". Neither says which systems go without.
- The Judge's Chosen may use both Slipstream Drives in one turn, their own and the Judge's, once each. The texts leave this open. The user ruled yes for now. The Judge's Drive moves the Judge's Flagship alone, or other ships from its system.
- A spent Golem can't go on a Rival's Pirate Hoard. The FAQ on 9.3.1 says a card's slots are "reserved only for those resources". The Golems FAQ says "Are Golems resources? Nope!" With no empty slot or Golem Hearth among the Rivals, the spender keeps it.
- A Cartel's Prelude steals 1 resource even when the player's board is full. The resource may go on the player's Pirate Hoard.

## Readings from the audit of verbs, 2026-12-27

The user ruled on Empire Falls, 2026-12-27: all Regents leave at once, and the First Regent when it triggers pays. They lose 1 Power for each resource on the Trust, and the Trust and the tile go to the supply (17.1.3). Josh Yearsley ruled that Leave the Empire applies outside Summits: "Let's apply the **Leave the Empire** rule" ([LederCards/cards#34](https://github.com/LederCards/cards/issues/34), 2024-08-26). The published errata don't have it yet.

The `ruling` skill gave each of these:

- Every cost can use a resource held on a card, and the payer picks which. That covers the Well of Empathy, the Pirate Hoard, Council Sympathizer and a thawed Green Vault. The costs are Cloud Cities, Relic Fence, Tycoon's Charm, Uncovering Clues, Infiltrate, Expand, Forgive, Imperial Sponsor and Transfer Asset. Rule 9.3.1: "These resources can be spent". Transfer Asset and Imperial Sponsor say "you have" and "they have". The judge read "discard" the same way, since the Pirate Hoard has to say "Outrage doesn't discard resources here."
- Elder Broker's Trade takes from and gives from those cards too ("take a resource of that city type from them"). Tax Collectors doesn't: it says "from their player board".
- Frozen resources pay for none of these (13.3.1). Ceasefires is the exception above.
- Forcing a resource off the Well or the Hoard costs 2 Favors, its raid cost (17.2.1.4).
- Nothing prints a raid cost for the Psionic on Council Sympathizer. The judge left its price in Favors open. The user ruled on 2026-12-27 that it can't be forced for now.
- By the same reading, with no judge: Nectar Dealer, Reach Congress, Irregular and the Fated Leaders' discards use resources on cards.
- The Peace and Escalation Demands take resources from the Well of Empathy and the Pirate Hoard too. The First Regent picks the resource (FAQ on 19.2: "The First Regent alone decides which resource to take from any slot"). A card that holds resources has slots for them (9.3.1).
- The Pirate's Resolution spends go to Growing Discontent: "Resources spent and discarded go here, not the supply." What the Pirate returns goes to the supply.
- Arsenal Keepers' Weapons go to the supply when the card leaves, Growing Discontent or not: they "return to the supply" (9.3.1).
- Ships on Blight Hunger go to the Twisted Passage after scoring. The Dead Live takes "all ships that were destroyed this chapter". Its FAQ settles only where they wait.
- Oath of Peace bars the First Regent from putting War on top at the Steward's Act III setup, unless War is on top already ("You cannot change Imperial Policy to War").
- Resettle contains a build, and Bargain contains a secure. So a Copy to either sets off its Liaisons, once (FAQ on 5.2.2). Building an Upgrade, a Bunker or a Free city with a build counts too. So does moving only Blight with a move.
- Council Insiders triggers for each Guild card secured, attached ones included (13.2.2: "also secure").
- A card Finder secures in a Prelude waits for a later Prelude (8.1.2). Noble's "draw and secure" says the same.
- "Scrap this if" applies as soon as it's true. An Unstable card leaves the Court when its Golem leaves play, and Against Hegemony when no Banners are on the map. Agents go home and the Court refills, as in 18.3.3. No text says so outside a Crisis.
- The kit's Rogue Admirals stays with an Outlaw: the kit's card drops that line.
- Execute doesn't "take" a Trophy, so the kit's Well of Empathy ignores it. The Captive is in the play area already (23.1.30).
- Forgive takes the agent on the Outrage slot as the Favor. On a slot Sower of Division filled, that's the Partisan's agent.
- Terror Strike's "all damaged pieces" covers Bunkers, Banners and Cadres.
- Martyr harms its target (13.4). The Truce Law, Feast Day and the Armistice can bar it, and a Ceasefire charges a Weapon.
- Empathy for All triggers once a battle, hits or not (its FAQ). A player with that Outrage already discards the resource again.
- Closed Economy bars Nurture and Tax Riots wherever it bars a Tax. Open Economy lets both tax a city again.
- Dominant Faith limits only the turn a player plays a card ("this turn").
- Highborn and Galactic Bards wait for a player to pick Empath or Blightkin.
- A player who loses slots in the Intermission discards before anyone picks a Fate (9.2.1.1).

## Readings from the fuzz, 2026-12-28

- A player's Power can go below 0, from any loss. The second Power marker is "used in expansions to track negative Power" (2.2.6). Nothing sets a floor. The Intermission halves only Power above 1, so negative Power stays as it is.

## Readings from the audit of the new Fates, 2026-12-28

Two judges agree on the first four. One judge read the rest.

- **A lone Cadre is no Free building** for Book of Liberation, the Armistice, and Disgrace. "Building" means "Cities and starports" (23.1.2). So a Member may attack one and keep their title.
- **The Monarch** has its player influence each card. So Feudal Courts lets them place a Court token on each empty one, except the Imperial Council.
- **Whisperers and Finder** both work when their player declares Tyrant. That player picks the order (22.1.2). Finder can draw the Whisperers just buried.
- **Free States Revolt at a gate** gives any mix of the types Gate Stations gives the city. A city in the Twisted Passage gives Psionic (F2205). A raid on a Free city there gains the same types.
- **Comms Jamming** stops a Ransack from securing the Council, and stops Council Insiders from influencing it. Council Insiders can still flip it to In Session.
- **Freestate Ambitions before Growing Discontent.** The boxes return their resources after scoring, so a supply they refill isn't empty in cleanup.
- **Guild Supremacy** counts a Weapon card twice for Tyrant under The Mighty Do What They Will.
- **The Socialite's Resolution** scraps only the Socialite's own Auditors. The Councilor's stay.
- **Starport Strikes** doesn't damage a ship a Member builds with a Free starport. The Commonwealth's "always placed fresh" is the narrower line.

Two judges agree on these too:

- **A Bunker** is a Loyal piece. So a Rival can choose the Survivalist as defender at a lone Bunker, and the Survivalist can build there.
- **A gate with a Passage** sends any piece placed on it to the Twisted Passage, a second ship included (F2205). That covers Gatekeepers, Mass Uprising, Peace Dividends and Spore Guides' Seed.
- **The ships that break a gate** stop in the Twisted Passage: "The ships end their Catapult move" (F2203).
- **The Twisted Passage** protects Rivals from a secured Starport Strikes and from the Warrior Golem. Parade Fleets can place ships there.
- **Passage Storms** stays in its own spot when secured, and the Court draws no card. When a player secures the card above it, it slides into that card's spot. One judge would draw a card there.
- **A Commonwealth win** gives the Survivalist the same share as every Member. Vow of Survival doesn't cut it. Keep the People Safe advances only if the Survivalist's own count is first with no tie.
- **Judge's Chosen against the Commonwealth.** With Campaign Kit One, a Chosen who isn't a Member wins the tie.
- **Conspiracies** count Guild Supremacy.
- **Conspiracies with all 8 placed.** The Conspirator may still declare (judge 226). "You cannot declare an ambition if there are no Available markers" is the card's only limit, and 22.3.4 says to "do the maximum possible". The zero marker goes on the lead card. Cards like Farseers work.
- **Actions on a player's own consent** in a Summit don't count against the engine's cap on proposals (judge 225): Broker Peace, Shape Policy, Forgive, and Honor. "All players may take any number of Negotiation actions" (17.2).
- **Captive Release.** The First Regent controls Empire-controlled systems for events (14.1.3), so they can choose a Bunker there.
- **Shatter the Relics.** The Redeemer picks which Relics to scrap.
- **Broker Peace and Forgive** are open to every player. A player who controls 2 systems Brokers Peace alone. They can return a Favor in place of a Rival's consent without having called the Summit. Any caller can force a Forgive with a Psionic.
- **Pirate Fleet** limits a raid to resources only when the raid dice needed the card. Its "damaged defending ship" counts the damaged Imperial ships that defend with a Regent (14.3.3).
- **Feudal Law** looks at the Fief when the attacker chooses a defender. So razing the Seat's city still Provokes Outrage of all three types.
- **Harvest** works with an empty supply, and gains nothing.
- **Rumors of the Haven** gives one agent a battle.
- **Witnesses** move in any number from one system with one Move.
- **Abduct** counts every Rival agent, those it can't capture included.
- **Golems Sate Their Appetite** takes a card from the Court only if the player had no Guild card at the start.
- **Guild Fair** secures what Spirit of Freedom allows, and nothing Feudal Courts forbids.
- **Predictive Sensors** can move a Flagship.
- **Admin Union** can't take an Event card.
- **Rogue Admirals.** The First Regent takes a Regent's ships lost to the Empire as Trophies, as they do an Outlaw's (the designer, LederCards/cards#106, on 14.4.1.1).
- **Annex** works for a player with a Flagship. 20.2.2 bars only building.

From the audits of the base game, leaders, lore and the second Court deck, 2026-12-28. Both judges agree unless a line says otherwise:

- **The last pass** still hands the initiative on, and then the chapter ends. "When you pass the initiative, give the initiative marker to the next clockwise player who has any cards in their hand" (5.1.2). So that player leads the next chapter and wins ties (the user agreed, 2026-12-28). HRF leaves the marker with the last player to pass.
- **Spending a resource with no effect** is allowed in the Prelude, an Outraged one included (FAQ on 9.1). A spent resource's action is optional: 9.1 says "to optionally use their actions".
- Guild cards discarded together, by an Outrage or by Unions at a round's end, should go in the order picked by the player taking a turn, or else by the player with initiative (22.1.2). The engine keeps a fixed order, as a simplification the user chose on 2026-12-29. It changed which card Guild Investigators or Guild Conspiracy took 15 times in 5,356 campaigns with Campaign Kit One, and a question would come up in about 1 of 7.
- **Breaking the Faith** pays for a Believer's city destroyed by a Cadre's Strike. The player who takes the Strike destroys the city. Free Cadres (RA02) lists what a Cadre's hits don't do, and Breaking the Faith isn't on it (a judge, 2026-12-29).
- **A steal outside battle** takes any copy of the resource. The thief picks between slots that cost a raid different keys.
- **Guild Struggle in a Ransack.** The card it steals survives the battle's later Outrage. The FAQ on 7.7.4 covers "anything I take from Ransacking the Court".
- **Generous** is a cost the Feastbringer pays before the declaration. So a card they give does nothing for it: no Farseers, and no Secret Order.
- **Connected.** No card it draws works on the declaration that drew it. The same goes for a card Seeker draws.
- **Noble with Parade-Masters** scores second place's Power too. _Proud_ asks only for first place with no tie.
- **Gate Ports** captures from the player whose color the ships are. Imperial ships are nobody's, so moving them alone gives up no agent.
- **Tax Riots in the Court.** A player short of agents taxes as many Loyal cities as they have agents, and picks which. That matters for the Imperator's Empire Builder.
- **Warlord's Cruelty and Tax Riots, secured.** It taxes a city again. The judges split. The one who said no found that Warlord's Cruelty would then never do anything.
- **Seeker declared with the lead card.** The card it secures works in that turn's Prelude. The judges split. The FAQ on turn order puts declaring before the Prelude. The engine follows that.

These come from the designer's answers on GitHub (`rules/github.yml`), with two judges on the cases beside them:

- **Break World and a Bunker.** The Bunker is destroyed, so a Rival who breaks the world scraps one of the Survivalist's Captives. Nobody scraps one when Planet-Eater Loose breaks it.
- **Ideals on Edenguard and Blightkin.** A Faithful card's declaration puts an Ideal on the tile when it has none and one of the 5 markers is left. The tile's Ideal bars it like any box's.
- **Conspiracies on Edenguard and Blightkin.** Each tile is a box of its own (the user ruled 2026-12-28: "they come with pieces that are clearly boxes"). The Conspirator may declare either ambition in place of Tycoon or Empath, and may pick either tile after securing. A Conspiracy there concerns only that ambition.
- **Self-hits** harm nobody. The defender still takes the ships as Trophies. Intercepts are the defender's harm. The judges split on intercepts.
- **Tool-Priests** summon at a system their player controls when a Flagship there has a city, whoever owns the Flagship (LederCards/cards#162).
- **Taking a resource** lets the taker rearrange their slots, wherever the resource goes (LederCards/cards#176). That includes Merchant League and Council Sympathizer.
- **Freedom Fighters** can't be used at all where it would destroy a Member's ship, for a Member under an Armistice (LederCards/cards#102).
- **A Liaison on a Copy** pays only for the Copy's own pip (F802's FAQ, LederCards/cards#118). An extra pip gained before that one is spent may go first.
- **The Pirate Hoard** has no limit on steals. An Interest can steal any number onto it, once the supply runs out (LederCards/cards#111).
- **Several cards attached to one Court card.** When it leaves, the first attached card slides in. The rest stay attached to that one (LederCards/cards#61).
- **The event dice.** Empath's Vision lets the player with initiative reroll the event die, the number die or both, once, for Event cards and Court Crises. It doesn't touch Planet-Eater Loose's Crisis.
- **Cloud Cities** takes any resource a Loyal card lets its player spend as the planet's.
- **Uncovering Clues** takes any resource when a Loyal card lets its player spend it as a type the cluster lacks (Josh Yearsley, LederCards/cards#84: "literally the new resource"; the user, 2026-12-31).
- **The Young Light, The Prodigal One and The Prophet** (F816, F818, F825) go beside any face-up Faithful card, or their player's own facedown one. The text also covers a Rival's facedown card ("Even one that's face down!"). It doesn't say how anyone learns that the card is Faithful. So the engine never offers one, and it stays secret (the user ruled 2026-12-28). A viable alternative, the user says: offer a Rival's facedown Faithful card too, with no undo once that reveals it.
- **"Your" card in a Resolution** means one its player has. The Steward's Dealmakers, the Advocate's Guild Overseers, the Caretaker's Stone-Speakers, the Pirate's Pirate Fleet and the Peacekeeper's Arsenal Keepers stay with a Rival who took them. Josh Yearsley ruled on the Steward (LederCards/cards#144). The user took his answer on 2026-12-28, in place of a ruling of 2026-12-07. Both judges carry it over to the other four.
- **Voice of Triumph and Cartels.** Each Cartel makes Rivals discard after it scores any ambition, before the cleanup.

## Readings from the audits of the base game and Act I, 2026-12-28

Judges ruled on these from the texts.

The base game:

- A Regent who declares before they play a card this round can't place an Outlaw title. The title goes "on your played card".
- The First Regent picks which copy of a resource a Demand takes, when the copies cost a raid different keys (FAQ on 19.2: "alone decides which resource to take from any slot"). The payer can't rearrange first (FAQ on 9.2.1). The holder of Tax Collectors picks the same way ("you may take the resource from their player board").
- Requisition Ships is one choice: a ship of every Regent who has one at their starport, or none. "You may replace a ship of each Regent" puts the "may" before "each". Use Imperial Foundries says "for each" first, so it's a choice per item. Two judges agree.
- The Admiral advances for Trophies when Railgun Arrays destroyed the attacking Imperial ship before the dice. The ship was added as an attacker, and the card says "the Imperial ship can be destroyed".
- Keeper's Trust on the First Regent covers the Imperial Trust. An Outlaw's steal with the Council is one steal, so it's checked once, as the steal begins (by analogy with the designer's answer in LederCards/cards#186). It covers Council Inquisitor's steal too.
- Connected with an empty Court deck secures nothing, even with Pragmatic Politics. No card "would" be secured, so there's none to replace.
- A second Outrage in a battle discards what a leader's ability brought after the first ransack, like Ambitious's resource or Connected's Guild card. The FAQ on 7.7.4 spares only what you "take from Ransacking the Court or raiding in the same battle".
- When a supply runs out during setup, the last player in turn order goes without the resource (11.1.5, 22.1.1).
- A returning city that covers a resource slot lets its owner rearrange (9.2.1.1).
- Turn order counts from the player with initiative, so from a player who seized it this round (22.1.1, 23.1.32: "Starting with the player with initiative and going clockwise").
- Destroying a gate city with no type still ransacks the Court (7.7.4). The card FAQ takes away only its Outrage.
- An attacker who destroys a city must secure a card with the defender's agents, even a lone Vox they don't want. 7.7.4.2 says "Secure", with no "may".
- After the hits, each destroyed city provokes Outrage and then ransacks. The raid comes last (7.7.1.4, and the FAQs on 7.7.1 and 7.7.4).
- A battle with 0 dice is legal: 7.7.1.3 says "you may collect". The engine offers one only when something would work after it (the user's ruling, 2026-12-28): Repair Drones, Resilient on either side, Tactical, Fixer Crew or Elite Pilots. Committed can't, since it collects 2 extra dice. It rolls nothing, so the player can undo it.
- [Fire Rifles](https://buriedgiant.visnup.com/arcs/c/ARCS-L02) may roll fewer dice than it could.
- Committed's 2 dice and Gatekeepers' are collected even when Railgun Arrays destroyed the last attacking ship. Their hits still count, and no raid is possible.
- [Relic Fence](https://buriedgiant.visnup.com/arcs/c/ARCS-BC24) may discard a Relic: "1 resource" names no type. It may also discard with no Relic in supply, and gains nothing.
- An Outrage provoked in a battle never discards a Guild card ransacked in that battle, Outrage Spreads' included (card FAQ).
- A pip ends the Prelude and returns what it spent (8.1.2). So a pip's Manufacture or Synthesize can gain that token.
- At 5 players, a Mandate that Pivots isn't of the lead card's suit (5.2.2.3). So a Union can't go beside it.
- The player may build a ship with none in supply (FAQ on 7.2.1). Nothing is placed and the starport isn't used up. The engine offers it only to an Overseer who can still use Ruthless.

Leaders & Lore:

- The player orders two effects of one declaration (22.1.2): [Farseers](https://buriedgiant.visnup.com/arcs/c/ARCS-BC17) with Bold, Ambitious or Connected.
- [Tyrant's Authority](https://buriedgiant.visnup.com/arcs/c/ARCS-L26) may annex the player's own building: "any city or starport you control". It still needs one of that kind in supply (card FAQ).
- Mythic places whichever copy of a resource the player picks: "1 resource you have".
- The Shaper discards what doesn't fit before Mythic. 9.2.1 makes the discard part of the gain, and Mythic comes "after you tax".
- The Overseer discards what doesn't fit before the offer of Ruthless on a tax, for the same reason (the user's ruling, 2027-01-02). The other reading was that Ruthless's "take that action again" is part of the tax, so both taxes finish first.
- The Archivist picks Learned's lore right after the draft, before the hands are dealt. The base FAQ says "Perform the setup steps given by Leader cards after drafting everything. (For example, the Archivist prompts you to gain lore cards.)" 11.1.6 comes before the hands too. The user ruled on 2026-12-31, against a judge's reading of "After setup".
- Ruthless may hit the Rival's starport that Empath's Bond built at: "a starport".
- An action that a card grants can't become a new action, like Execute or Guide. 8.2 allows one only "by spending an action pip or resource". That covers Influential, Bold, Tactical, Charismatic, Beloved, Warlord's Terror and Tyrant's Ego. Two judges agreed. Moving Blight or Witnesses is still a Move (F2102, F1304 and F1402 bold **move**).
- The Anarchist with [Warlord's Cruelty](https://buriedgiant.visnup.com/arcs/c/ARCS-L23) may tax the same empty slot twice. Whether or not the slot counts as a city, nothing limits the second tax.
- The Anarchist may tax a Rival city through [Empath's Bond](https://buriedgiant.visnup.com/arcs/c/ARCS-L20). A Rival city taxed "like it is Loyal" is still a Rival city (FAQ on 23.1.15).
- Cloud Cities' cost is spending (card FAQ). Paid in the Prelude, it returns to the supply at the Prelude's end (8.1.2).

Act I and Campaign Kit One:

- With the kit, starting placements follow the initiative the Steward or the Admiral took in setup. 3.2.2.3 comes before 3.2.2.7. The same goes for the Regent the Councilor chooses.
- When Imperial ships run short for the kit's Escalation, the player with initiative picks which Regents' starports get them (22.1.2). The same goes for Requisition Ships.
- An Event card doesn't resolve once the Council was secured that round, even if the Council flipped back (16.2.2).
- A Vox card drawn during the Court Crises waits for the next Crises. Its space has already been passed (18.3, 18.3.3).
- When an Outlaw title and an Event card both resolve at the end of a round, the player with initiative orders them (22.1.2).
- Fire Rifles hits only the chosen defender's pieces. Imperial ships beside a Regent take none (14.3.3 is about battles).
- Imperial Officers build at a planet with only Imperial ships: "build at them" (14.1.2). Their Imperial ships Catapult on alone, and may leave Loyal ships at a gate (7.3.2).
- A Regent raids when only Imperial ships survive the attack (14.3.2, 7.7.5).
- Golem Beacon takes every Golem the Caretaker controls. The card gives no "may".
- Tycoon counts two resources. The Partisan with Outrage in either doesn't advance for it. The judge called this close.
- A spent Golem leaves its slot before its action (LederCards/cards#54).
- The Magnate advances for a like-for-like trade. They don't for a resource they gave in the same Summit's Call to Order.
- Faithful Disciples counts any Faithful card its player played, whatever they discarded to seize.
- The Magnate advances when a Rival gives back one of the Magnate's own agents from an earlier Summit. The exception covers only what they gave in this one.

## Rulings from the texts, 2026-12-28

Judges ruled on these from the texts, after a comparison with [open-arcs](https://github.com/willhaywood/open-arcs).

- A Cartel discarded to steal loses its supply first (9.3.1). So Keeper's Trust doesn't count that supply against the steal.
- A Peacekeeper who is First Regent collects War's Demand under Imperial Quorum. Oath of Peace bars "enforce", and the Quorum says "collects the Demand". They return the Trophies and keep the Captives.
- The Doctrine flips in Act III's setup without a Believer. F822 says so with no condition.
- Empath's Vision can't reroll the Twisted Passage's die. F2205 names no roller, as in the FAQ on Planet-Eater Loose. This one is close. The user kept it for now on 2026-12-30.
- The Judge's Chosen can't build a city where only the Judge's ships are. The ships aren't Loyal to them (7.2.1, 23.1.15).
- War's Demand can take the Green Vault's Material and Fuel, since they're Captives. They go to the First Regent's Captives box (19.2.2), and they aren't frozen there.

## Readings from the records audit, 2026-12-30

The audit read every card record against the card's printed words. Judges ruled on questions 195 to 204.

- A Resolution card's choices come in step A of the Intermission, before the Court and the pieces are cleared (21: "Resolve all of the following steps in order."). Players answer in turn order. That covers the Pathfinder's Upgrade, the Pirate's Hoard, and the Radical's Vox card. An Upgrade the Pathfinder builds in a system they don't control is damaged, and step D destroys it.
- [Guilds Decry Terror](https://buriedgiant.visnup.com/arcs/c/ARCS-F619) with Diplomatic Fiasco in neither the Court nor its deck still flips the Council to In Session and shuffles the Court deck (judge 201: "nothing makes it depend on the attach"). With Diplomatic Fiasco in the Court, or attached to a card there, it only shuffles the deck: "Shuffle the Court deck." is a sentence of its own (judge 227), and "all the attached cards are considered to be in the Court" (LederCards/cards#61).
- In a game with Campaign Kit One, [Blight Panic](https://buriedgiant.visnup.com/arcs/c/ARCS-F1310) keeps its printed When Secured: the kit has no Blight Panic. The Blight Speaker's [Blight Looms](https://buriedgiant.visnup.com/arcs/c/ARCS-F1311) keeps its own too (judge 203: "The kit's Blight Looms replaces only the starting Vox (CC15)").
- Founder of the Commonwealth (F213) and the Commonwealth Ambition marker stay with a Founder who completes Act II and takes a new Fate (judge 198: "Only the failed branch of F223 scraps F213 and the marker."). `founder` holds the seat.
- The Founder may place the Commonwealth Ambition marker on Edenguard or Blightkin (judge 199: "Declaring Edenguard or Blightkin is declaring an ambition"). The tile then scores as F214 says.
- [Pilgrims](https://buriedgiant.visnup.com/arcs/c/ARCS-F908)' moves are one Prelude action, once a turn ("You cannot interrupt this Prelude action with other ones, like spending Fuel."). After the first Pilgrim moves, the player moves others or ends the action. No Pilgrim moves later that turn.
- [Galactic Bards](https://buriedgiant.visnup.com/arcs/c/ARCS-F610)' declaration may come before the choice to seize by Provoking Outrage too (F610 FAQ: "Either order."). Relic Outrage discards the Bards, so the order matters.
- A secured card and its attached card with a When Secured each resolve in the order the player picks (13.2.2: "If both have When Secured actions, resolve them in either order."). The Council's own When Secured and the Armistice's keep their fixed place.
- [Stone-Speakers](https://buriedgiant.visnup.com/arcs/c/ARCS-F504) on a declaration made before the choice to seize ends that choice too ("you may end your turn immediately").
- [Dealmakers](https://buriedgiant.visnup.com/arcs/c/ARCS-F103)' Bargain may choose a card that a Rival could secure only on a tie with Spirit of Freedom (judge 202: "Spirit of Freedom gives the Rival that capability"). The tied Rival's agents return to their supply.
- [Claims of Nobility](https://buriedgiant.visnup.com/arcs/c/ARCS-F1602)' Crisis is an event. So its "city you control" counts a First Regent's city in an Empire-controlled system (14.1.3). The Claim Fief action on a turn goes by ordinary control.
- [Spore Guides](https://buriedgiant.visnup.com/arcs/c/ARCS-F2103)' Seed lets the Naturalist return more agents than the roll needs ("For each Loyal agent you choose to return"). Each agent changes the roll by 1 either way, so the extra ones come 2 at a time.
- [Vow of Survival](https://buriedgiant.visnup.com/arcs/c/ARCS-F1802) with Tax Riots in the Court: a Survivalist who wins Tyrant loses second place's Power (judge 195: "Vow picks which marker value pays out (second place). Tax Riots sets that value's sign (negative).").
- Monopoly Consent (F319) and Guild Negotiations (F414): a Favor returned to force the holder's consent covers one Transfer (judge 200: "One returned Favor forces consent for one Transfer, the one the caller is forcing in the Call to Order. It does not carry into Negotiations").
- A Witness or a Pilgrim alone makes its player no defender (judge 204: "That leaves no legal defender, so the battle can't be taken."). With a ship or a building there too, the player defends and the token takes no hit. A lone Bunker or Banner still defends: those are harmed like buildings.
- A Clash rolls at most 6 skirmish dice for each player (judge 197: "the formula asks for 1 + 7 = 8 skirmish dice, so the player rolls 6"). Each player rolls their own full count, up to 6, and the players reuse the same dice (judge 206: "Each player rolls their own full count in turn, reusing the same 6 dice, and nobody shares or splits them.").
- An expose rolls a skirmish die for each Spy, however many there are. The user ruled it on 2026-12-30, over judges 197 and 207: "you're not really limited by the supply. you're just using a skirmish die per each spy to get a 50/50 coin flip result." Every Spy becomes a Trophy or a Captive.
- Each Act shuffles its new Fates in with its old ones (the user's ruling, 2026-12-30). Nobody's seat is favored.
- The Psionic on Council Sympathizer (RA12) returns to the supply once the card is gone, and Growing Discontent doesn't take it (9.3.2: "the resources on it return to the supply").

## Readings from the audit of leaders, lore, and Kit Three, 2026-12-31

The audit read the base game's, the leaders', the lore's, and Lost Vaults & Fated Leaders' records against the cards' words. Judges ruled on questions 211 to 223.

- The Quartermaster's Resilient and what the attacker may still do after a battle happen at the same time, so the attacker orders them (22.1.2, judge 211: "Both are after-battle effects, so either order is legal."). The engine asks the attacker when Resilient has a ship to repair and the attacker has Tactical's move, [Elite Pilots](https://buriedgiant.visnup.com/arcs/c/ARCS-KC10)' move, or [Repair Crews](https://buriedgiant.visnup.com/arcs/c/ARCS-KC04) left. Resilient counts starports when it resolves. Repair Drones always goes before Resilient and before the attacker's move: the repair first never costs the attacker. Beloved's influence changes no ship, so its place doesn't matter.
- Just, Violent, and Academic leave third place's Power alone with 5 players (judge 212: "Each ability names only second place (nothing) and first place (second-place Power), so third place falls under neither.").
- [Logistics Chief](https://buriedgiant.visnup.com/arcs/c/ARCS-KC09) places ships from any systems, in any order ("place any Loyal ships on the map at Loyal starports"). A ship it placed stays where it went.
- The Imperator rearranges their resources when a starport returns and covers a slot ("Starports leave and return to your board exactly like cities."; 9.2.1.1). Living Structures' Prune of a starport into a city returns the starport, so it asks too.
- Smuggle, Siphon, and Hijack's gain take the last resource of their type when the same Prelude spent it (8.1.1: the Prelude "ends once you spend an action pip", and 8.1.2 returns what it spent then). Manufacture and Synthesize already did.
- The Oracle orders Prescient among their other powers on a declaration: Seeker, the Auditors, their artifacts, and Evergreen Vaults (22.1.2, and "A declaration by any means" above). Its questions are choices in the same list. [Farseers](https://buriedgiant.visnup.com/arcs/c/ARCS-BC17) still comes before that list.
- Hijack's gain and its steal are one action for Efficient ("Hijack (Battle): Gain or steal 1 Weapon."; Efficient: "a second action that is the same as the first"). A Brainbox who gains may then steal, and the other way round.
- [Pillager Gang](https://buriedgiant.visnup.com/arcs/c/ARCS-KC15)'s second tax is the same tax again. After a tax through Empath's Bond it takes no Captive either ("tax it again"; L20: "Don't take Captives.").
- A Guild card taken in a battle survives that battle's later Outrage, however it came: ransacked, raided, or taken by a ransacked Vox like [War Propaganda](https://buriedgiant.visnup.com/arcs/c/ARCS-KC26) (FAQ on 7.7.4: "does Provoking Outrage discard anything I take from Ransacking the Court or raiding in the same battle?" "Nope!"). That covers a ransacked [Brainwasher](https://buriedgiant.visnup.com/arcs/c/ARCS-KC18) too (judge 216: "the 7.7.4 FAQ says that Outrage discards nothing taken from Ransacking"). A later battle's Outrage discards it.
- After a Mandate lead, the Schemer's Crafty may reveal any card but a Mandate ("a card from your hand that you could have played to Surpass"; the Mandate: "any card may Surpass it").
- [Herald's Trumpet](https://buriedgiant.visnup.com/arcs/c/ARCS-KA09)'s scoring is a scoring. The Cartels' Rivals discard right after it, and again at the chapter's end (judge 214: "Each Trumpet scoring is a scoring (6.2.1), so "After scoring" triggers right after it. The end-of-chapter scoring is a second scoring, so it triggers again."). Lavish discards Fuel after the Trumpet when it scored Tycoon. At the chapter's end Lavish acts only if Tycoon scores then, by a marker in its box or by Emperor's Writ. The Trumpet's ambitions still count as scored in cleanup, as above: Captives and Trophies go home.
- Emperor's Writ scores again an ambition that the Trumpet scored that chapter (judge 215: "at end-of-chapter scoring that ambition has no marker in its box and counts as undeclared").
- Messy doesn't stop a Mandate that Pivots on a Construction lead from repairing (judge 217: "the pip is a Mandate pip, not a Construction pip"). A Copy of a Construction card still spends a Construction pip, as above.
- Under Cordial Politics a Rival may give a matching Material or Fuel from their Captives (judge 219: "Evergreen Vaults restricts only spending and Outrage discards. Give and spend are different terms"). The securer takes it into a resource slot.
- Chaotic Politics' cleanup refills the Court to its size, one fewer card than the game's, as far as the deck goes (judge 220: ""Refill the Court" is addressed to the Court as a whole, not to each removed slot"). A Court left short by an empty deck fills up again once cards are back in the deck.
- The Anarchist with Empath's Bond has two taxes of a Rival city they don't control in a system with Loyal ships (judge 221: "Two independent permissions apply, and the player may tax under either one."). Inspiring's tax takes a Captive (rule 7.1.1.3). Empath's Bond's tax takes none (FAQ on 23.1.15). The city still taxes once a turn. This is the one city with two taxes: a Rival city the player controls keeps its one tax, as above. The user agreed on 2026-12-31.
- A Refugees card with a Spy is scrapped when its holder has the Planet Hammer (judge 222: "Spies blocks only discarding and scrapping is a different action."). The Spy goes home to its owner's supply (rule 22.3.3).
- Planting Banners is scrapped as soon as its holder has no Flagship (judge 223: "a standing condition that applies as soon as it becomes true"). Changing Fates keeps the card (21.6.2.1). Resettling in a C Fate's setup takes the Flagship away (20.7.1), and the card goes then. The Banners on the map stay there. They stay that player's Loyal pieces (the user ruled 2026-12-31). No text says so: only the scrapped card calls them Loyal, and the judge left it open. No text gives a Banner that is nobody's a defender either. The question is open at [buriedgiantstudios/cards#16](https://github.com/buriedgiantstudios/cards/issues/16). Players on Discord mostly play them as Loyal (Woodland Warriors #arcs-rules, 2025-10-24), and Haunt Roll Fail does too.
- Glass Diadem returns any mix of one Rival's Trophies and Captives (judge 218: "The card sets one total, the Chapter number"). The engine already asked piece by piece.

## Not in the engine yet

`TODO.md` has the work each needs.

These are campaign rules:

- A Summit deal among three or more players (rule 17.2.2: "with any players").
- A player with no ships places 3 at a gate in step D of the Intermission (FAQ on rule 20.1.1). The engine places them with their Flagship.
