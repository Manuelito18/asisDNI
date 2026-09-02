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

  const paletteFor = (cfg) => {
    if (cfg.key === "ausente") return NEUTRAL;
    if (cfg.key === "justificado") return INFO;
    return {
      selectedBg: colors[cfg.bgKey],
      selectedText: "#FFFFFF",
      softBg: colors[cfg.softKey],
      softText: colors[cfg.bgKey],
    };
  };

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
                borderWidth: 1.5,
                backgroundColor: isSelected ? p.selectedBg : p.softBg,
                borderColor: isSelected ? p.selectedBg : "transparent",
                boxShadow:
                  isSelected && !isDark ? elevation.level1 : elevation.level0,
              }}
            >
              {isSelected ? (
                <Animated.View entering={ZoomIn.springify().damping(15)}>
                  <Icon
                    name={isSelected ? "checkmark.circle.fill" : cfg.icon}
                    size={16}
                    color={p.selectedText}
                  />
                </Animated.View>
              ) : (
                <Icon name={cfg.icon} size={16} color={p.softText} />
              )}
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
});
