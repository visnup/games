import { expect, type Locator, type Page, test as base } from "@playwright/test";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { randomTable } from "kit/words.ts";
import { Campaign } from "../campaign.ts";
import type { takeOver } from "../frozen.ts";
import { type Decision, type Game, mulberry32 } from "../game.ts";
import { name } from "../map.ts";
import { haggle } from "../haggle.ts";
import { replay } from "../replay.ts";
import { ENGINE, FIRST } from "../stretches.ts";

const test = base.extend<object, { chapters: Map<string, Start> }>({
  /** Where each chapter of a campaign among Medium bots starts, by its Act and number, in the first campaign to reach Act III's fourth. */
  chapters: [
    async ({}, provide) => {
      const at = new Map<string, Start>();
      for (let seed = 2; !at.has("3 4"); seed++) {
        const made: number[] = [];
        at.clear();
        replay({ players: 3, seed, bots: ["default", "default", "default"], campaign: true }, [], {}, (g, d, choice) => {
          const key = `${(g as Campaign).era} ${g.chapter}`;
          if (!at.has(key)) at.set(key, { seed, picks: made.slice() });
          made.push(d.options.indexOf(choice));
        });
      }
      await provide(at);
    },
    { scope: "worker", timeout: 10e3 },
  ],
});

const testTable = () => `test-${randomTable()}`;

/** Your board in a game. The lobby says "you" too. */
const yourBoard = (page: Page) => page.locator("section.seat").getByText("you", { exact: true });

/** Sets how fast others' plays show, from the next load, under an id whose account has no speed to put back. */
/** Sets how fast plays show, for the reload after it. The old account could sync its own speed back if this were written sooner. */
const speed = (page: Page, step: string) =>
  page.evaluate((step) => {
    addEventListener("pagehide", () => {
      localStorage.setItem("id", crypto.randomUUID());
      localStorage.setItem("step", step);
    });
  }, step);

test("starts a game against two bots", async ({ page }) => {
  await page.goto(`/${testTable()}`);
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(yourBoard(page)).toBeVisible();
  await expect(page.locator("section.seat").filter({ hasText: "Medium" })).toHaveCount(2);
  await expect(page.getByRole("img", { name: "The map", exact: true })).toBeVisible();
});

/** The left and right columns: something in each, and its +. */
const columns = (page: Page) => [
  { key: "leftSize", over: page.locator("section.seat").first(), more: page.getByRole("button", { name: "Bigger boards and hand" }) },
  { key: "rightSize", over: page.getByRole("heading", { name: /^Court/ }), more: page.getByRole("button", { name: "Bigger Court and log" }) },
];

test("each column has its own size, set by buttons that show on hover and hold still for more clicks", async ({ page }) => {
  await page.setViewportSize({ width: 2000, height: 1200 });
  await page.goto("/-/test/game?seed=3&seat=2&at=20");
  await expect(yourBoard(page)).toBeVisible();
  for (const { key, over, more } of columns(page)) {
    const shown = () => more.evaluate((e) => getComputedStyle(e.parentElement!.parentElement!).opacity);
    const { height } = (await over.boundingBox())!;
    await page.mouse.move(1000, 600);
    expect(await shown()).toBe("0");
    await over.hover();
    expect(await shown()).toBe("1");
    const place = await more.boundingBox();
    await more.click();
    await page.mouse.down();
    await page.mouse.up();
    expect((await over.boundingBox())!.height).toBeCloseTo(1.2 * height, 0);
    expect(await more.boundingBox()).toEqual(place);
    await page.mouse.move(1000, 600);
    expect(await more.boundingBox()).not.toEqual(place);
    expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe("1.2");
  }
  const [left, right] = await Promise.all(columns(page).map(({ more }) => more.boundingBox()));
  expect(right!.y).toBeCloseTo(left!.y, 0);
});

test("an unsupported browser says so, and one from 2023 plays", async ({ browser }) => {
  const without = async (names: [object: string, name: string][]) => {
    const page = await browser.newPage();
    await page.addInitScript((names) => names.forEach(([object, name]) => Reflect.deleteProperty(object === "Map" ? Map : object === "Object" ? Object : object === "Set" ? Set.prototype : Array.prototype, name)), names);
    await page.goto(`/${testTable()}`);
    return page;
  };
  const unsupported = await without([["Array", "toSorted"]]);
  await expect(unsupported.getByText("This browser is unsupported")).toBeVisible();
  await unsupported.goto("/");
  await expect(unsupported.locator("#sky-fuel")).toBeAttached();
  await expect(unsupported.getByText("This browser is unsupported")).toBeVisible();
  const chrome110 = await without([
    ["Set", "isSubsetOf"],
    ["Map", "groupBy"],
    ["Object", "groupBy"],
  ]);
  await chrome110.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(chrome110.locator("[data-decision]")).toBeVisible();
});

test("a reload keeps your seat", async ({ page }) => {
  await page.goto(`/${testTable()}`);
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(yourBoard(page)).toBeVisible();
  await page.reload();
  await expect(yourBoard(page)).toBeVisible();
});

test("a table can turn hints off", async ({ page }) => {
  for (const hints of [true, false]) {
    await page.goto(`/${testTable()}`);
    await page.getByLabel("Hints").setChecked(hints);
    await page.getByRole("button", { name: "Start with 2 bots" }).click();
    await expect(page.locator("[data-decision]")).toBeVisible();
    await expect(page.getByRole("button", { name: "Hint", exact: true })).toHaveCount(+hints);
  }
});

test("a reopened game resumes where you left it, once", async ({ page }) => {
  test.setTimeout(10e3);
  let bots = 0; // picks in a row just before yours
  await startAt(page, { bots: ["default", "default"] }, (_, d) => {
    if (d.seat !== 0) bots++;
    else if (bots > 2) return true;
    else bots = 0;
    return false;
  });
  await expect(page.locator("[data-decision]")).toBeVisible();
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("seen "))!;
    localStorage.setItem(key, String(Number(localStorage.getItem(key)) - 2));
  });
  await speed(page, "slow");
  await page.reload();
  const skip = page.getByRole("button", { name: "Skip ahead" });
  await skip.click();
  await expect(page.getByText("You left here")).toBeVisible();
  await expect(page.locator("[data-decision]")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-decision]")).toBeVisible();
  await expect(page.getByText("You left here")).toBeHidden();
});

test("a deploy reloads a hidden tab, and a new engine asks first", async ({ page, browser }) => {
  test.setTimeout(15e3);
  await startAt(page, { bots: ["default", "default"] }, (_, d) => d.seat === 0);
  await expect(page.locator("[data-decision]")).toBeVisible();
  const watcher = await (await browser.newContext()).newPage();
  await watcher.goto(page.url());
  const live = await (await page.request.get("/api/version")).json();
  // waits for the page's own first check too, whose late answer would undo a deploy's
  const loads = async (p: Page, act: () => Promise<unknown>) => {
    await Promise.all([p.waitForEvent("load"), p.waitForResponse("**/api/version"), act()]);
    await expect(p.getByRole("img", { name: "The map", exact: true })).toBeVisible();
  };
  const deploy = async (p: Page, change: object) => {
    await p.route("**/api/version", (r) => r.fulfill({ json: { ...live, ...change } }), { times: 1 });
    const checked = p.waitForResponse("**/api/version");
    // a page checks at most every 30 seconds
    await p.clock.fastForward(60e3);
    await p.evaluate(() => dispatchEvent(new Event("focus")));
    await checked;
  };
  const hide = (p: Page) =>
    p.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });

  for (const p of [watcher, page]) {
    await p.clock.install();
    await loads(p, () => p.reload());
    let loaded = 0;
    p.on("load", () => loaded++);
    const dialog = p.getByRole("dialog", { name: "Engine updated" });
    await deploy(p, { git: "new" });
    await expect(dialog).toHaveCount(0);
    await loads(p, () => hide(p));

    await deploy(p, { engine: "new", git: "new" });
    await expect(dialog).toBeVisible();
    await p.keyboard.press("Escape");
    await p.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    // the visible tab didn't load for the first deploy, nor for this one
    expect(loaded).toBe(1);
    await loads(p, () => dialog.getByRole("button", { name: "Reload" }).click());
    await expect(dialog).toHaveCount(0);
  }
});

