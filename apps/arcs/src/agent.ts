const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];
/** The browsers built on another come before it: Edge's agent names Chrome and Safari too. */
const BROWSERS: [RegExp, string][] = [
  [/Edg(?:A|iOS)?\/(\d+(?:\.[1-9]\d*)?)/, "Edge"],
  [/OPR\/(\d+(?:\.[1-9]\d*)?)/, "Opera"],
  [/SamsungBrowser\/(\d+(?:\.[1-9]\d*)?)/, "Samsung Internet"],
  [/Ddg\/(\d+(?:\.[1-9]\d*)?)/, "DuckDuckGo"],
  [/(?:Firefox|FxiOS)\/(\d+(?:\.[1-9]\d*)?)/, "Firefox"],
  [/(?:Chrome|CriOS)\/(\d+(?:\.[1-9]\d*)?)/, "Chrome"],
  [/Version\/(\d+(?:\.[1-9]\d*)?).*Safari/, "Safari"],
];

/** A user agent in a few words: "iPhone · Safari 27.2". */
export function describeAgent(agent: string) {
  const [, version, browser] = BROWSERS.flatMap(([is, name]) => {
    const m = agent.match(is);
    return m ? [[...m.slice(0, 2), name]] : [];
  })[0] ?? ["", "", ""];
  // an iPad's Safari says it's a Mac
  const system = SYSTEMS.find(([is]) => is.test(agent))?.[1] ?? (/Macintosh/.test(agent) ? (browser === "Safari" ? "Mac or iPad" : "Mac") : "");
  return [system, `${browser} ${version}`.trim()].filter(Boolean).join(" · ") || agent;
}
