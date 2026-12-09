// Animated number that counts up to its target value.
// Used for summary card amounts to make them feel alive on load.

import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "../../lib/utils";

interface Props {
  value: number;
  /** Duration of the animation in ms. Defaults to 900. */
  durationMs?: number;
  /** Whether to format as USD currency. If false, outputs a plain number. */
  currency?: boolean;
}

export function AnimatedNumber({
  value,
  durationMs = 900,
  currency = true,
}: Props) {
  const [display, setDisplay] = useState(value);
  const startValueRef = useRef(value);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    // Starting point for this animation is wherever we currently are,
    // not always 0 — this way repeat updates tween from the old number
    // to the new one instead of restarting from zero.
    startValueRef.current = display;
    startTimeRef.current = null;

    function step(timestamp: number) {
      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }
      const elapsed = timestamp - startTimeRef.current;
      const t = Math.min(1, elapsed / durationMs);

      // easeOutCubic — fast start, gentle land. Feels more natural than linear.
      const eased = 1 - Math.pow(1 - t, 3);
      const next =
        startValueRef.current + (value - startValueRef.current) * eased;
      setDisplay(next);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    }

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
    // We intentionally leave `display` out of deps so changes don't restart
    // the animation mid-flight; we only re-run when the target value changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, durationMs]);

  return (
    <>
      {currency
        ? formatCurrency(display)
        : Math.round(display).toLocaleString()}
    </>
  );
}