test("a pick the new engine's server refuses waits for its page", async ({ page }) => {
  test.setTimeout(15e3);
  let old = true;
  await page.routeWebSocket(/\/sync/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(old && typeof m === "string" ? m.replaceAll(ENGINE, "old") : m));
    server.onMessage((m) => ws.send(m));
  });
  await startAt(page, { bots: ["default", "default"] }, (_, d) => d.seat === 0 && d.options.some((c) => c.kind === "influence"));
  await page.locator("[data-decision] button.option").first().click();
  const dialog = page.getByRole("dialog", { name: "Engine updated" });
  await expect(dialog).toContainText("didn’t go through");
  await expect(dialog.getByRole("button", { name: "Updating…" })).toBeDisabled();
  const live = await (await page.request.get("/api/version")).json();
  await page.route("**/api/version", (r) => r.fulfill({ json: { ...live, engine: "new" } }));
  old = false;
  const reloaded = page.waitForEvent("load");
  await dialog.getByRole("button", { name: "Reload" }).click();
  await reloaded;
  await expect(page.locator("[data-decision]")).toBeVisible();
});

test("the home page says when a table waits on you", async ({ browser }) => {
  test.setTimeout(15e3);
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  let n = 0;
  await startAt(a, { bots: ["default"], other: b, held: 0 }, (g, d) => n++ > 20 && d.seat === 1 && g.chapter === 1);
  await expect(yourBoard(b)).toBeVisible();
  await b.goto("/");
  await expect(b.getByText("3p with a friend")).toBeVisible();
  await expect(b.getByText("Your turn")).toBeHidden();
  await a.getByRole("button", { name: "End my turn" }).click();
  await expect(b.getByText("Your turn")).toBeVisible();
});

test("moves ships on the map", async ({ page }) => {
  test.setTimeout(8e3);
  await startAt(page, { bots: ["default", "default"] }, (_, d) => d.seat === 0 && d.options.some((c) => c.kind === "move"));
  const move = page.getByRole("button", { name: "Move", exact: true });
  // a lit system, then a lit neighbor
  await play(page, move, (k) => [k.lit, k.option, k.confirm, k.end]);
  const log = page.locator("ol li");
  const before = await log.count();
  await move.click();
  await expect(log.filter({ hasText: /Move \d+ ship/ }).first()).toBeVisible();
  await expect.poll(() => log.count()).toBeGreaterThanOrEqual(Math.min(before, 9));
});

test("the hint about the map lists its systems, and a move's destinations", async ({ page }) => {
  await startAt(page, { bots: ["default", "default"] }, (g, d) => d.seat === 0 && g.turn?.prelude === false && d.options.some((c) => c.kind === "move"));
  const box = page.locator("[data-decision]");
  await box.getByRole("button", { name: "click a lit system on the map" }).click();
  await box.getByRole("listitem").filter({ hasText: "Move ships from" }).getByRole("button").first().click();
  await box.getByRole("listitem").filter({ hasText: "Move ships to" }).getByRole("button").first().click();
  await box.getByRole("button", { name: "Move", exact: true }).click();
  await expect(page.locator("ol li", { hasText: /Move \d+ ship/ }).first()).toBeVisible();
});

test("the keyboard moves the map, lets go of a system, takes a pick back, and folds the decision box", async ({ page }) => {
  test.setTimeout(8e3);
  await startAt(page, { bots: ["default", "default"] }, (g, d) => d.seat === 0 && g.turn?.prelude === false && d.options.filter((c) => c.kind === "build").length > 1);
  const box = page.locator("[data-decision]");
  const end = box.getByRole("button", { name: "End my turn" });
  await expect(end).toBeVisible();

  const left = async () => (await page.getByRole("img", { name: "The map", exact: true }).boundingBox())!.x;
  const before = await left();
  await page.keyboard.down("d");
  await expect.poll(left).toBeLessThan(before - 20);
  await page.keyboard.up("d");
  await expect(async () => {
    const stopped = await left();
    await page.waitForTimeout(100);
    expect(await left()).toBe(stopped);
  }).toPass({ timeout: 1e3 });

  await page.keyboard.press("Escape");
  await expect(end).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(end).toBeVisible();

  // a system from the map lets go
  await page.locator("g[data-system]:has(.animate-pulse)").first().dispatchEvent("click");
  await expect(page.getByRole("heading", { name: "actions left" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "actions left" })).toBeVisible();

  const n = await box.getAttribute("data-decision");
  await box.getByRole("listitem").filter({ hasText: "Build" }).getByRole("button").first().click();
  await expect(box).not.toHaveAttribute("data-decision", n!);
  // the first shows the pick to take back, and the second takes it
  await expect(page.getByTitle("Take back your last pick")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByRole("button", { name: "Back to now" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(box).toHaveAttribute("data-decision", n!);
});

test("the log keeps your place while others play, and follows the newest pick from the top", async ({ page }) => {
  test.setTimeout(10e3);
  let n = 0;
  await startAt(page, { bots: ["default", "default"] }, (_, d) => n++ > 60 && d.seat === 0 && d.options.some((c) => c.kind === "done"));
  const lines = page.locator("ol li");
  const log = page.locator("div.overflow-y-auto", { has: page.locator("ol li") });
  const scrolled = () => log.evaluate((e) => e.scrollTop);
  await expect(yourBoard(page)).toBeVisible();
  const fold = page.getByRole("button", { name: "Log", exact: true });
  await fold.click();
  await fold.click();
  await log.evaluate((e) => (e.scrollTop = 400));
  // an element handle stays on its pick when others land above it
  const line = (await lines.nth(25).elementHandle())!;
  const [before, count] = [await line.boundingBox(), await lines.count()];
  await page.getByRole("button", { name: "End my turn" }).click();
  await expect.poll(() => lines.count()).toBeGreaterThan(count + 1);
  await expect.poll(async () => Math.abs((await line.boundingBox())!.y - before!.y)).toBeLessThan(2);
  expect(await scrolled()).toBeGreaterThan(400);
  await log.evaluate((e) => (e.scrollTop = 0));
  const more = await lines.count();
  await play(page, lines.nth(more), ending);
  expect(await scrolled()).toBe(0);
});

test("your ships fly with your decision still up", async ({ page }) => {
  test.setTimeout(10e3);
  await startAt(page, { bots: ["default", "default"] }, (_, d) => d.seat === 0 && d.options.some((c) => c.kind === "move"));
  await speed(page, "fast");
  await page.reload();
  const decision = page.locator("[data-decision]");
  await expect(decision).toBeVisible();
  // the box's number each time the page changes, and how many ships were in the air
  await page.evaluate(() => {
    const seen: [string | null, number][] = ((window as unknown as { seen: unknown }).seen = []);
    const look = () => seen.push([document.querySelector("[data-decision]")?.getAttribute("data-decision") ?? null, document.querySelectorAll("[data-flying]").length]);
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  const move = page.getByRole("button", { name: "Move", exact: true });
  await play(page, move, (k) => [k.lit, k.option, k.confirm, k.end]);
  const before = await decision.getAttribute("data-decision");
  await move.click();
  await expect(decision).not.toHaveAttribute("data-decision", before!);
  const seen = await page.evaluate(() => (window as unknown as { seen: [string | null, number][] }).seen);
  const flights = seen.filter(([, k]) => k > 0);
  expect(flights.length).toBeGreaterThan(0);
  expect(new Set(flights.map(([n]) => n))).toEqual(new Set([before]));
  await expect(page.locator("[data-flying]")).toHaveCount(0);
});

test("others' cards, builds and secured cards move, and none do with motion reduced", async ({ page }) => {
  test.setTimeout(10e3);
  await page.clock.install();
  const open = async (at: number) => {
    await page.goto(`/-/test/game?speed=slow&seat=0&players=3&seed=2&at=${at}&then=${at + 1}`);
    await expect(page.locator("svg [data-system]").first()).toBeVisible();
  };
  // the pick shows a few seconds after the board
  const shows = (what: Locator) =>
    expect(async () => {
      await page.clock.runFor(500);
      await expect(what.first()).toBeAttached({ timeout: 100 });
    }).toPass({ timeout: 2e3, intervals: [0] });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...a) {
      if (this.parentElement?.querySelector(":scope > .relative > .card")) document.documentElement.dataset.dealt = "";
      return animate.apply(this, a);
    };
  });
  await open(90);
  await shows(page.locator("html[data-dealt]"));
  await open(121);
  await shows(page.locator("[data-mark=gain]"));
  await open(81);
  await shows(page.locator("[data-crossing]"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(81);
  await shows(page.locator("ol li", { hasText: /Secure .*Loyal Keepers/ }));
  await expect(page.locator("[data-crossing]")).toHaveCount(0);
});

test("seizing waits behind an option", async ({ page }) => {
  test.setTimeout(10e3);
  await page.goto(`/${testTable()}`);
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  const box = page.locator("[data-decision]");
  const seize = box.getByRole("button", { name: "Seize the initiative…" });
  const undo = page.getByTitle("Take back your last pick");
  await play(page, seize, ending);
  await seize.click();
  await expect(box.getByText("Seize the initiative with…")).toBeVisible();
  await undo.click();
  await box.getByRole("button", { name: "End my turn" }).click();
  await expect(seize).toBeHidden();
});

test("a table that lets you undo to any point goes back chapters, and then plays on", async ({ page }) => {
  test.setTimeout(15e3);
  await startAt(page, { bots: ["default", "default"], undo: "any" }, (g, d) => g.chapter === 3 && d.seat === 0);
  await expect(page.locator("[data-decision]")).toBeVisible();
  const entries = page.locator("li:has([aria-label='You can take this pick back'])");
  await entries.last().click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(entries).toHaveCount(0);
  await expect(page.locator("h3.label", { hasText: "Chapter 2" })).toHaveCount(0);
  await play(page, page.getByRole("button", { name: "Start the next chapter" }), ending);
});

test("the lobby lists people apart from bots, and whoever joins waves once you're looking", async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] })).newPage()));
  const table = testTable();
  await a.goto(`/${table}`);
  await expect(a.getByRole("button", { name: "Start with 2 bots" })).toBeVisible();
  await a.getByRole("button", { name: "+ Add a friend" }).click();
  await expect(a.getByRole("button", { name: "Copied!" })).toBeVisible();
  const show = (state: string) =>
    a.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await show("hidden");
  await b.goto(await a.evaluate(() => navigator.clipboard.readText()));
  await b.getByLabel("Your name").fill("Sam");
  await expect(a.getByRole("button", { name: "Start with Sam and 2 bots" })).toBeVisible();
  await expect(a.getByRole("button", { name: "+ Add a friend" })).toBeVisible();
  await expect(a.locator(".joined")).toHaveCount(0);
  await show("visible");
  await expect(a.locator(".joined", { hasText: "Sam" })).toBeVisible();
  await expect(b.locator(".joined")).toHaveCount(0);
});

