import type { AppProps } from "next/app";
import { Noto_Sans_Bengali } from "next/font/google";
import { PageTransition } from "@/components/page-transition";
import { RouteProgress } from "@/components/route-progress";
import "@/styles/globals.css";

// One family for both scripts, so Bangla and English match in weight and size.
const noto = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  axes: ["wdth"],
  variable: "--font-noto",
});

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className={`${noto.variable} font-sans`}>
      <RouteProgress />
      <PageTransition>
        <Component {...pageProps} />
      </PageTransition>
    </div>
  );
}
