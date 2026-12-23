import "../styles/globals.css";
import { Analytics } from "@vercel/analytics/next";
import type { AppProps } from "next/app";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import Head from "next/head";
import { Errors } from "../components/Errors";
import { Sky } from "../components/Sky";

// the local backend from another device, like a phone on the LAN
const url = process.env.NEXT_PUBLIC_CONVEX_URL!;
const convex = new ConvexReactClient(typeof window === "undefined" ? url : url.replace("127.0.0.1", location.hostname));

export default function App({ Component, pageProps, router }: AppProps) {
  return (
    <ConvexProvider client={convex}>
      <Head>
        <title>Arcs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#14112a" />
        <link key="icon" rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </Head>
      {/* a new page resets a crash; a new query, like the dashboard's tab, keeps the page */}
      <div className="isolate">
        <Sky />
        <Errors key={router.asPath.split(/[?#]/)[0]} convex={convex}>
          <Component {...pageProps} />
        </Errors>
      </div>
      <Analytics />
    </ConvexProvider>
  );
}
