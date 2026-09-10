import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import logger from "../utils/logger";
import {
  colors,
  spacing,
  radius,
  elevation,
  typography,
  transitions,
  iconSizes,
  iconWeights,
  breakpoints,
  zIndex,
} from "./tokens";

const THEME_STORAGE_KEY = "asisdni_theme_preference";

const lightTokens = {
  colors: colors.light,
  spacing,
  radius,
  elevation: {
    level0: elevation.level0,
    level1: elevation.level1,
    level2: elevation.level2,
    level3: elevation.level3,
    level4: elevation.level4,
  },
  typography,
  transitions,
  iconSizes,
  iconWeights,
  breakpoints,
  zIndex,
};

const darkTokens = {
  colors: colors.dark,
  spacing,
  radius,
  elevation: {
    level0: elevation.level0,
    level1: elevation.darkLevel1,
    level2: elevation.darkLevel2,
    level3: elevation.darkLevel3,
    level4: elevation.darkLevel4,
  },
  typography,
  transitions,
  iconSizes,
  iconWeights,
  breakpoints,
  zIndex,
};

const ThemeColorsContext = createContext(null);
const ThemeActionsContext = createContext(null);

export function ThemeProvider({ children }) {
  const systemColorScheme = useColorScheme();
  const [theme, setThemeState] = useState(() => "system");
  const [mounted, setMounted] = useState(false);
  // Tema resuelto derivado en render (antes se copiaba a un estado en un
  // efecto, causando una cascada de renders).
  const resolvedTheme = !mounted
    ? "light"
    : theme === "system"
      ? systemColorScheme || "light"
      : theme;

  useEffect(() => {
    let isMounted = true;
    const loadTheme = async () => {
      try {
        const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (isMounted && stored) {
          setThemeState(stored);
        }
      } catch (e) {
        logger.warn("Failed to load theme preference:", e);
      } finally {
        if (isMounted) {
          setMounted(true);
        }
      }
    };
    loadTheme();
    return () => {
      isMounted = false;
    };
  }, []);

  // Sincronización con el DOM (web): única razón de ser del efecto.
  useEffect(() => {
    if (!mounted) return;
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle(
        "dark",
        resolvedTheme === "dark",
      );
    }
  }, [mounted, resolvedTheme]);

  const setTheme = useCallback(async (newTheme) => {
    if (!["light", "dark", "system"].includes(newTheme)) return;
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
      setThemeState(newTheme);
    } catch (e) {
      logger.warn("Failed to save theme preference:", e);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === "light" ? "dark" : "light";
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  const tokens = useMemo(
    () => (resolvedTheme === "dark" ? darkTokens : lightTokens),
    [resolvedTheme],
  );

  const colorsValue = useMemo(
    () => ({
      ...tokens,
      isDark: resolvedTheme === "dark",
      resolvedTheme,
      mounted,
    }),
    [tokens, resolvedTheme, mounted],
  );

  const actionsValue = useMemo(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
    }),
    [theme, resolvedTheme, setTheme, toggleTheme],
  );
  //el CSS es de gays
  return (
    <ThemeActionsContext.Provider value={actionsValue}>
      <ThemeColorsContext.Provider value={colorsValue}>
        {children}
      </ThemeColorsContext.Provider>
    </ThemeActionsContext.Provider>
  );
}

export function useThemeColors() {
  const context = useContext(ThemeColorsContext);
  if (!context) {
    throw new Error("useThemeColors must be used within a ThemeProvider");
  }
  return context;
}

export function useThemeActions() {
  const context = useContext(ThemeActionsContext);
  if (!context) {
    throw new Error("useThemeActions must be used within a ThemeProvider");
  }
  return context;
}

export function useTheme() {
  const colorsCtx = useContext(ThemeColorsContext);
  const actionsCtx = useContext(ThemeActionsContext);
  if (!colorsCtx || !actionsCtx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return { ...colorsCtx, ...actionsCtx };
}

export function useColorSchemeSafe() {
  const { isDark, theme, resolvedTheme } = useTheme();
  return { isDark, theme, resolvedTheme };
}
