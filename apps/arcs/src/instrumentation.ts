import type { Instrumentation } from "next";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";

export const onRequestError: Instrumentation.onRequestError = async (e, request) => {
  const error = e instanceof Error ? e : new Error(String(e));
  await new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!)
    .mutation(api.errors.report, { where: "server", message: error.message, stack: error.stack, url: request.path, built: Number(process.env.BUILT) })
    .catch(() => {});
};
