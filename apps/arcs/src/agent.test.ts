import assert from "node:assert/strict";
import { test } from "node:test";
import { describeAgent } from "./agent.ts";

test("a user agent reads as its device and browser", () => {
  const webkit = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const chrome = "AppleWebKit/537.36 (KHTML, like Gecko)";
  for (const [agent, words] of [
    [`Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${webkit} Version/27.2 Mobile/15E148 Safari/604.1`, "iPhone · Safari 27.2"],
    [`Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${webkit} Version/27.2 Mobile/15E148 Safari/604.1 Ddg/27.2`, "iPhone · DuckDuckGo 27.2"],
    [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${webkit} Version/27.3.1 Safari/605.1.15`, "Mac or iPad · Safari 27.3"],
    [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${chrome} Chrome/161.0.8219.4 Safari/537.36`, "Mac · Chrome 161"],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0`, "Windows · Edge 159"],
    [`Mozilla/5.0 (Linux; Android 6.0.1; SM-G930T) ${chrome} Chrome/106.0.0.0 Mobile Safari/537.36`, "Android · Chrome 106"],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0", "Linux · Firefox 150"],
    ["curl/8.0", "curl/8.0"],
  ])
    assert.equal(describeAgent(agent), words);
});
