import React, { useEffect, useRef, useState } from "react";
import logger from "../utils/logger";
import {
  Animated,
  Easing as RNEasing,
  Image as RNImage,
  LayoutAnimation,
  ScrollView as RNScrollView,
  Text as RNText,
  AccessibilityInfo,
} from "react-native";

let reduceMotionGlobal = false;

function setReduceMotion(v) {
  reduceMotionGlobal = Boolean(v);
}

AccessibilityInfo.isReduceMotionEnabled?.()
  .then(setReduceMotion)
  .catch(() => {
    logger.warn("AccessibilityInfo isReduceMotionEnabled no disponible");
  });
const subscription = AccessibilityInfo.addEventListener?.(
  "reduceMotionChanged",
  setReduceMotion,
);

export function useReducedMotion() {
  const [rm, setRm] = useState(reduceMotionGlobal);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(setRm)
      .catch(() => {
        logger.warn("AccessibilityInfo isReduceMotionEnabled no disponible");
      });
    return () => subscription?.remove?.();
  }, []);
  return rm;
}

export class MotionConfig {
  constructor(type, opts = {}) {
    this.type = type;
    this.delayMs = opts.delayMs ?? 0;
    this.durationMs = opts.durationMs ?? 300;
    this.spring = opts.spring ?? false;
    this.dampingV = opts.dampingV ?? 17;
    this.stiffnessV = opts.stiffnessV ?? 220;
  }

  _clone(patch) {
    return new MotionConfig(this.type, {
      delayMs: this.delayMs,
      durationMs: this.durationMs,
      spring: this.spring,
      dampingV: this.dampingV,
      stiffnessV: this.stiffnessV,
      ...patch,
    });
  }

  delay(ms) {
    return this._clone({ delayMs: ms });
  }

  duration(ms) {
    return this._clone({ durationMs: ms });
  }

  springify() {
    return this._clone({ spring: true });
  }

  damping(n) {
    return this._clone({ dampingV: n });
  }

  stiffness(n) {
    return this._clone({ stiffnessV: n });
  }
}

export const FadeIn = new MotionConfig("fade");
export const FadeInUp = new MotionConfig("fade-up");
export const FadeInDown = new MotionConfig("fade-down");
export const FadeInRight = new MotionConfig("fade-right");
export const FadeInLeft = new MotionConfig("fade-left");
export const ZoomIn = new MotionConfig("zoom");
export const FadeOut = new MotionConfig("fade");
export const FadeOutUp = new MotionConfig("fade");
export const LinearTransition = new MotionConfig("layout");

const PRESETS = {
  fade: {},
  "fade-up": { translateY: 18 },
  "fade-down": { translateY: -18 },
  "fade-right": { translateX: 20 },
  "fade-left": { translateX: -20 },
  zoom: { scale: 0.88 },
};

export const MotionView = React.forwardRef(function MotionView(
  { entering, exiting, layout, style, children, ...rest },
  ref,
) {
  const cfg = entering && !reduceMotionGlobal ? entering : null;
  const [progress] = useState(() => new Animated.Value(0));

  const entranceStyle = (() => {
    if (!cfg) return null;
    const preset = PRESETS[cfg.type] || {};
    const channels = { opacity: progress };
    if (preset.translateY != null) {
      channels.transform = channels.transform || [];
      channels.transform.push({
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [preset.translateY, 0],
          extrapolate: "clamp",
        }),
      });
    }
    if (preset.translateX != null) {
      channels.transform = channels.transform || [];
      channels.transform.push({
        translateX: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [preset.translateX, 0],
          extrapolate: "clamp",
        }),
      });
    }
    if (preset.scale != null) {
      channels.transform = channels.transform || [];
      channels.transform.push({
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [preset.scale, 1],
          extrapolate: "clamp",
        }),
      });
    }
    return channels;
  })();

  useEffect(() => {
    if (!cfg) {
      progress.setValue(1);
      return;
    }
    const timer = setTimeout(() => {
      if (cfg.spring) {
        Animated.spring(progress, {
          toValue: 1,
          friction: Math.max(5, Math.min(30, cfg.dampingV)),
          tension: cfg.stiffnessV,
          useNativeDriver: true,
        }).start();
      } else {
        Animated.timing(progress, {
          toValue: 1,
          duration: cfg.durationMs,
          easing: RNEasing.out(RNEasing.cubic),
          useNativeDriver: true,
        }).start();
      }
    }, cfg.delayMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (layout && !reduceMotionGlobal) {
      try {
        LayoutAnimation.configureNext(
          LayoutAnimation.Presets.easeInEaseOut,
          () => {},
          () => {},
        );
      } catch {}
    }
  });

  const mergedStyle = entranceStyle
    ? [style, { opacity: entranceStyle.opacity }]
    : [style];
  if (entranceStyle?.transform?.length) {
    mergedStyle.push({ transform: entranceStyle.transform });
  }

  return (
    <Animated.View ref={ref} style={mergedStyle} {...rest}>
      {children}
    </Animated.View>
  );
});

export const MotionScrollView = RNScrollView;

const AnimatedNamespace = {
  View: MotionView,
  ScrollView: RNScrollView,
  Text: RNText,
  Image: RNImage,
};

export default AnimatedNamespace;
