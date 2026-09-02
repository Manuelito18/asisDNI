export const colors = {
  light: {
    primary: "#1690BC",
    primaryDark: "#0a6d8f",
    primaryLight: "#e0f2f7",
    secondary: "#617f89",
    surface: "#FFFFFF",
    surfaceVariant: "#F8FAFC",
    background: "#F1F5F9",
    backgroundSecondary: "#FFFFFF",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    textTertiary: "#94A3B8",
    border: "#E2E8F0",
    borderStrong: "#CBD5E1",
    success: "#059669",
    successLight: "#D1FAE5",
    warning: "#D97706",
    warningLight: "#FEF3C7",
    error: "#DC2626",
    errorLight: "#FEE2E2",
    onPrimary: "#FFFFFF",
    onSurface: "#0F172A",
    onBackground: "#0F172A",
    masculine: "#3B82F6",
    masculineSoft: "#DBEAFE",
    feminine: "#EC4899",
    feminineSoft: "#FCE7F3",
  },
  dark: {
    primary: "#22D3EE",
    primaryDark: "#06B6D4",
    primaryLight: "#164E63",
    secondary: "#94A3B8",
    surface: "#1E293B",
    surfaceVariant: "#0F172A",
    background: "#020617",
    backgroundSecondary: "#0F172A",
    textPrimary: "#F8FAFC",
    textSecondary: "#CBD5E1",
    textTertiary: "#64748B",
    border: "#334155",
    borderStrong: "#475569",
    success: "#10B981",
    successLight: "#064E3B",
    warning: "#F59E0B",
    warningLight: "#78350F",
    error: "#EF4444",
    errorLight: "#7F1D1D",
    onPrimary: "#020617",
    onSurface: "#F8FAFC",
    onBackground: "#F8FAFC",
    masculine: "#60A5FA",
    masculineSoft: "#1E3A8A",
    feminine: "#F472B6",
    feminineSoft: "#831843",
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screen: 20,
  card: 16,
  section: 24,
  component: 12,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  full: 9999,
};

export const elevation = {
  level0: "none",
  level1: "0 1px 2px rgba(0,0,0,0.05)",
  level2: "0 4px 6px rgba(0,0,0,0.1)",
  level3: "0 10px 15px rgba(0,0,0,0.1)",
  level4: "0 20px 25px rgba(0,0,0,0.1)",
  darkLevel1: "0 1px 2px rgba(0,0,0,0.3)",
  darkLevel2: "0 4px 6px rgba(0,0,0,0.4)",
  darkLevel3: "0 10px 15px rgba(0,0,0,0.4)",
  darkLevel4: "0 20px 25px rgba(0,0,0,0.4)",
};

export const typography = {
  display: {
    fontSize: 36,
    fontWeight: "700",
    lineHeight: 44,
    letterSpacing: -0.5,
  },
  h1: { fontSize: 28, fontWeight: "700", lineHeight: 36, letterSpacing: -0.3 },
  h2: { fontSize: 22, fontWeight: "600", lineHeight: 30, letterSpacing: -0.2 },
  h3: { fontSize: 18, fontWeight: "600", lineHeight: 26 },
  bodyLarge: { fontSize: 16, fontWeight: "400", lineHeight: 24 },
  body: { fontSize: 14, fontWeight: "400", lineHeight: 22 },
  bodySmall: { fontSize: 12, fontWeight: "400", lineHeight: 18 },
  caption: {
    fontSize: 11,
    fontWeight: "500",
    lineHeight: 16,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  button: { fontSize: 14, fontWeight: "600", lineHeight: 20 },
  tabular: { fontVariant: "tabular-nums" },
};

export const transitions = {
  fast: 150,
  normal: 200,
  slow: 300,
  spring: "cubic-bezier(0.25, 0.1, 0.25, 1)",
};

export const iconSizes = {
  xs: 16,
  sm: 20,
  md: 24,
  lg: 28,
  xl: 32,
  xxl: 40,
};

export const iconWeights = {
  thin: "thin",
  ultraLight: "ultraLight",
  light: "light",
  regular: "regular",
  medium: "medium",
  semibold: "semibold",
  bold: "bold",
  heavy: "heavy",
  black: "black",
};

export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

export const zIndex = {
  hide: -1,
  base: 0,
  dropdown: 100,
  sticky: 200,
  fixed: 300,
  modalBackdrop: 400,
  modal: 500,
  popover: 600,
  tooltip: 700,
  toast: 800,
};

export function colorsForGender(gender, colors) {
  if (gender === "masculino") {
    return { bg: colors.masculine, ring: colors.masculineSoft };
  }
  if (gender === "femenino") {
    return { bg: colors.feminine, ring: colors.feminineSoft };
  }
  return { bg: colors.primary, ring: colors.primaryLight };
}
