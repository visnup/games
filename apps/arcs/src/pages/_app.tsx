import "../styles/globals.css";
import { Analytics } from "@vercel/analytics/next";
import type { AppProps } from "next/app";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import Head from "next/head";
import { Errors } from "../components/Errors";
import { useHydrated } from "../components/hydrated";
import { Sky, useSky } from "../components/Sky";

// the local backend from another device, like a phone on the LAN
const url = process.env.NEXT_PUBLIC_CONVEX_URL!;
const convex = new ConvexReactClient(typeof window === "undefined" ? url : url.replace("127.0.0.1", location.hostname));

/** For a browser without `toSorted`: Chrome before 110, Safari before 16 or Firefox before 115. */
const Unsupported = () => {
  useSky();
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <section className="panel max-w-sm p-6 text-center text-balance">
        <h1 className="m-0 mb-2 text-xl">This browser is unsupported</h1>
        <p className="m-0">Update it, or open this page in another browser or on another device.</p>
      </section>
    </main>
  );
};

export default function App({ Component, pageProps, router }: AppProps) {
  const unsupported = useHydrated() && !("toSorted" in Array.prototype);
  return (
    <ConvexProvider client={convex}>
      <Head>
        <title>Arcs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#14112a" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </Head>
      {/* a new page resets a crash; a new query, like the dashboard's tab, keeps the page */}
      <div className="isolate">
        <Sky />
        <Errors key={router.asPath.split(/[?#]/)[0]} convex={convex}>
          {unsupported ? <Unsupported /> : <Component {...pageProps} />}
        </Errors>
      </div>
      <Analytics />
    </ConvexProvider>
  );
}
