import { useEffect, useRef, useState } from "react";

const CARS = ["first", "second", "third", "fourth", "fifth", "sixth"];

/** A doorway with the light on behind it. Its two halves slide apart once the train has stopped. */
const Door = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 16)`}>
    <rect width="32" height="38" className="fill-edge" />
    {[
      { side: 0, slide: "-translate-x-3 motion-safe:animate-door-left" },
      { side: 16, slide: "translate-x-3 motion-safe:animate-door-right" },
    ].map(({ side, slide }) => (
      <g key={side} className={slide}>
        <rect x={side} width="16" height="38" className="fill-paper stroke-ink" strokeWidth="1.5" />
        <rect x={side + 4} y="5" width="8" height="14" rx="1.5" className="fill-ink" />
      </g>
    ))}
  </g>
);

const Car = () => (
  <svg viewBox="0 0 200 64" className="h-full shrink-0">
    <path d="M20 56h40v6H20zM140 56h40v6h-40zM194 46h6v6h-6z" className="fill-outline" />
    <rect x="1" y="6" width="193" height="50" rx="5" className="fill-paper" />
    <path d="M1 42h193v6H1z" className="fill-brand" />
    <path d="M12 16h26v18H12zM84 16h26v18H84zM156 16h26v18h-26z" className="fill-ink" />
    <Door x={45} />
    <Door x={117} />
  </svg>
);

const FrontCar = () => (
  <svg viewBox="0 0 200 64" className="h-full shrink-0">
    <path d="M20 56h40v6H20zM130 56h40v6h-40z" className="fill-outline" />
    <path d="M6 6h132c30 0 48 20 56 42 2 5-1 8-6 8H6a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z" className="fill-paper" />
    <path d="M1 42h190.500l2.500 6H1z" className="fill-brand" />
    <path d="M12 16h26v18H12zM84 16h26v18H84zM122 16h15c16 0 27 7 35 18h-50z" className="fill-ink" />
    <rect x="176" y="49" width="12" height="4" rx="2" className="fill-edge" />
    <Door x={45} />
  </svg>
);

/**
 * A train pulling in along the platform edge below it. Decorative. It waits until it is on screen,
 * because on a phone it starts below the fold.
 */
export const Train = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [due, setDue] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setDue(true);
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="relative h-14 overflow-hidden sm:h-18">
      <div
        className={`absolute right-4 bottom-0 flex h-full motion-safe:animate-arrive sm:right-[8%] ${
          due ? "" : "[animation-play-state:paused]! **:[animation-play-state:paused]!"
        }`}
      >
        {CARS.map((car) => (
          <Car key={car} />
        ))}
        <FrontCar />
      </div>
    </div>
  );
};
