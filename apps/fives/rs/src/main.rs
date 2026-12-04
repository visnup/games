// A port of apps/fives' engine, default player, learned player and playouts, to time against
// scripts/bench.ts. Same seeds, same games: the checksum must match.
use std::rc::Rc;
mod rollout;

const TARGET: i32 = 25;
const HANDS: i32 = 4;
const TRUMP: u8 = 2; // COLORS: blue, green, silver, magenta
const MAGENTA: u8 = 3;
const BACK: u8 = 52;

fn color(c: u8) -> u8 {
    if c < 39 { c / 13 } else { MAGENTA }
}
fn value(c: u8) -> i32 {
    match c {
        52 => 5,
        0..39 => (c % 13 + 1) as i32,
        _ => {
            let v = (c - 39) as i32;
            if v < 5 { v } else { v + 1 }
        }
    }
}
fn deck(players: usize) -> impl Iterator<Item = u8> {
    (0..52u8).filter(move |&c| players == 4 || value(c) < 10)
}

#[derive(Clone, Copy, PartialEq)]
struct Play {
    card: u8,
    down: bool,
}
fn face(p: Play) -> u8 {
    if p.down { BACK } else { p.card }
}
fn beats(a: u8, b: u8, led: u8) -> bool {
    if color(a) == color(b) { value(a) > value(b) } else { color(a) == TRUMP || (color(a) == led && color(b) != TRUMP) }
}

#[derive(Clone)]
struct Mulberry(u32);
impl Mulberry {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b79f5);
        let s = self.0;
        let mut t = (s ^ (s >> 15)).wrapping_mul(1 | s);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        (t ^ (t >> 14)) as f64 / 4294967296.0
    }
    fn seed(&mut self) -> u32 {
        (self.next() * 4294967296.0).floor() as u32
    }
}
fn shuffle(xs: &[u8], rng: &mut Mulberry) -> Vec<u8> {
    let mut a = xs.to_vec();
    for i in (1..a.len()).rev() {
        let j = (rng.next() * (i + 1) as f64).floor() as usize;
        a.swap(i, j);
    }
    a
}

#[derive(Clone)]
struct Player {
    seat: usize,
    hand: Vec<u8>,
    won: Vec<Play>,
    chips: i32,
    points: i32,
    voids: Vec<u8>,
    hidden: Vec<u8>,
}

#[derive(Clone, Copy)]
struct Node {
    threshold: f64,
    right: u32,
    feature: i32,
}

struct Forest {
    roots: Vec<i32>,
    nodes: Vec<Node>,
    v: i32,
    widest: usize,
    compiled: Option<fn(&[f64]) -> f64>,
}

#[derive(Clone)]
enum Policy {
    Default,
    Learned(Rc<Forest>),
    Playouts { n: usize, rng: Mulberry, rollout: Box<Policy>, hands: i32 },
}

struct Game {
    players: Vec<Player>,
    policies: Vec<Policy>,
    rng: Mulberry,
    hand: i32,
    trick: Vec<(usize, Play)>,
    current: usize,
    pot: i32,
    seen: Vec<u8>,
    played: i32,
    winners: Option<Vec<usize>>,
}

