export const allowsMotion = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Starts gently too, so the eye can follow the height as it changes. */
const EASE_HEIGHT = "cubic-bezier(0.4, 0, 0.2, 1)";
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const OPEN_MS = 380;
const CLOSE_MS = 260;

/** Rows after this one arrive together, so a long list does not keep anyone waiting. */
const LAST_STEP = 7;
const STEP_MS = 40;

const sliding = new WeakMap<HTMLElement, Animation>();

/**
 * Slides content open or shut. Done in script because only some browsers can do it in CSS. Going
 * the other way halfway through carries on from the current height. `onDone` is where closed
 * content is hidden.
 */
export const slide = (element: HTMLElement, opening: boolean, onDone?: () => void) => {
  if (!allowsMotion()) {
    onDone?.();
    return;
  }
  const previous = sliding.get(element);
  const from = opening && !previous ? 0 : element.offsetHeight;
  previous?.cancel();
  const full = element.offsetHeight || 1;

  const animation = element.animate(
    [
      { height: `${from}px`, opacity: Math.min(1, from / full), overflow: "clip" },
      { height: opening ? `${full}px` : "0px", opacity: opening ? 1 : 0, overflow: "clip" },
    ],
    { duration: opening ? OPEN_MS : CLOSE_MS, easing: EASE_HEIGHT, fill: "forwards" },
  );
  sliding.set(element, animation);
  animation.addEventListener("finish", () => {
    sliding.delete(element);
    onDone?.();
    // Hands the height back to the page, so content that grows later is not cut off.
    animation.cancel();
  });

  if (!opening || previous) return;
  for (const [index, row] of element.querySelectorAll("li").entries()) {
    row.animate([{ opacity: 0, transform: "translateY(-0.5rem)" }, {}], {
      duration: 320,
      delay: 60 + Math.min(index, LAST_STEP) * STEP_MS,
      easing: EASE_OUT,
      fill: "backwards",
    });
  }
};
