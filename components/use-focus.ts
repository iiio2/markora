import { useEffect, useRef } from "react";

/**
 * Moves focus to content that has just replaced the control the user pressed, so keyboard and
 * screen reader users are not sent back to the top. The element needs `tabIndex={-1}`.
 */
export const useFocusOnMount = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
};