impl Game {
    fn new(players: usize, rng: Mulberry, policies: Vec<Policy>) -> Game {
        let mut g = Game {
            players: (0..players).map(|seat| Player { seat, hand: vec![], won: vec![], chips: 5, points: 0, voids: vec![], hidden: vec![] }).collect(),
            policies,
            rng,
            hand: 0,
            trick: vec![],
            current: 0,
            pot: 0,
            seen: vec![],
            played: 0,
            winners: None,
        };
        g.deal();
        g
    }
    fn clone_state(&self) -> Game {
        Game {
            players: self.players.clone(),
            policies: vec![],
            rng: self.rng.clone(),
            hand: self.hand,
            trick: self.trick.clone(),
            current: self.current,
            pot: self.pot,
            seen: self.seen.clone(),
            played: self.played,
            winners: self.winners.clone(),
        }
    }
    fn deal(&mut self) {
        self.hand += 1;
        let n = self.players.len();
        let d: Vec<u8> = deck(n).collect();
        let cards = shuffle(&d, &mut self.rng);
        let k = cards.len() / n;
        for (i, p) in self.players.iter_mut().enumerate() {
            p.hand = cards[i * k..(i + 1) * k].to_vec();
            p.won.clear();
            p.points = 0;
            p.voids.clear();
            p.hidden.clear();
        }
        self.seen.clear();
        self.trick.clear();
        self.current = self.players.iter().find(|p| p.hand.contains(&39)).unwrap().seat;
    }
    fn led(&self) -> Option<u8> {
        self.trick.first().map(|t| color(face(t.1)))
    }
    fn taking(&self) -> usize {
        let led = self.led().unwrap();
        let mut best = self.trick[0];
        for &t in &self.trick {
            if beats(face(t.1), face(best.1), led) {
                best = t;
            }
        }
        best.0
    }
    fn legal(&self, seat: usize) -> Vec<Play> {
        let p = &self.players[seat];
        let led = self.led();
        let back = !self.trick.iter().any(|t| t.1.down);
        let follow = led.map_or(0, |l| p.hand.iter().filter(|&&c| color(c) == l).count());
        let mut out = Vec::with_capacity(p.hand.len() * 2);
        for &card in &p.hand {
            if follow == 0 || Some(color(card)) == led {
                out.push(Play { card, down: false });
            }
        }
        if back {
            for &card in &p.hand {
                if follow == 0 || led == Some(MAGENTA) || (follow == 1 && Some(color(card)) == led) {
                    out.push(Play { card, down: true });
                }
            }
        }
        out
    }
    fn step(&mut self, play: Play) {
        let n = self.players.len();
        let led = self.led();
        let cur = self.current;
        let p = &mut self.players[cur];
        let i = p.hand.iter().position(|&c| c == play.card).expect("not in hand");
        p.hand.remove(i);
        if play.down { p.hidden.push(play.card) } else { self.seen.push(play.card) }
        if let Some(l) = led {
            if color(face(play)) != l && !(l == MAGENTA && play.down) && !p.voids.contains(&l) {
                p.voids.push(l);
            }
        }
        let empty = p.hand.is_empty();
        self.trick.push((cur, play));
        self.played += 1;
        if self.trick.len() < n {
            self.current = (cur + 1) % n;
            return;
        }
        let w = self.taking();
        let won = self.trick.iter().find(|t| t.0 == w).unwrap().1;
        self.players[w].won.push(won);
        self.players[w].points += value(face(won));
        self.trick.clear();
        self.current = w;
        if empty {
            self.score();
        }
    }
    fn score(&mut self) {
        let n = self.players.len() as i32;
        let totals: Vec<i32> = self.players.iter().map(|p| p.points).collect();
        let mut gained = vec![0; self.players.len()];
        let fine: Vec<usize> = (0..self.players.len()).filter(|&s| totals[s] <= TARGET).collect();
        for &p in &fine {
            let place = fine.iter().filter(|&&q| totals[q] >= totals[p]).count() as i32;
            gained[p] += (n - place).max(0) + (totals[p] == TARGET) as i32;
        }
        let top = fine.iter().map(|&p| totals[p]).fold(-1, i32::max);
        let best: Vec<usize> = fine.iter().copied().filter(|&p| totals[p] == top).collect();
        let mut pot = self.pot;
        for p in &self.players {
            if totals[p.seat] > TARGET && p.chips > 0 {
                gained[p.seat] -= 1;
                pot += 1;
            }
        }
        if best.len() == 1 {
            gained[best[0]] += pot;
            pot = 0;
        }
        for p in &mut self.players {
            p.chips += gained[p.seat];
        }
        self.pot = if self.hand == HANDS { 0 } else { pot };
        if self.hand < HANDS {
            return self.deal();
        }
        let key = |p: &Player| (p.chips, if totals[p.seat] <= TARGET { totals[p.seat] } else { -1 });
        let mut best = key(&self.players[0]);
        for p in &self.players[1..] {
            let k = key(p);
            if k.0 > best.0 || (k.0 == best.0 && k.1 > best.1) {
                best = k;
            }
        }
        self.winners = Some(self.players.iter().filter(|p| key(p) == best).map(|p| p.seat).collect());
    }
    fn run(&mut self, play: Option<Play>, hands: i32) {
        if let Some(play) = play {
            self.step(play);
        }
        let until = self.hand + hands;
        while self.winners.is_none() && self.hand < until {
            let mut policies = std::mem::take(&mut self.policies);
            let cur = self.current;
            let play = policies[cur].play(self, cur);
            self.policies = policies;
            self.step(play);
        }
    }
}

