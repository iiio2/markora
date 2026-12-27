import type { AppProps } from "next/app";
import { Anek_Bangla } from "next/font/google";
import { RouteProgress } from "@/components/route-progress";
import "@/styles/globals.css";

// One family for both scripts, so Bangla and English match in weight and size.
const anek = Anek_Bangla({ subsets: ["bengali", "latin"], variable: "--font-anek" });

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className={`${anek.variable} font-sans`}>
      <RouteProgress />
      <Component {...pageProps} />
    </div>
  );
}
