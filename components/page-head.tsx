import Head from "next/head";

export const PageHead = ({ title, description }: { title: string; description?: string }) => (
  <Head>
    <title>{`${title} | Markora`}</title>
    {description && <meta name="description" content={description} />}
  </Head>
);
