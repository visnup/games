/** This browser's random id, kept in `localStorage` as `id`, made on first use. Feedback replies find their sender by it, and the dashboard counts a person's games by it. */
export function browser(make = true) {
  // TODO: drop after 2027-01-21. Feedback kept this id as `sender` before 2026-12-21.
  const old = localStorage.getItem("sender");
  if (old) {
    if (!localStorage.getItem("id")) localStorage.setItem("id", old);
    localStorage.removeItem("sender");
  }
  let id = localStorage.getItem("id") ?? undefined;
  if (!id && make) localStorage.setItem("id", (id = random()));
  return id;
}

// randomUUID needs a secure context, and http on the LAN isn't one
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