fn others(game: &Game, seat: usize) -> impl Iterator<Item = usize> + Clone {
    let n = game.players.len();
    (0..n - 1).map(move |i| (seat + 1 + i) % n)
}
fn known(game: &Game, seat: usize) -> [bool; 52] {
    let p = &game.players[seat];
    let mut k = [false; 52];
    for &c in p.hand.iter().chain(&game.seen).chain(&p.hidden) {
        k[c as usize] = true;
    }
    k
}
fn unseen(game: &Game, seat: usize) -> Vec<u8> {
    let k = known(game, seat);
    deck(game.players.len()).filter(|&c| !k[c as usize]).collect()
}
fn top(game: &Game, seat: usize) -> [i32; 4] {
    let k = known(game, seat);
    let mut t = [-1; 4];
    for c in deck(game.players.len()) {
        let i = color(c) as usize;
        if !k[c as usize] && value(c) > t[i] {
            t[i] = value(c);
        }
    }
    t
}
fn winning(game: &Game, play: Play) -> bool {
    let f = face(play);
    let led = game.led().unwrap_or(color(f));
    game.trick.iter().all(|t| beats(f, face(t.1), led))
}
fn sure(game: &Game, t: &[i32; 4], play: Play) -> bool {
    if !winning(game, play) {
        return false;
    }
    if game.trick.len() == game.players.len() - 1 {
        return true;
    }
    let f = face(play);
    let led = game.led().unwrap_or(color(f));
    if t[2] > (if color(f) == TRUMP { value(f) } else { -1 }) {
        return false;
    }
    if color(f) != TRUMP && t[led as usize] > value(f) {
        return false;
    }
    !(led == MAGENTA && value(f) < 5 && !play.down && !game.trick.iter().any(|x| x.1.down))
}

fn most(plays: &[Play], score: impl Fn(Play) -> i32, ok: impl Fn(Play) -> bool) -> Option<Play> {
    let mut best = None;
    let mut s = i32::MIN;
    for &x in plays {
        if ok(x) {
            let v = score(x);
            if v >= s {
                best = Some(x);
                s = v;
            }
        }
    }
    best
}
fn least(plays: &[Play], score: impl Fn(Play) -> i32, ok: impl Fn(Play) -> bool) -> Option<Play> {
    let mut best = None;
    let mut s = i32::MAX;
    for &x in plays {
        if ok(x) {
            let v = score(x);
            if v < s {
                best = Some(x);
                s = v;
            }
        }
    }
    best
}
fn fv(x: Play) -> i32 {
    value(face(x))
}

fn default_play(game: &Game, seat: usize) -> Play {
    let plays = game.legal(seat);
    if plays.len() == 1 {
        return plays[0];
    }
    let p = &game.players[seat];
    let room = TARGET - p.points;
    let cv = |x: Play| value(x.card);
    let lead_down = || {
        if !game.trick.is_empty() || room < 5 {
            return None;
        }
        let (mut high, mut low) = (false, false);
        for &c in &p.hand {
            if color(c) == MAGENTA {
                if value(c) > 5 { high = true } else { low = true }
            }
        }
        (if high && !low { most(&plays, cv, |x| x.down && color(x.card) == MAGENTA) } else { None })
            .or_else(|| most(&plays, cv, |x| x.down && color(x.card) == TRUMP))
            .or_else(|| most(&plays, cv, |x| x.down))
    };
    let duck = || {
        if game.trick.is_empty() {
            let low = least(&plays, cv, |x| !x.down);
            if let Some(l) = low {
                if value(l.card) > 5 && (0..5).contains(&room) {
                    if let Some(&d) = plays.iter().find(|x| x.card == l.card && x.down) {
                        return Some(d);
                    }
                }
            }
            return low;
        }
        least(&plays, |x| -value(x.card) * 2 - x.down as i32, |x| !winning(game, x))
    };
    let least_step = || {
        most(&plays, fv, |x| fv(x) <= room - 5)
            .or_else(|| most(&plays, fv, |x| fv(x) <= room))
            .or_else(|| least(&plays, fv, |_| true))
    };
    lead_down().or_else(duck).or_else(least_step).unwrap_or(plays[0])
}

