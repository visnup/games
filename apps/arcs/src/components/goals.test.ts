import assert from "node:assert/strict";
import test from "node:test";
import { goals, objective, title } from "./goals.ts";

test("goals gives two grand ambitions for each A and B Fate", () => {
  for (let k = 1; k <= 16; k++) {
    const two = goals(`F${k}`);
    assert.equal(two.length, 2, `F${k}`);
    for (const x of two) assert.match(x, /^[A-Z0-9][^*]+$/, `F${k}: ${x}`);
  }
  assert.deepEqual(goals("F6"), ["Have more Guild cards than each Rival.", "Have the initiative marker."]);
  assert.deepEqual(goals("F11")[0], "Every player has Outrage.");
});

test("Campaign Kit One words the objectives it changes, and leaves the rest", () => {
  assert.match(objective("F7", 1, true)!, /each time you place an Imperial ship/);
  assert.doesNotMatch(objective("F7", 1)!, /each time you place an Imperial ship/);
  assert.equal(objective("F2", 1, true), objective("F2", 1));
});

test("every objective has a title", () => {
  for (let k = 1; k <= 24; k++)
    for (const act of [1, 2, 3])
      for (const kit of [false, true]) {
        const text = objective(`F${k}`, act, kit);
        if (text) assert.match(title(text) ?? "", /^[A-Z][^*\n]+$/, `F${k}, Act ${act}`);
      }
  assert.equal(title(objective("F12", 2)!), "Grow Your Hoard of Resources");
  assert.equal(title(objective("F25", 1, true)!), "Shape Imperial Policy");
  assert.equal(title(objective("F26", 1, true)!), "Form the Militant Vanguard");
  assert.equal(title(objective("F26", 3, true)!), "Ensure Freestate Hegemony");
});