test("a lobby counts down once the last friend it waits for arrives with nobody else there, and starts even if they leave", async ({ browser }) => {
  test.setTimeout(10e3);
  const [a, b, c] = await Promise.all([0, 1, 2].map(async () => (await browser.newContext()).newPage()));
  const table = testTable();
  await a.goto(`/${table}`);
  await a.getByLabel("Your name").fill("Ann");
  const invite = a.getByRole("button", { name: "+ Add a friend" });
  const waiting = (page: Page) => page.getByRole("button", { name: "Stop waiting for a friend" });
  await invite.click();
  await invite.click();
  await expect(waiting(a)).toHaveCount(2);
  await a.getByLabel("Leaders & Lore").selectOption("Original");
  await b.goto(`/${table}`);
  await expect(waiting(a)).toHaveCount(1);
  await expect(waiting(b)).toHaveCount(1);
  await a.getByRole("link", { name: "Home" }).click();
  const row = a.getByRole("listitem").filter({ hasText: table });
  await expect(row).toContainText("Waiting for 1 more");
  await b.close({ runBeforeUnload: true });
  await expect(row.getByTitle("Away")).toHaveText("Player 2");
  await c.goto(`/${table}`);
  await expect(c.getByRole("button", { name: "Start with Ann, Player 2, and 2 bots" })).toHaveText(/ 2 bots[56]\d$/);
  await c.close({ runBeforeUnload: true });
  await expect(row).toContainText("Not started");
  await promisify(execFile)("pnpm", ["exec", "convex", "run", "test:hurry", JSON.stringify({ table })]);
  await expect(row).toContainText("5p with friends");
});

test("taking back an invite lets you start without them", async ({ page }) => {
  await page.goto(`/${testTable()}`);
  await page.getByRole("button", { name: "+ Add a friend" }).click();
  await expect(page.getByRole("button", { name: "Waiting for your friend" })).toBeDisabled();
  await page.getByRole("button", { name: "Stop waiting for a friend" }).click();
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(yourBoard(page)).toBeVisible();
});

test("with someone else there, a lobby waits for one of them to start it", async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  const table = testTable();
  await a.goto(`/${table}`);
  await a.getByRole("button", { name: "+ Add a friend" }).click();
  await expect(a.getByRole("button", { name: "Waiting for your friend" })).toBeDisabled();
  await b.goto(`/${table}`);
  await expect(b.getByRole("button", { name: "Start with Player 1 and 2 bots" })).toHaveText(/bots$/);
  await a.getByRole("button", { name: "Start with Player 2 and 2 bots" }).click();
  await expect(yourBoard(a)).toBeVisible();
  await expect(yourBoard(b)).toBeVisible();
});

test("the lobby says how long someone has been away", async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  const table = testTable();
  // as if everyone else's pings had stopped half an hour ago
  await a.clock.setSystemTime(Date.now() + 30.5 * 60e3);
  await a.goto(`/${table}`);
  await b.goto(`/${table}`);
  await expect(a.getByText("away 30 min")).toBeVisible();
  await expect(a.getByRole("button", { name: "Start with Player 2 and 2 bots" })).toBeVisible();
});

test("the lobby keeps someone who leaves, until you remove them or they give up their seat", async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  const table = testTable();
  await a.goto(`/${table}`);
  await b.goto(`/${table}`);
  await b.getByLabel("Your name").fill("Sam");
  const sam = a.getByRole("list", { name: "People" }).getByRole("listitem").filter({ hasText: "Sam" });
  await expect(sam).toBeVisible();
  await b.getByRole("link", { name: "Home" }).click();
  await expect(sam.getByText("away")).toBeVisible();
  await expect(b.getByRole("button", { name: "Start a table" })).toBeVisible();
  await b.goBack();
  await expect(sam.getByText("away")).toHaveCount(0);
  await expect(a.locator(".joined", { hasText: "Sam" })).toBeVisible();
  await b.getByRole("link", { name: "Home" }).click();
  await a.getByRole("button", { name: "Remove Sam" }).click();
  await expect(sam).toHaveCount(0);
  await expect(b.getByRole("button", { name: "Start a table" })).toBeVisible();
  await b.goBack();
  await expect(sam).toBeVisible();
  await b.getByRole("button", { name: "Leave the table" }).click();
  await expect(b.getByRole("button", { name: "Start a table" })).toBeVisible();
  await expect(sam).toHaveCount(0);
});

test("a table can turn undo off, and a second person rules out any point", async ({ browser }) => {
  test.setTimeout(15e3);
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  const table = testTable();
  await a.goto(`/${table}`);
  const undo = (page: Page) => page.getByLabel("Undo");
  await expect(undo(a)).toHaveValue("turn");
  await undo(a).selectOption("any");
  await b.goto(`/${table}`);
  await expect(undo(b)).toHaveValue("turn");
  await expect(undo(b).getByRole("option", { name: "Any of your turns" })).toBeDisabled();
  await expect(undo(a)).toHaveValue("turn");
  let n = 0;
  await startAt(a, { bots: ["default", "default"], undo: "off" }, (g, d) => n++ > 20 && d.seat === 0 && g.turn?.seat === 0 && g.turn.pips === 1);
  await expect(a.locator("[data-decision]")).toBeVisible();
  await expect(a.getByLabel("You can take this pick back")).toHaveCount(0);
  await expect(a.getByTitle("Take back your last pick")).toHaveCount(0);
});

test("a double-clicked undo shows no error", async ({ page }) => {
  test.setTimeout(10e3);
  await page.goto(`/${testTable()}`);
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  const decision = page.locator("[data-decision]");
  const seize = decision.getByRole("button", { name: "Seize the initiative…" });
  await play(page, seize, ending);
  const errors: Error[] = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.getByTitle("Take back your last pick").click();
  // the second click sends a late undo
  await page.getByRole("button", { name: "Undo", exact: true }).evaluate((b: HTMLElement) => (b.click(), b.click()));
  await expect(seize).toBeHidden();
  // the server answers in order, so once it has this pick, it has answered the late undo
  const before = await decision.getAttribute("data-decision");
  await decision.locator("button.option").first().click();
  await expect(decision).not.toHaveAttribute("data-decision", before!);
  expect(errors).toEqual([]);
});

