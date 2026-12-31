/** This browser's random id, kept in `localStorage` as `id`, made on first use. The dashboard counts a person's games by it. */
export function browser() {
  // TODO: drop after 2027-01-21. Feedback kept this id as `sender` before 2026-12-21.
  const old = localStorage.getItem("sender");
  if (old) {
    if (!localStorage.getItem("id")) localStorage.setItem("id", old);
    localStorage.removeItem("sender");
  }
  let id = localStorage.getItem("id");
  if (!id) localStorage.setItem("id", (id = random()));
  return id;
}

/** Names this browser's account to `convex/accounts.ts`: its id, or what it signed in with. */
export const key = () => localStorage.getItem("session") ?? browser();

export const subscribe = (changed: () => void) => {
  addEventListener("storage", changed);
  return () => removeEventListener("storage", changed);
};
const changed = () => dispatchEvent(new Event("storage")); // the browser tells only other tabs

export function signedIn(account: string, secret: string) {
  localStorage.setItem("session", `${account}.${secret}`);
  changed();
}

/** Signs this browser out of `who`, unless another tab has, and drops what it copied from the account. One that never signed in gets a new id, and so a new account. */
export function forget(who: string) {
  if (key() !== who) return;
  localStorage.removeItem(localStorage.getItem("session") ? "session" : "id");
  for (const k of Object.keys(localStorage)) if (k.startsWith("player ") || k === "name" || k === "step" || k === "color") localStorage.removeItem(k);
  changed();
}

// not randomUUID: it needs https, and the dev server on the LAN is http. 18 bytes, so base64 has no padding.
export const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