fn board(game: &Game, seat: usize, v: i32, t: [i32; 4], out: &[u8], x: &mut Vec<f64>) {
    let n = game.players.len();
    let p = &game.players[seat];
    let rest = others(game, seat);
    let led = game.led();
    let lead = if game.trick.is_empty() {
        None
    } else {
        let w = game.taking();
        Some(face(game.trick.iter().find(|t| t.0 == w).unwrap().1))
    };
    let chips = rest.clone().map(|q| game.players[q].chips);
    let points = rest.clone().map(|q| game.players[q].points);
    let mut push = |v: f64| x.push(v);
    push(n as f64);
    push(game.hand as f64);
    push((HANDS - game.hand) as f64);
    push(p.hand.len() as f64);
    push(game.trick.len() as f64);
    push((n - 1 - game.trick.len()) as f64);
    push(p.points as f64);
    push((TARGET - p.points) as f64);
    push(p.won.len() as f64);
    push(p.chips as f64);
    push((p.chips - chips.clone().max().unwrap()) as f64);
    push((p.chips - chips.min().unwrap()) as f64);
    push(game.pot as f64);
    push(points.clone().max().unwrap() as f64);
    push(points.min().unwrap() as f64);
    push(rest.clone().filter(|&q| game.players[q].points > TARGET).count() as f64);
    push(rest.clone().filter(|&q| game.players[q].points == TARGET).count() as f64);
    for q in rest.clone() {
        push((TARGET - game.players[q].points) as f64);
    }
    if n == 3 {
        push(99.0);
    }
    for c in 0..4 {
        push((led == Some(c)) as i32 as f64);
    }
    push(lead.map_or(-1, value) as f64);
    push(lead.map_or(0, |l| (color(l) == TRUMP) as i32) as f64);
    push(game.trick.iter().any(|t| t.1.down) as i32 as f64);
    for c in 0..4 {
        push(p.hand.iter().filter(|&&x| color(x) == c).count() as f64);
    }
    for c in 0..4 {
        push(p.hand.iter().filter(|&&x| color(x) == c).map(|&x| value(x)).fold(-1, i32::max) as f64);
    }
    for c in 0..4 {
        push(p.hand.iter().filter(|&&x| color(x) == c).map(|&x| value(x)).fold(99, i32::min) as f64);
    }
    push(p.hand.iter().map(|&x| value(x)).sum::<i32>() as f64);
    for v in t {
        push(v as f64);
    }
    for c in 0..4 {
        push(rest.clone().filter(|&q| game.players[q].voids.contains(&c)).count() as f64);
    }
    if v < 2 {
        return;
    }
    let mut counted: [Vec<i32>; 4] = Default::default();
    for &c in out {
        counted[color(c) as usize].push(value(c));
    }
    for v in &mut counted {
        v.sort_by(|a, b| b.cmp(a));
    }
    let later: Vec<usize> = rest.clone().take(n - 1 - game.trick.len()).collect();
    for v in &counted {
        push(v.len() as f64);
    }
    for v in &counted {
        push(*v.get(1).unwrap_or(&-1) as f64);
    }
    for c in 0..4u8 {
        let hi = *counted[c as usize].first().unwrap_or(&-1);
        push(p.hand.iter().filter(|&&x| color(x) == c && value(x) > hi).count() as f64);
    }
    for q in rest {
        let voids = &game.players[q].voids;
        push(later.contains(&q) as i32 as f64);
        push(led.is_some_and(|l| voids.contains(&l)) as i32 as f64);
        push(voids.contains(&TRUMP) as i32 as f64);
        push(game.players[q].won.len() as f64);
    }
    if n == 3 {
        for _ in 0..4 {
            push(0.0);
        }
    }
    push(led.map_or(-1, |l| counted[l as usize].len() as i32) as f64);
    push(led.map_or(-1, |l| later.iter().filter(|&&q| game.players[q].voids.contains(&l)).count() as i32) as f64);
    push(later.iter().filter(|&&q| game.players[q].voids.contains(&TRUMP)).count() as f64);
}

