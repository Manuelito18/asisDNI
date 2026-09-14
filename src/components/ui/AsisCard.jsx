import { memo } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, { ZoomIn, LinearTransition } from "../../lib/motion";
import { usePhotoUrl } from "../../hooks/usePhotoUrl";
import { useTheme } from "../../theme/ThemeProvider";
import { Avatar } from "./Avatar";
import { PressableItem } from "./PressableItem";
import { Icon } from "./Icon";
import { HAPTIC } from "../../utils/haptics";

const STATUS_CONFIG = [
  {
    key: "presente",
    label: "Presente",
    icon: "checkmark",
    bgKey: "success",
    softKey: "successLight",
  },
  {
    key: "tardanza",
    label: "Tardanza",
    icon: "clock",
    bgKey: "warning",
    softKey: "warningLight",
  },
  {
    key: "ausente",
    label: "Ausente",
    icon: "xmark",
    bgKey: null,
    softKey: null,
  },
  {
    key: "justificado",
    label: "Justificado",
    icon: "info.circle.fill",
    bgKey: null,
    softKey: null,
  },
];

const NEUTRAL = {
  selectedBg: "#475569",
  selectedText: "#FFFFFF",
  softBg: "#F1F5F9",
  softText: "#475569",
};
const INFO = {
  selectedBg: "#2563EB",
  selectedText: "#FFFFFF",
  softBg: "#DBEAFE",
  softText: "#1D4ED8",
};

export const AsisCard = memo(function AsisCard({
  alumno,
  seleccion,
  onCambiarAsistencia,
  disabled,
}) {
  const { colors, spacing, elevation, isDark } = useTheme();
  const photoUrl = usePhotoUrl(alumno.photo_url);

  // Paletas 100% basadas en tokens: en modo oscuro los sólidos claros
  // (ausente) y el cian de marca (justificado) resaltan sobre la tarjeta.
  const paletteFor = (cfg) => {
    if (cfg.key === "ausente")
      return {
        selectedBg: colors.textSecondary,
        selectedText: colors.onPrimary,
        softBg: colors.surfaceVariant,
        softText: colors.textSecondary,
      };
    if (cfg.key === "justificado")
      return {
        selectedBg: colors.primary,
        selectedText: colors.onPrimary,
        softBg: colors.primaryLight,
        softText: colors.primaryDark,
      };
    return {
      selectedBg: colors[cfg.bgKey],
      selectedText: colors.onPrimary,
      softBg: colors[cfg.softKey],
      softText: colors[cfg.bgKey],
    };
  };

  const seleccionCfg = STATUS_CONFIG.find((c) => c.key === seleccion);
  const seleccionPaleta = seleccionCfg ? paletteFor(seleccionCfg) : null;

  return (
    <Animated.View
      layout={LinearTransition.springify().damping(20)}
      style={[
        styles.card(colors),
        disabled && { opacity: 0.6 },
        { marginBottom: spacing.md },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar
          uri={photoUrl}
          name={alumno.full_name}
          size={46}
          gender={alumno.gender}
        />
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{
            flex: 1,
            fontSize: 16,
            fontWeight: "600",
            color: colors.textPrimary,
          }}
        >
          {alumno.full_name}
        </Text>
        {seleccionCfg && seleccionPaleta && (
          <Animated.View
            key={seleccionCfg.key}
            entering={ZoomIn.springify().damping(15)}
            accessible={false}
          >
            <View
              style={[
                styles.pill,
                {
                  backgroundColor: seleccionPaleta.softBg,
                  borderColor: seleccionPaleta.softText,
                },
              ]}
            >
              <Icon
                name={seleccionCfg.icon}
                size={11}
                color={seleccionPaleta.softText}
              />
              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: seleccionPaleta.softText,
                }}
              >
                {seleccionCfg.label}
              </Text>
            </View>
          </Animated.View>
        )}
      </View>

      <View style={styles.grid}>
        {STATUS_CONFIG.map((cfg) => {
          const isSelected = seleccion === cfg.key;
          const p = paletteFor(cfg);
          return (
            <PressableItem
              key={cfg.key}
              onPress={() => onCambiarAsistencia(alumno.id, cfg.key)}
              disabled={disabled}
              haptic={HAPTIC.selection}
              scaleTo={0.93}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${cfg.label}: ${alumno.full_name}`}
              style={{ width: "48.5%" }}
              contentStyle={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                paddingVertical: 11,
                borderRadius: 13,
                borderCurve: "continuous",
                borderWidth: isSelected ? 2 : 1.5,
                borderStyle: isSelected ? "solid" : "dashed",
                backgroundColor: isSelected ? p.selectedBg : p.softBg,
                borderColor: isSelected ? p.selectedBg : p.softText,
                boxShadow:
                  isSelected && !isDark ? elevation.level1 : elevation.level0,
              }}
            >
              <Icon
                name={cfg.icon}
                size={16}
                color={isSelected ? p.selectedText : p.softText}
              />
              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  fontSize: 13.5,
                  fontWeight: isSelected ? "700" : "600",
                  color: isSelected ? p.selectedText : p.softText,
                }}
              >
                {cfg.label}
              </Text>
            </PressableItem>
          );
        })}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  }),
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 14,
    rowGap: 8,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
});
