import Head from "next/head";

const SITE = "https://arcs.place";

/** The tags a shared link's preview reads: Discord, iMessage and the like don't run JavaScript, so the server's page needs them. */
export function Share({ title, description, path = "", image }: { title: string; description: string; path?: string; image: string }) {
  return (
    <Head>
      <meta property="og:site_name" content="Arcs" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={`${SITE}/${path}`} />
      <meta property="og:image" content={`${SITE}${image}`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
    </Head>
  );
}
