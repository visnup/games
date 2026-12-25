/** Throws unless `k` matches Convex's `SECRET`. A local backend needs none. */
export function owner(k: string) {
  const { SECRET, CONVEX_CLOUD_URL } = process.env;
  if (SECRET ? k !== SECRET : !CONVEX_CLOUD_URL?.startsWith("http://127.0.0.1:")) throw new Error("Not allowed");
}
