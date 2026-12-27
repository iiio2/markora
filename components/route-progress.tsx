import { useRouter } from "next/router";
import { useEffect, useState } from "react";

/** Pages load their data on the server, so this shows that a tapped link is working. */
export const RouteProgress = () => {
  const { events } = useRouter();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const start = () => setLoading(true);
    const stop = () => setLoading(false);
    events.on("routeChangeStart", start);
    events.on("routeChangeComplete", stop);
    events.on("routeChangeError", stop);
    return () => {
      events.off("routeChangeStart", start);
      events.off("routeChangeComplete", stop);
      events.off("routeChangeError", stop);
    };
  }, [events]);

  if (!loading) return null;
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-50 h-1 origin-left animate-route-progress bg-brand motion-reduce:animate-none"
    />
  );
};
