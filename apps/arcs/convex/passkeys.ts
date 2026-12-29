import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON, AuthenticatorTransport, RegistrationResponseJSON } from "@simplewebauthn/server";
import { ConvexError, v } from "convex/values";
import { accountOf, hash, own } from "./accounts.js";
import { internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { internalMutation, mutation, type MutationCtx } from "./_generated/server.js";

// a passkey works only on the domain it was made for, so changing this locks everyone out
const site = () => (process.env.CONVEX_CLOUD_URL?.startsWith("http://127.0.0.1:") ? { id: "localhost", origin: "http://localhost:3050" } : { id: "arcs.place", origin: "https://arcs.place" });

/** Keeps `value` for its one answer, for 5 minutes. */
async function ask({ db, scheduler }: MutationCtx, value: string) {
  const challenge = await db.insert("challenges", { value });
  await scheduler.runAfter(5 * 60e3, internal.passkeys.expire, { challenge });
  return challenge;
}

export const expire = internalMutation({
  args: { challenge: v.id("challenges") },
  handler: async ({ db }, { challenge }) => {
    if (await db.get("challenges", challenge)) await db.delete("challenges", challenge);
  },
});

async function asked({ db }: MutationCtx, challenge: Id<"challenges">) {
  const c = await db.get("challenges", challenge);
  if (!c) throw new ConvexError("That took too long. Try again.");
  await db.delete("challenges", challenge);
  const { id, origin } = site();
  return { expectedChallenge: c.value, expectedOrigin: origin, expectedRPID: id, requireUserVerification: false };
}

/** `key`'s account, to add a passkey to. Once it has one, a browser's bare id can't add another. */
async function open(ctx: MutationCtx, key: string) {
  const account = await accountOf(ctx, key);
  if (account?.passkeys?.length && !key.includes(".")) throw new ConvexError("Sign in first.");
  return account;
}

/** What the browser needs to make a passkey for `key`'s account. */
export const create = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const account = await open(ctx, key);
    if (!account) throw new ConvexError("Play a game first, so there's something to save.");
    const options = await generateRegistrationOptions({
      rpName: "Arcs",
      rpID: site().id,
      userID: new TextEncoder().encode(account._id),
      userName: account.name ?? "Player",
      attestationType: "none",
      supportedAlgorithmIDs: [-7, -257], // ES256, and RS256 for some of Windows Hello
      excludeCredentials: account.passkeys?.map((p) => ({ id: p.id, transports: p.transports as AuthenticatorTransport[] })),
      authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
    });
    return { options, challenge: await ask(ctx, options.challenge) };
  },
});

/** Adds the passkey the browser made to `key`'s account. */
export const save = mutation({
  args: { key: v.string(), challenge: v.id("challenges"), response: v.any() },
  handler: async (ctx, { key, challenge, response }) => {
    const account = await open(ctx, key);
    const { verified, registrationInfo } = await verifyRegistrationResponse({ response: response as RegistrationResponseJSON, ...(await asked(ctx, challenge)) });
    if (!account || !verified) throw new ConvexError("That passkey didn't work.");
    const { id, publicKey, counter, transports } = registrationInfo.credential;
    await ctx.db.patch("accounts", account._id, { passkeys: [...(account.passkeys ?? []), { id, publicKey: new Uint8Array(publicKey).buffer, counter, transports }] });
  },
});

/** What the browser needs to offer its passkeys for this site. */
export const offer = mutation({
  args: {},
  handler: async (ctx) => {
    const options = await generateAuthenticationOptions({ rpID: site().id, userVerification: "preferred" });
    return { options, challenge: await ask(ctx, options.challenge) };
  },
});

/**
 * Signs `browser` in to a passkey's account until it signs out, and returns the account's id.
 * `secret` is the browser's own, and only its hash is kept. The tables of the browser's own account
 * join this one's.
 */
export const signIn = mutation({
  args: { browser: v.string(), secret: v.string(), challenge: v.id("challenges"), response: v.any() },
  handler: async (ctx, { browser, secret, challenge, response: given }) => {
    const response = given as AuthenticationResponseJSON;
    const expected = await asked(ctx, challenge);
    const id = ctx.db.normalizeId("accounts", new TextDecoder().decode(Uint8Array.from(atob((response.response.userHandle ?? "").replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
    const account = id && (await ctx.db.get("accounts", id));
    const passkey = account && account.passkeys?.find((p) => p.id === response.id);
    if (!passkey) throw new ConvexError("No account has that passkey.");
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response,
      ...expected,
      credential: { id: passkey.id, publicKey: new Uint8Array(passkey.publicKey), counter: passkey.counter, transports: passkey.transports as AuthenticatorTransport[] },
    });
    if (!verified || secret.length < 24) throw new ConvexError("That passkey didn't work.");
    const mine = await own(ctx, browser);
    const known = new Set(account.tables.map((t) => t.player));
    await ctx.db.patch("accounts", account._id, {
      name: account.name ?? mine?.name,
      speed: account.speed ?? mine?.speed,
      tables: [...account.tables, ...(mine?.tables ?? []).filter((t) => !known.has(t.player))],
      passkeys: account.passkeys!.map((p) => (p === passkey ? { ...p, counter: authenticationInfo.newCounter } : p)),
      sessions: [...(account.sessions ?? []), await hash(secret)].slice(-10),
    });
    return account._id;
  },
});

export const signOut = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const account = await accountOf(ctx, key);
    const gone = await hash(key.split(".")[1] ?? "");
    if (account) await ctx.db.patch("accounts", account._id, { sessions: account.sessions?.filter((s) => s !== gone) });
  },
});
