/**
 * This browser's random id, kept in `localStorage`, made on first use. Feedback replies find their sender by it, and the
 * dashboard counts a person's games by it. Its key stays `sender`, its name when only feedback used it.
 */
export function browser(make = true) {
  let id = localStorage.getItem("sender") ?? undefined;
  if (!id && make) localStorage.setItem("sender", (id = crypto.randomUUID()));
  return id;
}