test("a viewed pick that's taken back gives way to the board", async ({ page }) => {
  test.setTimeout(10e3);
  await page.goto(`/${testTable()}`);
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  const seize = page.locator("[data-decision]").getByRole("button", { name: "Seize the initiative…" });
  const undo = page.getByTitle("Take back your last pick");
  await play(page, seize, ending);
  const errors: Error[] = [];
  page.on("pageerror", (e) => errors.push(e));
  await undo.click();
  // opens the pick again before the server takes it back
  await page.getByRole("button", { name: "Undo", exact: true }).evaluate(async (b: HTMLElement) => {
    b.click();
    let arrow: HTMLElement | null;
    while (!(arrow = document.querySelector("[title='Take back your last pick']"))) await new Promise((r) => setTimeout(r));
    arrow.click();
  });
  await expect(seize).toBeHidden();
  await expect(page.locator("[data-decision]")).toBeVisible();
  await page.goto(`${new URL(page.url()).pathname}/1?at=9999`);
  await expect(page.getByRole("img", { name: "The map", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("plays a last chapter against Hard, then starts a new game", async ({ page }) => {
  test.setTimeout(30e3);
  await startAt(page, { bots: ["hard"] }, (g) => g.chapter === 5);
  await playToTheEnd(page, 10e3); // one of Hard's turns takes up to 8 s
  await page.getByRole("button", { name: "Start a new game" }).click();
  await expect(page.getByRole("button", { name: "Start with 2 bots" })).toBeVisible();
  await expect(page.getByRole("img", { name: "The map", exact: true })).toHaveCount(0);
  // the finished game's review stays in reach once the table starts another
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(page.getByRole("img", { name: "The map", exact: true })).toBeVisible();
  await page.goto("/");
  await page.locator("h2", { hasText: "Finished games to review" }).locator("+ ul a").click();
  await expect(page.getByRole("heading", { name: "How you played" })).toBeVisible();
});

test("plays a campaign's first chapter", async ({ page }) => {
  test.setTimeout(15e3);
  await page.goto(`/${testTable()}`);
  await page.getByLabel("The Blighted Reach").check();
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(page.getByText("Act I", { exact: true }).first()).toBeVisible();
  await play(page, begins(page, "Act I", 2), ending);
});

for (const [era, act, chapters] of [
  [1, "Act I", [2, 3]],
  [2, "Act II", [1, 2, 3]],
  [3, "Act III", [1, 2, 3, 4]],
] as const)
  for (const chapter of chapters)
    test(`plays a campaign's ${act}, chapter ${chapter}`, async ({ page, chapters: starts }) => {
      test.setTimeout(20e3);
      await startAt(page, { bots: ["default", "default"], campaign: true }, starts.get(`${era} ${chapter}`)!);
      if (chapter < chapters.at(-1)!) await play(page, begins(page, act, chapter + 1), ending);
      else if (era < 3) await play(page, begins(page, `${act}I`, 1), ending);
      else await playToTheEnd(page);
    });

test("a game begun before a rules change plays on, and is reviewed", async ({ page }) => {
  test.setTimeout(20e3);
  await startAt(page, { bots: ["default", "default"], engine: FIRST }, (g) => g.chapter === 5);
  await playToTheEnd(page);
  await expect(page.getByRole("heading", { name: "How you played" })).toBeVisible();
  await expect(page.getByText("Engine updated")).toHaveCount(1);
  await page.goto(`${new URL(page.url()).pathname}/1?at=40`);
  await expect(page.getByText(/^After .*’s pick$/)).toBeVisible();
});

test("a game no engine can replay says so", async ({ page }) => {
  test.setTimeout(10e3);
  await startAt(page, { bots: ["default", "default"], engine: FIRST }, { seed: 1, picks: [99] });
  await expect(page.getByRole("heading", { name: "This game can’t be opened anymore" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start a new game" })).toBeHidden(); // it never finished
  await page.getByRole("button", { name: "Home" }).dispatchEvent("click"); // under Next's error dialog, in development
  await expect(page.getByRole("heading", { name: "Your tables" })).toBeVisible();
});

for (const chapter of [1, 2, 3])
  test(`a campaign begun before a rules change plays on from Act II, chapter ${chapter}`, async ({ page }) => {
    test.setTimeout(20e3);
    await startAt(page, { bots: ["default", "default"], campaign: true, engine: FIRST }, (g) => (g as Campaign).era === 2 && g.chapter === chapter);
    await play(page, chapter < 3 ? begins(page, "Act II", chapter + 1) : begins(page, "Act III", 1), ending);
  });

test("a bot for someone who left mid-turn moves the game on", async ({ browser }) => {
  test.setTimeout(15e3);
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  let n = 0;
  await startAt(a, { bots: ["default"], other: b, held: 0 }, (g, d) => n++ > 20 && d.seat === 1 && g.chapter === 1);
  await expect(a.getByRole("button", { name: "End my turn" })).toBeVisible();
  await a.close({ runBeforeUnload: true });
  await b.getByRole("button", { name: "Replace with bot" }).click();
  await expect(b.locator("[data-decision]")).toBeVisible();
});

test("starting the next chapter ends the turn that finished the last one", async ({ page }) => {
  test.setTimeout(15e3);
  // your last action ends the chapter, and a bot leads the next
  await startAt(page, { bots: ["default", "default"] }, (g, d) => {
    const last = d.seat === 0 && g.turn?.pips === 1 && g.played.length === 3 && g.players.every((p) => !p.hand.length) && d.options.find((c) => c.kind === "influence");
    if (!last) return false;
    const h = g.clone();
    h.apply(last);
    return h.decision()?.seat !== 0 && h.chapter > g.chapter;
  });
  const next = page.getByRole("button", { name: "Start the next chapter" });
  await play(page, next, (k) => [k.option, k.confirm, k.lit]);
  // the button you clicked last keeps the focus
  const fold = page.getByRole("button", { name: "Log", exact: true });
  await fold.click();
  await fold.click();
  await page.keyboard.press("Space");
  await expect(next).toBeHidden();
  await expect(page.locator("li", { hasText: /Chapter \d begins/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "End my turn" })).toBeHidden();
});

type Start = { seed: number; picks: number[] };
type There = (g: Game, d: Decision) => boolean;

/** The first game among Medium bots to reach `there`, up to that decision. On an old `engine`, the picks are random. */
async function search(there: There, players: number, campaign?: boolean, engine?: string): Promise<Start> {
  // a base game can end before its last chapter
  for (let seed = 1; ; seed++) {
    const setup = { players, seed, bots: Array<"default">(players).fill("default"), campaign };
    const picks: number[] = [];
    if (engine) {
      const { game } = ((await import(`../../engines/${engine}.js`)) as { takeOver: typeof takeOver }).takeOver(setup);
      const rng = mulberry32(seed);
      for (let d = game.decision(); d; d = game.decision()) {
        if (there(game, d)) return { seed, picks };
        game.apply(d.options[picks[picks.push(Math.floor(rng() * d.options.length)) - 1]]);
      }
      continue;
    }
    const found = new Error("found");
    try {
      replay(setup, [], {}, (g, d, choice) => {
        if (there(g, d)) throw found;
        picks.push(d.options.indexOf(choice));
      });
    } catch (e) {
      if (e !== found) throw e;
      return { seed, picks };
    }
  }
}

/** Seats `page`, and then `other`, at a game played for everyone until `there`. */
async function startAt(
  page: Page,
  { bots, campaign, other, held, engine, undo }: { bots: ("default" | "hard")[]; campaign?: boolean; other?: Page; held?: number; engine?: string; undo?: "off" | "any" },
  there: Start | There,
) {
  const { seed, picks } = typeof there === "function" ? await search(there, bots.length + (other ? 2 : 1), campaign, engine) : there;
  const table = testTable();
  // the last to arrive takes the first seat
  for (const p of other ? [other, page] : [page]) {
    await p.goto(`/${table}`);
    await expect(p.getByRole("button", { name: /^Start with/ })).toBeVisible();
  }
  await promisify(execFile)("pnpm", ["exec", "convex", "run", "test:start", JSON.stringify({ table, seed, picks, bots, campaign, people: other ? 2 : 1, held, engine, undo })]);
}

/** The log's header for `chapter` of `act`. */
const begins = (page: Page, act: string, chapter: number) => page.locator("h3.label", { hasText: new RegExp(`^${act} · Chapter ${chapter}`) }).first();

/** Picks that end your turns soonest. */
const ending: Order = (k) => [k.end, k.option, k.confirm, k.lit];

async function playToTheEnd(page: Page, bots?: number) {
  await play(page, page.getByText(/ won (with \d+ Power|as the )|The game ended/), ending, bots);
  await expect(page.getByText(/wins with \d+ Power/)).toBeVisible();
}

type Order = (k: Record<"end" | "option" | "confirm" | "lit", Locator>) => Locator[];

/** Clicks the first of `order`'s locators that's there, at each of your decisions, until `until` shows. `bots` is how long the bots may take. */
async function play(page: Page, until: Locator, order: Order, bots = 5e3) {
  const box = page.locator("[data-decision]");
  const k = {
    end: box.getByRole("button", { name: /^(End my turn|Start the next chapter|Continue|Pass|Keep my hand|Don’t seize|Don’t reroll)$/ }).or(box.locator("[data-stop]")),
    option: box.locator("button.option").filter({ visible: true }),
    confirm: box.getByRole("button", { name: /^(Lead|Surpass|Copy|Pivot|Battle (?!.*no dice).+|Move|Keep this arrangement)$/ }),
    lit: page.locator("g[data-system]:has(.animate-pulse)"),
  };
  let last: string | null = null;
  for (;;) {
    await until
      .or(page.locator(`[data-decision]:not([data-decision="${last}"])`))
      .first()
      .waitFor({ timeout: bots });
    if (await until.isVisible()) return;
    last = await box.getAttribute("data-decision");
    let picked: Locator | undefined;
    for (const l of order(k))
      if (await l.count()) {
        picked = l;
        break;
      }
    if (!picked) {
      last = null;
      continue;
    }
    // a wedge's middle can lie in a neighbor, where a click at it lands
    if (picked === k.lit) {
      await picked.first().dispatchEvent("click");
      last = null; // picking a system only lights its neighbors
    } else await picked.first().click();
  }
}

test("the dice stay in CSS for a week after the browser drops WebGL", async ({ page }) => {
  const canvas = page.locator(".roll > canvas");
  const cubes = page.locator(".roll [data-die] canvas");
  await page.goto("/-/test/dice");
  await expect(canvas).toBeVisible();
  await expect(cubes).toHaveCount(0);
  await canvas.evaluate((c: HTMLCanvasElement) => c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect(cubes).not.toHaveCount(0);
  await expect(canvas).toHaveCount(0);
  await page.reload();
  await expect(cubes).not.toHaveCount(0);
  await expect(canvas).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("webglDropped", String(Date.now() - 8 * 864e5)));
  await page.reload();
  await expect(canvas).toBeVisible();
  await expect(cubes).toHaveCount(0);
});

test("the Warrior may battle with no dice", async ({ page }) => {
  await page.goto("/-/test/game?leaders&seed=18&at=57&seat=0&take=LEAD06");
  await page.locator('g[data-system="1.1"]').dispatchEvent("click");
  const box = page.locator("[data-decision]");
  await expect(box.getByRole("button", { name: /^Battle .+ with no dice$/ })).toBeEnabled();
  await box.getByRole("button", { name: "More Skirmish dice" }).click();
  await expect(box.getByRole("button", { name: /^Battle (?!.*no dice)/ })).toBeEnabled();
});

test("No effect stays open for later decisions once it's opened", async ({ page }) => {
  const idle = page.locator("[data-decision] details");
  await page.goto("/-/test/game?players=3&seed=2&at=175&seat=2");
  await expect(idle).toHaveJSProperty("open", false);
  await idle.locator("summary").click();
  await expect(idle.getByText("is Outraged")).toBeVisible();
  await page.goto("/-/test/game?players=3&seed=12&at=125&seat=2");
  await expect(idle).toHaveJSProperty("open", true);
  await idle.locator("summary").click();
  await page.reload();
  await expect(idle).toHaveJSProperty("open", false);
});

test("resources drag to other slots, your board follows, and undo puts them back", async ({ page }) => {
  await startAt(page, { bots: ["default", "default"] }, (g, d) => d.seat === 0 && d.options[0].kind === "arrange" && new Set(g.players[0].slots.filter(Boolean)).size > 2);
  const box = page.locator("[data-decision]");
  const chips = box.locator("[aria-pressed]");
  const labels = () => chips.evaluateAll((all) => all.map((x) => x.ariaLabel));
  await expect(chips.first()).toBeVisible();
  const before = await labels();
  const board = page.locator("section.seat", { has: page.getByText("you", { exact: true }) }).locator("[data-end^=resource]");
  const drawn = () => board.evaluateAll((all) => all.map((x) => x.innerHTML).join());
  const was = await drawn();
  await chips.nth(0).dragTo(chips.nth(2));
  expect(await labels()).not.toEqual(before);
  await expect.poll(drawn).not.toBe(was);
  await page.getByTitle("Take back your last pick").click();
  await expect.poll(labels).toEqual(before);
  await expect.poll(drawn).toBe(was);
  await chips.nth(0).click();
  await chips.nth(2).click();
  await box.getByRole("button", { name: "Keep this arrangement" }).click();
  await expect(page.locator("ol li", { hasText: "Arrange" }).first()).toBeVisible();
});

test("the decision box says what happened since your turn, until you pick", async ({ page }) => {
  const recap = page.locator("[data-recap]");
  const game = "/-/test/game?players=5&seed=6&seat=0";
  await page.goto(`${game}&at=39`);
  await expect(recap).toContainText("Gold took control of 2");
  await page.goto(`${game}&at=48`);
  await expect(page.locator("[data-decision]").locator(recap)).toContainText("Since your turn");
  await expect(recap).toContainText("destroyed your ship");
  await page.goto(`${game}&at=49`);
  await expect(page.locator("[data-decision]")).toBeVisible();
  await expect(recap).toHaveCount(0);
});

test("a swap takes a card from each side", async ({ page }) => {
  await page.goto("/-/test/game?players=3&seed=3085&seat=1&at=22");
  const box = page.locator("[data-decision]");
  const swap = box.getByRole("button", { name: "Pick one from each side" });
  await expect(swap).toBeDisabled();
  await box.getByRole("group", { name: "Swap my" }).getByRole("button", { name: "3 construction" }).click();
  await expect(swap).toBeDisabled();
  await box.getByRole("group", { name: /^For / }).getByRole("button", { name: "6 aggression" }).click();
  await expect(box.getByRole("button", { name: /^Swap 3 construction .* for .*'s 6 aggression/ })).toBeEnabled();
});

test("rifles fire from a system, then at a target, then with dice", async ({ page }) => {
  await page.goto("/-/test/game?players=3&seed=7509&leaders&seat=0&at=31");
  const step = (label: string) =>
    page
      .locator("[data-decision] li")
      .filter({ has: page.getByText(label, { exact: true }) })
      .getByRole("button");
  await expect(step("Fire rifles from").first()).toBeVisible();
  await expect(step("…with").and(page.locator(":enabled"))).toHaveCount(0);
  await step("Fire rifles from").first().click();
  await step("…at").first().click();
  await expect(step("…with").first()).toBeEnabled();
});

test("a Flagship's lit slot offers its builds", async ({ page }) => {
  await page.goto("/-/test/game?campaign&seed=72&at=410&seat=0");
  await page.getByRole("button", { name: "Build Control Array", exact: true }).click();
  await expect(page.locator("[data-decision] .option")).toHaveText([/^Build .*as Control Array/, /^Build .*as Control Array/]);
  await page.getByRole("button", { name: "Build Control Array", exact: true }).click();
  await expect(page.locator("[data-decision]").getByText("Slipstream to")).toBeVisible();
});

test("a battle starts with no dice, and keeps them when the target changes", async ({ page }) => {
  let system = -1;
  await startAt(page, { bots: ["default", "default"] }, (_, d) => {
    const twos = d.options.filter((c) => c.kind === "battle" && c.assault === 2);
    system = twos.flatMap((c) => (c.kind === "battle" && twos.some((o) => o.kind === "battle" && o.system === c.system && o.defender !== c.defender) ? [c.system] : []))[0] ?? -1;
    return d.seat === 0 && system >= 0;
  });
  await page.locator(`g[data-system="${name(system)}"]`).dispatchEvent("click");
  const box = page.locator("[data-decision]");
  await expect(box.getByRole("button", { name: "Pick your dice" })).toBeDisabled();
  await box.getByRole("button", { name: "More Assault dice" }).click();
  await box.getByRole("button", { name: "More Assault dice" }).click();
  const other = box.locator("div:has(> button.primary) > button.quiet").first();
  const target = await other.innerText();
  await other.click();
  await expect(box.getByRole("group", { name: "Assault dice" }).locator(".font-numbers")).toHaveText("2");
  await expect(box.getByRole("button", { name: `Battle ${target}`, exact: true })).toBeEnabled();
});

test("on touch, a card's name in a pick shows the card first, and a second tap picks it", async ({ browser }) => {
  const page = await (await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 411, height: 732 } })).newPage();
  await startAt(page, { bots: ["default", "default"] }, (_, d) => d.seat === 0 && d.options.filter((c) => c.kind === "influence").length > 1);
  const decision = page.locator("[data-decision]");
  const picks = decision.locator("button.option:has([data-card])");
  const preview = page.locator("[data-preview]");
  await picks.first().waitFor();
  const before = await decision.getAttribute("data-decision");
  const name = (k: number) => picks.nth(k).locator("[data-card]");
  for (const k of [0, 1]) {
    await name(k).tap();
    await expect(preview.locator("img")).toHaveAttribute("src", (await name(k).getAttribute("data-card"))!);
    await expect(decision).toHaveAttribute("data-decision", before!);
  }
  await name(1).tap();
  await expect(preview).toHaveCount(0);
  await expect(decision).not.toHaveAttribute("data-decision", before!);
});

test("on touch, a tap beside a card's name picks at once", async ({ browser }) => {
  const page = await (await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 411, height: 732 } })).newPage();
  await startAt(page, { bots: ["default", "default"] }, (_, d) => d.seat === 0 && d.options.filter((c) => c.kind === "influence").length > 1);
  const decision = page.locator("[data-decision]");
  const pick = decision.locator("button.option:has([data-card])").first();
  await pick.waitFor();
  const before = await decision.getAttribute("data-decision");
  await pick.tap({ position: { x: 4, y: 4 } });
  await expect(decision).not.toHaveAttribute("data-decision", before!);
});

test("a bot at a Summit counters, trades, and walks away for good", async ({ page }) => {
  test.setTimeout(40e3);
  // the first thing seat 2's column shows, which it would trade
  const wanted: There = (g, d) => {
    if (d.seat !== 0 || !d.options.some((c) => c.kind === "offer" && c.to === 1) || !(g instanceof Campaign)) return false;
    const want = g.deals(2, 0).find((x) => x.a === "cede");
    return !!want && g.deals(1, 0).some((x) => x.a === "cede") && haggle(g, d, 2, { give: [], get: [want] }, 0, true).says === "counter";
  };
  await startAt(page, { bots: ["default", "default"], campaign: true }, wanted);
  const box = page.locator("[data-decision]");
  const gives = (name: string | RegExp) => box.getByRole("group", { name }).getByRole("button");
  const ask = box.getByRole("button", { name: /^Ask what .* would take/ });
  const walkedOff = /walked away for the rest/;
  const walked = box.getByText(walkedOff);
  const rivals = box.locator("button[aria-pressed]", { hasNot: page.locator("span") });
  await gives(/ gives$/)
    .first()
    .click();
  for (let i = 0; i < 4; i++) {
    // take back what it asked for, and ask again
    for (const give of (await gives("You give").and(page.locator("[aria-pressed=true]")).all()).toReversed()) await give.click();
    await ask.click();
    await expect(box.getByText([/make 2 more/, /make 1 more/, /one last offer/, walkedOff][i])).toBeVisible({ timeout: 8e3 });
  }
  await expect(walked).toBeVisible();
  await page.reload();
  await expect(walked).toBeVisible();
  await rivals.nth(1).click();
  await expect(walked).toHaveCount(0);
  await gives(/ gives$/)
    .first()
    .click();
  await ask.click();
  const before = await box.getAttribute("data-decision");
  await box.getByRole("button", { name: "Take it" }).click({ timeout: 8e3 });
  await expect(page.locator(`[data-decision="${before}"]`)).toHaveCount(0);
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: /Accept: .* gives/ })
      .first(),
  ).toBeVisible();
});

test("two people haggle at a Summit, and the trade one takes is made", async ({ browser }) => {
  test.setTimeout(30e3);
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await startAt(a, { bots: ["default"], campaign: true, other: b }, (_, d) => d.seat === 0 && d.options.filter((c) => c.kind === "offer" && c.to === 1).length > 2);
  const gives = (page: Page, name: string | RegExp) => page.getByRole("group", { name }).getByRole("button");
  await gives(a, "You give").first().click();
  await gives(a, / gives$/)
    .first()
    .click();
  await a.getByRole("button", { name: "Offer this" }).click();
  await expect(b.getByRole("button", { name: "Take it" })).toBeVisible();
  await b.getByRole("button", { name: "No thanks" }).click();
  await expect(a.getByText("No thanks.")).toBeVisible();
  await gives(b, "You give").first().click();
  await gives(b, "You give").nth(1).click();
  await b.getByRole("button", { name: "Offer this" }).click();
  await a.getByRole("button", { name: "Take it" }).click();
  await expect(a.getByRole("listitem").filter({ hasText: /Accept: .* gives/ })).toBeVisible();
});

test("two people at one table each see the game", async ({ browser }) => {
  const table = testTable();
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto(`/${table}`);
  await b.goto(`/${table}`);
  await expect(a.getByText("Player 2", { exact: true })).toBeVisible();
  await a.getByRole("button", { name: "Remove bot" }).first().click();
  await a.getByRole("button", { name: "Start with Player 2 and 1 bot" }).click();
  for (const page of [a, b]) await expect(yourBoard(page)).toBeVisible();
});

test("everyone at a table shares its settings", async ({ browser }) => {
  test.setTimeout(15e3);
  const url = `/${testTable()}`;
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto(url);
  await a.getByRole("group", { name: "Bot level" }).first().getByRole("button", { name: "Hard" }).click();
  await a.getByLabel("Leaders & Lore").selectOption("Fated Leaders");
  await expect(a.getByLabel("Hints")).toBeChecked();
  await b.goto(url);
  await expect(a.getByLabel("Hints")).not.toBeChecked();
  await expect(b.getByRole("button", { name: "Hard", pressed: true })).toHaveCount(1);
  await expect(b.getByLabel("Leaders & Lore")).toHaveValue("new");
  await b.getByLabel("Lore cards each").selectOption("3");
  await expect(a.getByLabel("Lore cards each")).toHaveValue("3");
  await a.getByLabel("Setup card").selectOption("Frontiers");
  await expect(b.getByLabel("Setup card")).toHaveValue("4 Player Frontiers");
  await b.getByRole("button", { name: "Remove bot" }).last().click();
  await expect(a.getByRole("button", { name: "Remove bot" })).toHaveCount(1);
  await a.getByRole("button", { name: "Easy" }).click();
  await expect(b.getByRole("button", { name: "Easy", pressed: true })).toHaveCount(1);
  await b.getByLabel("The Blighted Reach").check();
  // campaigns have no Easy bot
  await expect(a.getByRole("button", { name: "Easy" })).toHaveCount(0);
  await expect(a.getByRole("button", { name: "Medium", pressed: true })).toHaveCount(1);
  await expect(a.getByLabel("The Blighted Reach")).toBeChecked();
  await a.getByLabel("Kit One").check();
  await expect(b.getByLabel("Kit One")).toBeChecked();
  await b.getByLabel("Beyond the Reach").check();
  await expect(a.getByLabel("Beyond the Reach")).toBeChecked();
  await b.getByRole("button", { name: /^Start/ }).click();
  await expect(a.getByRole("heading", { name: /^Court/ })).toBeVisible();
  await expect(a.locator('[data-tip^="Imperial Council in Session"]')).toBeVisible();
});

test("people pick their colors, which the game and their next table keep", async ({ browser }) => {
  const table = testTable();
  const [a, b] = await Promise.all([1, 2].map(async () => (await browser.newContext()).newPage()));
  const color = (page: Page) => page.getByRole("combobox", { name: "Your color" });
  const taken = (page: Page, name: string) => color(page).getByRole("option", { name, includeHidden: true });
  await a.goto(`/${table}`);
  await color(a).selectOption("Pink");
  await b.goto(`/${table}`);
  await expect(taken(b, "Pink")).toBeDisabled();
  await color(b).selectOption("White");
  await expect(taken(a, "White")).toBeDisabled();
  await a.getByRole("button", { name: /^Start/ }).click();
  for (const [page, hue] of [
    [a, "rgb(240, 140, 196)"],
    [b, "rgb(232, 230, 227)"],
  ] as const) {
    await expect(yourBoard(page)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Supply" })).toBeVisible();
    expect(
      await page.evaluate(() => {
        const probe = document.querySelector("section.seat")!.appendChild(document.createElement("i"));
        probe.style.color = "var(--accent)";
        return getComputedStyle(probe).color;
      }),
    ).toBe(hue);
  }
  await a.goto(`/${testTable()}`);
  await expect(color(a)).toHaveValue("pink");
  await color(a).selectOption("Any color");
  await expect(color(a)).toHaveValue("");
});

test("a table can change its settings until someone picks", async ({ browser }) => {
  test.setTimeout(25e3);
  const url = `/${testTable()}`;
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto(url);
  await a.getByLabel("Leaders & Lore").selectOption("Fated Leaders");
  await b.goto(url);
  await a.getByRole("button", { name: "Start with Player 2 and 2 bots" }).click();
  await b.getByRole("button", { name: "Change game settings" }).click();
  await expect(a.getByLabel("Leaders & Lore")).toHaveValue("new");
  for (const left of [1, 0]) {
    await a.getByRole("button", { name: "Remove bot" }).first().click();
    await expect(a.getByRole("button", { name: "Remove bot" })).toHaveCount(left);
  }
  await b.getByRole("button", { name: "Start with Player 1" }).click();
  await b.getByRole("button", { name: "Redeal" }).click();
  const third = await browser.newPage();
  await third.goto(`${url}/3`);
  await expect(third.getByRole("img", { name: "The map", exact: true })).toBeVisible();
  const change = (page: Page) => page.getByRole("button", { name: "Change game settings" });
  await expect(change(a)).toBeVisible();
  await expect(change(b)).toBeVisible();
  const option = (page: Page) => page.locator("[data-decision] button.option").first();
  const first = await Promise.any(
    [a, b].map((page) =>
      option(page)
        .waitFor()
        .then(() => page),
    ),
  );
  await option(first).click();
  await expect(change(a)).toBeHidden();
  await expect(change(b)).toBeHidden();
  await a.goto(`${url}/2`);
  await expect(a.getByRole("img", { name: "The map", exact: true })).toBeVisible();
  // tests' tables stay out of the dashboard
  await a.goto("/-/dashboard");
  await expect(a.getByRole("columnheader", { name: "Started" })).toBeVisible({ timeout: 10e3 });
  await expect(a.locator('a[href^="/test-"]')).toHaveCount(0);
});

test("a new table starts with the last one's settings", async ({ page }) => {
  await page.goto(`/${testTable()}`);
  await page.getByLabel("Leaders & Lore").selectOption("Fated Leaders");
  await page.getByRole("button", { name: "Remove bot" }).first().click();
  await page.getByRole("button", { name: "Start with 1 bot" }).click();
  await expect(page.getByRole("button", { name: "Change game settings" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your tables" })).toBeVisible();
  await page.getByRole("button", { name: "Start a table" }).click();
  await expect(page.getByLabel("Leaders & Lore")).toHaveValue("new");
  await expect(page.getByRole("button", { name: "Start with 1 bot" })).toBeVisible();
});

test("an archived table waits in its own list, and a visit brings it back", async ({ page }) => {
  const table = testTable();
  const row = page.getByRole("link", { name: table });
  const list = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto(`/${table}`);
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(yourBoard(page)).toBeVisible();
  const [convex] = await Promise.all([page.waitForEvent("websocket", (ws) => ws.url().includes("/api/")), page.goto("/")]);
  await expect(list("Archived")).toBeHidden();
  // the page hides the table before the server has archived it, and a reload would lose that
  await Promise.all([convex.waitForEvent("framereceived", (f) => String(f.payload).includes("MutationResponse")), page.getByRole("button", { name: `Archive ${table}` }).click()]);
  await expect(row).toBeHidden();
  await page.reload();
  await list("Archived").click();
  await page.getByRole("button", { name: `Bring back ${table}` }).click();
  await expect(row).toBeHidden();
  await list("Your tables").click();
  await page.getByRole("button", { name: `Archive ${table}` }).click();
  await expect(row).toBeHidden();
  await page.goto(`/${table}`);
  await expect(yourBoard(page)).toBeVisible();
  await page.goto("/");
  await expect(row).toBeVisible();
});

// TODO: drop with `accounts:move`
test("a browser's tables from before accounts move to its account", async ({ page }) => {
  test.setTimeout(8e3);
  const [listed, removed, lost] = [testTable(), testTable(), testTable()];
  for (const table of [listed, removed, lost]) {
    await page.goto(`/${table}`);
    await page.getByRole("button", { name: "Start with 2 bots" }).click();
    await expect(yourBoard(page)).toBeVisible();
  }
  // another id has no account yet, and the seats are as an old page left them. A page of ours would move them at once
  await page.goto("/favicon.svg");
  await page.evaluate(
    (tables) => {
      localStorage.setItem("id", crypto.randomUUID());
      localStorage.setItem("name", "Ann");
      localStorage.setItem("tables", JSON.stringify(tables.map((table) => ({ table, at: Date.now() }))));
      localStorage.removeItem(`player ${tables[1]}`);
    },
    [listed, lost],
  );
  await page.goto("/");
  await expect(page.getByRole("link", { name: listed })).toBeVisible();
  await expect(page.getByRole("link", { name: lost })).toBeVisible();
  await expect(page.getByRole("link", { name: removed })).toBeHidden();
  await page.getByRole("button", { name: "Archived", exact: true }).click();
  await expect(page.getByRole("link", { name: removed })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("tables"))).toBeNull();
  await page.evaluate(() => localStorage.removeItem("name"));
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("name"))).toBe("Ann");
});

test("a passkey brings your tables and name to another browser, and signing out takes them back", async ({ page: a, browser }) => {
  test.setTimeout(10e3);
  const b = await (await browser.newContext()).newPage();
  const [first, second] = [testTable(), testTable()];
  const row = (page: Page, table: string) => page.getByRole("link", { name: table });
  const device = async (page: Page) => {
    const client = await page.context().newCDPSession(page);
    await client.send("WebAuthn.enable");
    const options = { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } as const;
    return { client, ...(await client.send("WebAuthn.addVirtualAuthenticator", { options })) };
  };
  const [da, db] = [await device(a), await device(b)];
  // Safari and Chrome tell you about each one
  const labels: string[] = [];
  await a.exposeFunction("labeled", (name: string) => labels.push(name));
  await a.addInitScript(() => {
    const signal = PublicKeyCredential.signalCurrentUserDetails.bind(PublicKeyCredential);
    PublicKeyCredential.signalCurrentUserDetails = (o) => ((window as unknown as { labeled: (name: string) => void }).labeled(o.name), signal(o));
  });
  for (const [page, table] of [
    [a, first],
    [b, second],
  ] as const) {
    await page.goto(`/${table}`);
    if (page === a) await page.getByPlaceholder("Player").fill("Ann");
    if (page === a) await expect.poll(() => page.evaluate(() => localStorage.getItem("name"))).toBe("Ann");
    await page.getByRole("button", { name: "Start with 2 bots" }).click();
    await expect(yourBoard(page)).toBeVisible();
    await page.goto("/");
    await expect(row(page, table)).toBeVisible();
  }
  await a.getByRole("button", { name: "Save your tables with a passkey" }).click();
  await expect(a.getByText("saved with your passkey")).toBeVisible();
  await a.goto(`/${testTable()}`);
  await a.getByPlaceholder("Player").fill("Bea");
  await expect.poll(async () => (await da.client.send("WebAuthn.getCredentials", { authenticatorId: da.authenticatorId })).credentials[0].userName).toBe("Bea");
  await a.goto("/");
  await expect(a.getByText("saved with your passkey")).toBeVisible();
  await a.reload();
  await expect(a.getByText("saved with your passkey")).toBeVisible();
  expect(labels).not.toContain("Ann");
  expect(labels.filter((l) => l === "Bea")).toHaveLength(1);
  // as iCloud or a password manager would carry it over
  const { credentials } = await da.client.send("WebAuthn.getCredentials", { authenticatorId: da.authenticatorId });
  await db.client.send("WebAuthn.addCredential", { authenticatorId: db.authenticatorId, credential: credentials[0] });
  await b.getByRole("button", { name: "Sign in" }).click();
  await expect(row(b, first)).toBeVisible();
  await expect(row(b, second)).toBeVisible();
  await expect(row(a, second)).toBeVisible();
  await b.goto(`/${first}`);
  await expect(yourBoard(b)).toBeVisible();
  expect(await b.evaluate(() => localStorage.getItem("name"))).toBe("Bea");
  await b.goto("/");
  await b.getByRole("button", { name: "Sign out" }).click();
  await expect(row(b, first)).toBeHidden();
  await expect(row(b, second)).toBeVisible();
  await expect(row(a, first)).toBeVisible();
  // the browser that made the account can sign out too, and back in
  await a.getByRole("button", { name: "Sign out" }).click();
  await expect(a.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(row(a, first)).toBeHidden();
  // a synced passkey always counts 0 uses, and these two count their own
  await da.client.send("WebAuthn.clearCredentials", { authenticatorId: da.authenticatorId });
  await da.client.send("WebAuthn.addCredential", { authenticatorId: da.authenticatorId, credential: { ...credentials[0], signCount: 10 } });
  await a.getByRole("button", { name: "Sign in" }).click();
  await expect(row(a, first)).toBeVisible();
});

test("the home page lists a game's options", async ({ page }) => {
  const [base, campaign] = [testTable(), testTable()];
  await page.goto(`/${base}`);
  await page.getByLabel("Court deck").selectOption("Scavengers & Scouts");
  await page.getByLabel("Leaders & Lore").selectOption("Fated Leaders");
  await page.getByLabel("Lore cards each").selectOption("2");
  await page.getByLabel("Politics").selectOption("Bloody");
  await page.getByLabel("Reach Feature").selectOption("Random");
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(yourBoard(page)).toBeVisible();
  await page.goto(`/${campaign}`);
  await page.getByLabel("The Blighted Reach").check();
  await page.getByLabel("Kit One").check();
  await page.getByLabel("Beyond the Reach").check();
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  await expect(yourBoard(page)).toBeVisible();
  await page.goto("/");
  const row = (table: string) => page.getByRole("link", { name: table });
  await expect(row(base)).toContainText("Leaders & 2 Lore");
  for (const option of ["Scavengers & Scouts", "Fated Leaders", "Bloody Politics", "Random Reach Feature"]) await expect(row(base)).toContainText(option);
  for (const option of ["Kit One", "Beyond the Reach & Halls of Power"]) await expect(row(campaign)).toContainText(option);
});

test("the new Court deck deals its own cards", async ({ page }) => {
  await page.goto(`/${testTable()}`);
  await page.getByLabel("Court deck").selectOption("Scavengers & Scouts");
  await page.getByRole("button", { name: /^Start/ }).click();
  await expect(page.locator('img[src^="/kit/KC"]')).toHaveCount(4);
});

test("the new Leaders & Lore deals an artifact and 2 leaders", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("altCards", "true"));
  await page.goto(`/${testTable()}`);
  await page.getByLabel("Leaders & Lore").selectOption("Fated Leaders");
  await page.getByRole("button", { name: /^Start/ }).click();
  await page
    .getByText(/Your artifact is/)
    .locator("[data-card]")
    .hover();
  await expect(page.locator("[data-preview]")).toHaveCount(0);
  await page.keyboard.down("Alt");
  await expect(page.locator('img[src^="/kit/KA"]')).toBeVisible();
  await page.keyboard.up("Alt");
  await expect(page.locator("[data-preview]")).toHaveCount(0);
  const leaders = page.locator(".option");
  await expect(leaders).toHaveCount(2);
  await leaders.first().click();
  await expect(page.getByText(/takes/)).not.toHaveCount(0);
});

test("people take the bots' seats, and a sixth waits until someone is away", async ({ browser }) => {
  test.setTimeout(10e3);
  const url = `/${testTable()}`;
  const [first, ...rest] = await Promise.all(Array.from({ length: 6 }, async () => (await browser.newContext()).newPage()));
  await first.goto(url);
  const bots = first.getByRole("button", { name: "Remove bot" });
  await expect(bots).toHaveCount(2);
  const sixth = rest.pop()!;
  await Promise.all(rest.map((page) => page.goto(url)));
  await expect(first.getByRole("button", { name: "Start with 4 friends" })).toBeEnabled();
  await expect(bots).toHaveCount(0);
  await sixth.goto(url);
  await expect(sixth.getByText("Every seat is taken.")).toBeVisible();
  await rest[0].close({ runBeforeUnload: true });
  await expect(sixth.getByRole("button", { name: "Start with 4 friends" })).toBeVisible();
});

const crisis = "/-/test/game?players=3&seed=24&campaign&at=104&then=105";

test("a Crisis steps through the map one place at a time", async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
    setInterval(() => {
      const marks = [...document.querySelectorAll<HTMLElement>("[data-mark]")].map((e) => e.style.left + e.style.top).join();
      if (marks && !seen.includes(marks)) seen.push(marks);
    }, 20);
  });
  await page.goto(`${crisis}&speed=fast`);
  await expect(page.getByText("Resolving…")).toBeVisible({ timeout: 4e3 });
  await expect(page.getByText(/^Waiting for/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen.length)).toBeGreaterThan(1);
});

