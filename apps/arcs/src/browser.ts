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

// not randomUUID: it needs https, and the dev server on the LAN is http. 18 bytes, so base64 has no padding.
const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
