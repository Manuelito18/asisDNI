import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { View, Text, Pressable, StyleSheet, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../theme/ThemeProvider";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";
import { Icon } from "./Icon";

const ToastContext = createContext(null);

const TYPE_CONFIG = {
  success: {
    icon: "checkmark.circle.fill",
    bg: "success",
    haptic: HAPTIC.success,
  },
  error: {
    icon: "xmark.circle.fill",
    bg: "error",
    haptic: HAPTIC.error,
  },
  warning: {
    icon: "exclamationmark.triangle.fill",
    bg: "warning",
    haptic: HAPTIC.warning,
  },
  info: {
    icon: "info.circle.fill",
    bg: "primary",
    haptic: null,
  },
};

let toastId = 0;

export function ToastProvider({ children, maxVisible = 3 }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 200);
  }, []);

  const show = useCallback(
    ({ type = "info", message, duration = 2800, actionLabel, onAction }) => {
      const id = ++toastId;
      setToasts((prev) => [
        ...prev.slice(-(maxVisible - 1)),
        { id, type, message, duration, actionLabel, onAction, leaving: false },
      ]);
      if (duration > 0) {
        const timer = setTimeout(() => dismiss(id), duration);
        timers.current.set(id, timer);
      }
      return id;
    },
    [dismiss, maxVisible],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  const value = useMemo(
    () => ({
      show,
      success: (message, opts) => show({ type: "success", message, ...opts }),
      error: (message, opts) => show({ type: "error", message, ...opts }),
      warning: (message, opts) => show({ type: "warning", message, ...opts }),
      info: (message, opts) => show({ type: "info", message, ...opts }),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

function ToastViewport({ toasts, onDismiss }) {
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTheme();

  return (
    <View
      pointerEvents="box-none"
      style={[
        StyleSheet.absoluteFill,
        {
          paddingTop: insets.top + 8,
          paddingHorizontal: spacing.lg,
        },
      ]}
    >
      <View pointerEvents="box-none" style={{ gap: 8 }}>
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            colors={colors}
            onDismiss={onDismiss}
          />
        ))}
      </View>
    </View>
  );
}

function ToastItem({ toast, colors, onDismiss }) {
  const config = TYPE_CONFIG[toast.type] || TYPE_CONFIG.info;
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(progress, {
      toValue: 1,
      friction: 8,
      tension: 210,
      useNativeDriver: true,
    }).start();
  }, [progress]);

  useEffect(() => {
    if (toast.leaving) {
      Animated.timing(progress, {
        toValue: 0,
        duration: 170,
        useNativeDriver: true,
      }).start();
    }
  }, [toast.leaving, progress]);

  const handleAction = () => {
    if (config.haptic) triggerHaptic(config.haptic);
    toast.onAction && toast.onAction();
    onDismiss(toast.id);
  };

  return (
    <Animated.View
      style={[
        styles.toast(colors, config),
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
                extrapolate: "clamp",
              }),
            },
          ],
        },
      ]}
      accessibilityLiveRegion="assertive"
      accessibilityRole="alert"
    >
      <Icon name={config.icon} size={20} color="#FFFFFF" />
      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          flex: 1,
          color: "#FFFFFF",
          fontSize: 14,
          fontWeight: "500",
        }}
      >
        {toast.message}
      </Text>
      {toast.actionLabel ? (
        <Pressable onPress={handleAction} hitSlop={6}>
          <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13.5 }}>
            {toast.actionLabel}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={() => onDismiss(toast.id)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Cerrar aviso"
      >
        <Icon name="xmark" size={15} color="rgba(255,255,255,0.85)" />
      </Pressable>
    </Animated.View>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast debe usarse dentro de un ToastProvider");
  }
  return context;
}

const styles = StyleSheet.create({
  toast: (colors, config) => ({
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors[config.bg] || colors.primary,
    borderRadius: 14,
    borderCurve: "continuous",
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
    boxShadow: "0 8px 16px -4px rgba(0,0,0,0.25)",
  }),
});