fn mv(game: &Game, seat: usize, play: Play, is_default: bool, v: i32, t: &[i32; 4], out: &[u8], x: &mut Vec<f64>) {
    let p = &game.players[seat];
    let f = face(play);
    let total = p.points;
    x.push(play.down as i32 as f64);
    for c in 0..4 {
        x.push((color(play.card) == c) as i32 as f64);
    }
    x.push(value(play.card) as f64);
    x.push(value(f) as f64);
    x.push((color(f) == TRUMP) as i32 as f64);
    x.push(winning(game, play) as i32 as f64);
    x.push(sure(game, t, play) as i32 as f64);
    x.push((TARGET - total - value(f)) as f64);
    x.push((total + value(f) > TARGET) as i32 as f64);
    x.push((total + value(f) == TARGET) as i32 as f64);
    x.push(p.hand.iter().filter(|&&c| color(c) == color(play.card) && value(c) > value(play.card)).count() as f64);
    if v >= 2 {
        let led = game.led().unwrap_or(color(f));
        let beaters = out.iter().filter(|&&c| beats(c, f, led)).count();
        let n = game.players.len();
        let later = others(game, seat).take(n - 1 - game.trick.len());
        x.push(out.iter().filter(|&&c| color(c) == color(f) && value(c) > value(f)).count() as f64);
        x.push(beaters as f64);
        x.push((beaters == 0) as i32 as f64);
        x.push(later.filter(|&q| game.players[q].voids.contains(&led) && !game.players[q].voids.contains(&TRUMP)).count() as f64);
        x.push(play.down as i32 as f64);
    }
    x.push(is_default as i32 as f64);
}

fn score_all(forest: &Forest, xs: &[Vec<f64>], shared: usize, out: &mut [f64]) {
    // load() checked every node index
    assert!(xs.iter().all(|x| x.len() > forest.widest));
    let nodes = forest.nodes.as_ptr();
    out.fill(0.0);
    let x0 = &xs[0];
    unsafe {
        for &r in &forest.roots {
            let mut n = *nodes.add(r as usize);
            let mut r = r as usize;
            while n.feature >= 0 && (n.feature as usize) < shared {
                r = if *x0.get_unchecked(n.feature as usize) <= n.threshold { r + 1 } else { n.right as usize };
                n = *nodes.add(r);
            }
            if n.feature < 0 {
                for o in out.iter_mut() {
                    *o += n.threshold;
                }
                continue;
            }
            for (x, o) in xs.iter().zip(out.iter_mut()) {
                let mut m = n;
                let mut i = r;
                while m.feature >= 0 {
                    i = if *x.get_unchecked(m.feature as usize) <= m.threshold { i + 1 } else { m.right as usize };
                    m = *nodes.add(i);
                }
                *o += m.threshold;
            }
        }
    }
}

fn chance(game: &Game, seat: usize) -> f64 {
    const W3: [[f64; 2]; 3] = [[0.824, -0.963], [0.414, -0.02], [0.391, -0.15]];
    const W4: [[f64; 2]; 3] = [[0.661, -0.783], [0.397, -0.173], [0.32, -0.054]];
    let w = (if game.players.len() == 3 { W3 } else { W4 })[(HANDS - game.hand) as usize];
    let e: Vec<f64> = game
        .players
        .iter()
        .map(|q| {
            let top = game.players.iter().all(|r| r.chips <= q.chips) as i32 as f64;
            libm::exp(0.0 + q.chips as f64 * w[0] + top * w[1])
        })
        .collect();
    e[seat] / e.iter().fold(0.0, |a, b| a + b)
}

