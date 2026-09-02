import { useMemo } from "react";
import { FadeInUp, useReducedMotion } from "../../lib/motion";

export function useStaggeredEntrance(index = 0, delay = 45, spring = true) {
  const reduceMotion = useReducedMotion();

  return useMemo(() => {
    if (reduceMotion) return undefined;
    let config = FadeInUp.delay(index * delay).duration(280);
    return spring ? config.springify() : config;
  }, [index, delay, spring, reduceMotion]);
}
