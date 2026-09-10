import { useState, useEffect } from "react";
import { useReducedMotion } from "../../lib/motion";

export function useCounterAnimation({
  to = 0,
  from = 0,
  duration = 900,
  decimals = 0,
  disabled = false,
}) {
  const reduceMotion = useReducedMotion();
  const skip = disabled || reduceMotion;
  const [display, setDisplay] = useState(from);

  useEffect(() => {
    if (skip) return undefined;
    let raf = null;
    let start = null;
    const factor = Math.pow(10, decimals);

    const tick = (ts) => {
      if (start == null) start = ts;
      const t = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round((from + (to - from) * eased) * factor) / factor);
      if (t < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, from, duration, decimals, skip]);

  // Sin animación (o con movimiento reducido) se muestra el destino directo.
  return skip ? to : display;
}