fn sample(game: &Game, seat: usize, rng: Mulberry, rollout: &Policy) -> Game {
    let mut g = game.clone_state();
    g.rng = rng;
    g.policies = vec![rollout.clone(); g.players.len()];
    let hidden: Vec<usize> = (0..g.players.len()).filter(|&q| q != seat).collect();
    let pool: Vec<u8> = hidden.iter().flat_map(|&q| g.players[q].hand.iter().chain(&g.players[q].hidden).copied()).collect();
    let mut order = hidden.clone();
    order.sort_by(|&a, &b| g.players[b].voids.len().cmp(&g.players[a].voids.len()));
    let mut attempt = 0;
    loop {
        let mut cards = shuffle(&pool, &mut g.rng);
        let mut hands: Vec<Vec<u8>> = vec![vec![]; g.players.len()];
        let mut ok = true;
        for &q in &order {
            let qp = &g.players[q];
            let fits: Vec<u8> = if attempt < 50 { cards.iter().copied().filter(|&c| !qp.voids.contains(&color(c))).collect() } else { cards.clone() };
            if fits.len() < qp.hand.len() {
                ok = false;
                break;
            }
            let hand = fits[..qp.hand.len()].to_vec();
            cards.retain(|c| !hand.contains(c));
            hands[q] = hand;
        }
        attempt += 1;
        if !ok {
            continue;
        }
        for &q in &hidden {
            let k = g.players[q].hidden.len();
            g.players[q].hand = std::mem::take(&mut hands[q]);
            g.players[q].hidden = cards.drain(..k).collect();
        }
        return g;
    }
}

impl Policy {
    fn play(&mut self, game: &Game, seat: usize) -> Play {
        match self {
            Policy::Default => default_play(game, seat),
            Policy::Learned(forest) => {
                let options = game.legal(seat);
                if options.len() == 1 {
                    return options[0];
                }
                let (t, out) = (top(game, seat), unseen(game, seat));
                let mut b = Vec::with_capacity(96);
                board(game, seat, forest.v, t, &out, &mut b);
                let pick = default_play(game, seat);
                let xs: Vec<Vec<f64>> = options
                    .iter()
                    .map(|&m| {
                        let mut x = Vec::with_capacity(b.len() + 24);
                        x.extend_from_slice(&b);
                        mv(game, seat, m, m == pick, forest.v, &t, &out, &mut x);
                        x
                    })
                    .collect();
                let mut s = vec![0.0; xs.len()];
                match forest.compiled {
                    Some(f) => s.iter_mut().zip(&xs).for_each(|(s, x)| *s = f(x)),
                    None => score_all(forest, &xs, b.len(), &mut s),
                }
                let mut best = 0;
                for k in 1..s.len() {
                    if s[k] > s[best] {
                        best = k;
                    }
                }
                options[best]
            }
            Policy::Playouts { n, rng, rollout, hands } => {
                let options = game.legal(seat);
                if options.len() == 1 {
                    return options[0];
                }
                let seeds: Vec<u32> = (0..*n).map(|_| rng.seed()).collect();
                let (mut best, mut most) = (0, -1.0);
                for (m, &option) in options.iter().enumerate() {
                    let mut wins = 0.0;
                    for &s in &seeds {
                        let mut g = sample(game, seat, Mulberry(s), rollout);
                        g.run(Some(option), *hands);
                        wins += match &g.winners {
                            Some(w) => if w.contains(&seat) { 1.0 / w.len() as f64 } else { 0.0 },
                            None => chance(&g, seat),
                        };
                    }
                    if wins > most {
                        best = m;
                        most = wins;
                    }
                }
                options[best]
            }
        }
    }
}