test("a Crisis's steps can be skipped", async ({ page }) => {
  await page.goto(`${crisis}&speed=slow`);
  await expect(page.getByText("Resolving…")).toBeVisible({ timeout: 4e3 });
  await page.getByRole("button", { name: "Skip ahead" }).click();
  await expect(page.getByText(/^Waiting for/)).toBeVisible({ timeout: 500 });
});

test("the home page lists a lobby until you leave it, and its game once that starts", async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  const [table, other] = [testTable(), testTable()];
  await b.goto(`/${other}`);
  await expect(b.getByRole("button", { name: "Start with 2 bots" })).toBeVisible();
  await a.goto(`/${table}`);
  await expect(a.getByRole("button", { name: "Start with 2 bots" })).toBeVisible();
  await b.goto(`/${table}`);
  await expect(a.getByRole("button", { name: "Start with Player 2 and 2 bots" })).toBeVisible();
  await b.getByRole("link", { name: "Home" }).click();
  const row = (name: string) => b.getByRole("listitem").filter({ hasText: name });
  await expect(row(table)).toContainText("Not started");
  await expect(row(table)).toContainText("Base2 Medium bots");
  await a.getByLabel("Your name").fill("Ann");
  await expect(row(table)).toContainText("with Ann");
  await a.getByLabel("Setup card").selectOption({ index: 1 });
  await expect(row(table)).toContainText("BaseMix Up 1");
  await a.getByLabel("Leaders & Lore").selectOption("Fated Leaders");
  await a.getByRole("button", { name: "Hard" }).first().click();
  await expect(row(table)).toContainText("Leaders & LoreMix Up 1Fated Leaders1 Hard, 1 Medium bots");
  await b.getByRole("button", { name: `Leave ${other}` }).click();
  await expect(row(other)).toHaveCount(0);
  await a.getByRole("button", { name: "Start with Player 2 and 2 bots" }).click();
  await expect(row(table)).toContainText("4p with Ann, bots");
  await expect(b.getByRole("button", { name: `Archive ${table}` })).toBeVisible();
});

