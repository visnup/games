import type { NextApiRequest, NextApiResponse } from "next";

/** The live deployment's versions: its git commit, and a hash of the engine for each kind of game. */
export default function version(_: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.json(JSON.parse(process.env.VERSIONS!));
}