fn base64(s: &str) -> Vec<u8> {
    let val = |c: u8| match c {
        b'A'..=b'Z' => c - b'A',
        b'a'..=b'z' => c - b'a' + 26,
        b'0'..=b'9' => c - b'0' + 52,
        b'+' => 62,
        _ => 63,
    };
    let s = s.trim_end_matches('=').as_bytes();
    let mut out = Vec::with_capacity(s.len() * 3 / 4);
    let (mut acc, mut bits) = (0u32, 0);
    for &c in s {
        acc = acc << 6 | val(c) as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
        }
    }
    out
}

fn load(path: &str) -> Forest {
    let text = std::fs::read_to_string(path).unwrap();
    let b = base64(&text[text.find('"').unwrap() + 1..text.rfind('"').unwrap()]);
    let i32s = |at: usize, n: usize| (0..n).map(|k| i32::from_le_bytes(b[at + 4 * k..at + 4 * k + 4].try_into().unwrap())).collect::<Vec<_>>();
    let head = i32s(0, 3);
    let (nodes, trees) = (head[0] as usize, head[1] as usize);
    let mut at = 16;
    let threshold = (0..nodes).map(|k| f64::from_le_bytes(b[at + 8 * k..at + 8 * k + 8].try_into().unwrap())).collect();
    at += 8 * nodes;
    let roots = i32s(at, trees);
    at += 4 * trees;
    let right = i32s(at, nodes);
    at += 4 * nodes;
    let feature = (0..nodes).map(|k| i16::from_le_bytes(b[at + 2 * k..at + 2 * k + 2].try_into().unwrap())).collect();
    let (threshold, right, feature): (Vec<f64>, Vec<i32>, Vec<i16>) = (threshold, right, feature);
    let nodes: Vec<Node> = (0..nodes).map(|i| Node { threshold: threshold[i], right: right[i] as u32, feature: feature[i] as i32 }).collect();
    for (i, n) in nodes.iter().enumerate() {
        assert!(n.feature < 0 || (i + 1 < nodes.len() && (n.right as usize) < nodes.len()));
    }
    assert!(roots.iter().all(|&r| (r as usize) < nodes.len()));
    let widest = nodes.iter().map(|n| n.feature.max(0) as usize).max().unwrap();
    Forest { roots, nodes, v: head[2], widest, compiled: None }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let n: usize = args.get(1).map_or(200, |a| a.parse().unwrap());
    let kind = args.get(2).map_or("learned", |s| s.as_str());
    let packed = args.get(3).map_or("../src/packed", |s| s.as_str());
    let t0 = std::time::Instant::now();
    let model = (kind == "learned").then(|| Rc::new(load(&format!("{packed}/model.ts"))));
    let rollout = (kind != "learned").then(|| {
        let mut f = load(&format!("{packed}/rollout.ts"));
        if std::env::var("COMPILED").is_ok() {
            f.compiled = Some(rollout::score);
        }
        Rc::new(f)
    });
    let load_ms = t0.elapsed().as_secs_f64() * 1000.0;
    let t0 = std::time::Instant::now();
    let mut sum: i64 = 0;
    for i in 0..n {
        let players = 3 + i % 2;
        let policies = (0..players)
            .map(|s| match kind {
                "default" => Policy::Default,
                "learned" => Policy::Learned(model.clone().unwrap()),
                "rollout" => Policy::Learned(rollout.clone().unwrap()),
                _ if s > 0 => Policy::Learned(rollout.clone().unwrap()),
                _ => Policy::Playouts { n: 16, rng: Mulberry(i as u32), rollout: Box::new(Policy::Learned(rollout.clone().unwrap())), hands: 1 },
            })
            .collect();
        let mut g = Game::new(players, Mulberry(i as u32 + 1), policies);
        g.run(None, HANDS);
        sum += g.winners.unwrap().iter().fold(i as i64, |a, &b| a * 7 + b as i64);
    }
    println!("{kind}: {:.4} ms a game, checksum {sum} (load {load_ms:.0} ms)", t0.elapsed().as_secs_f64() * 1000.0 / n as f64);
}