test("closing a tab marks you away at once", async ({ browser }) => {
  const url = `/${testTable()}`;
  // browser.newPage()'s close would end its whole context before the page unloads
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  await a.goto(url);
  await expect(a.getByRole("button", { name: "Start with 2 bots" })).toBeVisible();
  await b.goto(url);
  await expect(a.getByRole("button", { name: "Start with Player 2 and 2 bots" })).toBeVisible();
  await b.close({ runBeforeUnload: true });
  await expect(a.getByText("away")).toBeVisible();
});

test("a table shares one feedback chat, and a reply badges it", async ({ browser }) => {
  test.setTimeout(20e3);
  const table = `/${testTable()}`;
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  await a.goto(table);
  await b.goto(table);
  await a.getByRole("button", { name: "Start with Player 2 and 2 bots" }).click();
  const link = (p: Page) => p.getByRole("button", { name: /^Send feedback/ });
  const dot = (p: Page) => link(p).getByRole("img", { name: "New messages" });
  const box = (p: Page) => p.getByRole("textbox", { name: "Your feedback" });
  const close = (p: Page) => p.getByTitle("Close", { exact: true }).click();
  await link(a).click();
  await expect(a.getByText("The other players can see this chat too.")).toBeVisible();
  const text = randomUUID();
  await box(a).fill(text);
  await box(a).press("Enter");
  await expect(a.getByText(text)).toBeVisible();
  await expect(box(a)).toHaveValue("");
  await expect(dot(b)).toBeVisible();
  await link(b).click();
  await expect(b.getByText(text)).toBeVisible();
  await box(b).press("Escape");
  await expect(box(b)).toBeHidden();
  await expect(dot(b)).toBeHidden();
  await close(a);
  await promisify(execFile)("pnpm", ["exec", "convex", "run", "test:reply", JSON.stringify({ text, reply: "Fixed!" })]);
  for (const p of [a, b]) {
    await expect(dot(p)).toBeVisible();
    await expect(p.getByText("Fixed!")).toBeHidden();
  }
  await link(b).click();
  await box(b).fill("Thanks!");
  await b.getByRole("button", { name: "Send", exact: true }).click();
  await expect(b.getByText("Thanks!")).toBeVisible();
  await a.goto("/");
  await a.getByText("Your feedback").click();
  for (const words of [text, "Fixed!", "Thanks!"]) await expect(a.getByText(words, { exact: true })).toBeVisible();
  await a.goto("/-/dashboard?tab=feedback");
  await a.getByRole("button", { name: "Thanks!" }).first().click();
  for (const words of [text, "Fixed!"]) await expect(a.getByText(words, { exact: true })).toBeVisible();
  await a.getByRole("button", { name: "Resolve" }).click();
  await expect(a.getByRole("button", { name: "Reopen" })).toBeVisible();
  await box(b).fill("One more thing (see https://arcs.place/test?at=3).");
  await box(b).press("Enter");
  await expect(a.getByRole("button", { name: "Resolve" })).toBeVisible();
  for (const p of [a, b]) await expect(p.getByRole("link", { name: "https://arcs.place/test?at=3", exact: true })).toHaveAttribute("href", "https://arcs.place/test?at=3");
});

test("a table's link has a preview image", async ({ request }) => {
  const page = await (await request.get("/maple-ku8")).text();
  const image = page.match(/property="og:image" content="https:\/\/arcs\.place([^"]+)"/)![1];
  const card = await request.get(image.replaceAll("&amp;", "&"));
  expect([card.status(), card.headers()["content-type"]]).toEqual([200, "image/webp"]);
});
