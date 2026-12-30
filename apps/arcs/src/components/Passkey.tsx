import { browserSupportsWebAuthn, startAuthentication, startRegistration, WebAuthnError } from "@simplewebauthn/browser";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import Link from "next/link";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { browser, forget, key, random, signedIn } from "../browser.ts";
import { labeled } from "./account.ts";

const LINK = "bg-transparent p-0 text-inherit underline hover:opacity-100";

/** Saves `account` with a passkey, signs in to one after `ask`, or signs out. */
export function Passkey({ account, ask = "Saved a game already?" }: { account: FunctionReturnType<typeof api.accounts.get>; ask?: string }) {
  const create = useMutation(api.passkeys.create);
  const save = useMutation(api.passkeys.save);
  const offer = useMutation(api.passkeys.offer);
  const signIn = useMutation(api.passkeys.signIn);
  const signOut = useMutation(api.passkeys.signOut);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!browserSupportsWebAuthn()) return null;
  const run = (act: () => Promise<unknown>) => () => {
    setError("");
    setBusy(true);
    act()
      .catch((e) => {
        // closing the browser's own dialog
        if (e instanceof Error && e.name === "NotAllowedError") return;
        setError(
          e instanceof ConvexError
            ? String(e.data)
            : e instanceof WebAuthnError && e.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"
              ? "This device already has a passkey for these tables."
              : "That didn't work. Try again.",
        );
      })
      .finally(() => setBusy(false));
  };
  const keep = run(async () => {
    const who = key(); // another tab may sign in while the dialog is up
    const { options, challenge } = await create({ key: who });
    const response = await startRegistration({ optionsJSON: options });
    labeled(options.user);
    await save({ key: who, challenge, response });
  });
  const enter = run(async () => {
    const { options, challenge } = await offer({});
    const secret = random();
    signedIn(await signIn({ browser: browser(), secret, challenge, response: await startAuthentication({ optionsJSON: options }) }), secret);
  });
  const leave = run(async () => {
    const who = key();
    await signOut({ key: who });
    forget(who);
  });
  return (
    <p className="mt-6 mb-0 text-xs text-balance opacity-75">
      {account?.saved ? (
        <>
          Your tables are saved with your passkey.{" "}
          <button className={LINK} disabled={busy} onClick={leave}>
            Sign out
          </button>
          {account.owner && (
            <>
              {" · "}
              <Link href="/-/dashboard" className={LINK}>
                Dashboard
              </Link>
            </>
          )}
        </>
      ) : (
        <>
          {!!account?.tables.length && (
            <>
              <button className={LINK} disabled={busy} onClick={keep}>
                Save your tables with a passkey
              </button>{" "}
              to open them in other browsers.{" "}
            </>
          )}
          {ask}{" "}
          <button className={LINK} disabled={busy} onClick={enter}>
            Sign in
          </button>
        </>
      )}
      {error && <span className="mt-1 block text-accent">{error}</span>}
    </p>
  );
}
