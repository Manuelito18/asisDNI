import { Text, View } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "../../theme/ThemeProvider";
import { colorsForGender } from "../../theme/tokens";
import { PressableItem } from "./PressableItem";

const STATUS_COLORS = {
  online: "#22C55E",
  offline: "#94A3B8",
};

function initialsFrom(name) {
  return (name || "?")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function Avatar({
  uri,
  name,
  size = 48,
  status = null,
  statusColor = null,
  statusLabel = null,
  gender,
  onPress,
  disabled = false,
  style,
}) {
  const { colors } = useTheme();
  const initials = initialsFrom(name);
  const fontSize = Math.max(11, Math.round(size * 0.36));
  const statusSize = Math.max(10, Math.round(size * 0.26));

  const { bg: fallbackBg, ring: ringColor } = colorsForGender(gender, colors);

  const inner = uri ? (
    <Image
      source={{ uri }}
      cachePolicy="disk"
      transition={200}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.surfaceVariant,
      }}
    />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: fallbackBg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        maxFontSizeMultiplier={1.2}
        style={{ color: colors.onPrimary, fontSize, fontWeight: "700" }}
      >
        {initials}
      </Text>
    </View>
  );

  const avatar = (
    <View style={{ position: "relative", ...style }}>
      <View
        style={{
          padding: 2,
          borderWidth: 2,
          borderColor: ringColor,
          borderRadius: (size + 4) / 2,
        }}
      >
        {inner}
      </View>
      {status && STATUS_COLORS[status] ? (
        <View
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: statusSize,
            height: statusSize,
            borderRadius: statusSize / 2,
            backgroundColor: statusColor || STATUS_COLORS[status],
            borderWidth: 2.5,
            borderColor: colors.surface,
          }}
          accessibilityLabel={
            statusLabel || (status === "online" ? "En línea" : "Desconectado")
          }
        />
      ) : statusColor ? (
        <View
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: statusSize,
            height: statusSize,
            borderRadius: statusSize / 2,
            backgroundColor: statusColor,
            borderWidth: 2.5,
            borderColor: colors.surface,
          }}
          accessibilityLabel={statusLabel}
        />
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <PressableItem onPress={onPress} disabled={disabled} scaleTo={0.94}>
        {avatar}
      </PressableItem>
    );
  }

  return avatar;
}
