import React from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { SymbolView } from "expo-symbols";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "../../theme/ThemeProvider";

const DEFAULT_SIZE = 24;
const DEFAULT_WEIGHT = "regular";

const ANDROID_MAP = {
  checkmark: { lib: Ionicons, name: "checkmark" },
  "checkmark.circle": { lib: Ionicons, name: "checkmark-circle-outline" },
  "checkmark.circle.fill": { lib: Ionicons, name: "checkmark-circle" },
  xmark: { lib: Ionicons, name: "close" },
  "xmark.circle.fill": { lib: Ionicons, name: "close-circle" },
  plus: { lib: Ionicons, name: "add" },
  "plus.circle.fill": { lib: MaterialCommunityIcons, name: "plus-circle" },
  minus: { lib: Ionicons, name: "remove" },
  "chevron.left": { lib: Ionicons, name: "chevron-back" },
  "chevron.right": { lib: Ionicons, name: "chevron-forward" },
  "chevron.down": { lib: Ionicons, name: "chevron-down" },
  "chevron.up": { lib: Ionicons, name: "chevron-up" },
  "arrow.left": { lib: Ionicons, name: "arrow-back" },
  "arrow.right": { lib: Ionicons, name: "arrow-forward" },
  "arrow.clockwise": { lib: Ionicons, name: "refresh" },
  magnifyingglass: { lib: Ionicons, name: "search" },
  "person.fill": { lib: Ionicons, name: "person" },
  "person.2.fill": { lib: Ionicons, name: "people" },
  "person.badge.plus": { lib: Ionicons, name: "person-add-outline" },
  "person.crop.circle.fill": { lib: Ionicons, name: "person-circle" },
  calendar: { lib: Ionicons, name: "calendar-outline" },
  clock: { lib: Ionicons, name: "time-outline" },
  "banknotes.fill": { lib: Ionicons, name: "cash-outline" },
  "wallet.pass.fill": { lib: Ionicons, name: "wallet-outline" },
  "chart.bar.fill": { lib: Ionicons, name: "bar-chart" },
  "square.and.arrow.up": { lib: Ionicons, name: "share-social-outline" },
  "square.and.arrow.down": { lib: Ionicons, name: "download-outline" },
  trash: { lib: Ionicons, name: "trash-outline" },
  pencil: { lib: Ionicons, name: "create-outline" },
  envelope: { lib: Ionicons, name: "mail-outline" },
  "phone.fill": { lib: Ionicons, name: "call-outline" },
  bell: { lib: Ionicons, name: "notifications-outline" },
  "bell.fill": { lib: Ionicons, name: "notifications" },
  "gearshape.fill": { lib: Ionicons, name: "settings" },
  "info.circle": { lib: Ionicons, name: "information-circle-outline" },
  "info.circle.fill": { lib: Ionicons, name: "information-circle" },
  "exclamationmark.triangle.fill": { lib: Ionicons, name: "warning" },
  "exclamationmark.circle.fill": { lib: Ionicons, name: "alert-circle" },
  "lock.fill": { lib: Ionicons, name: "lock-closed" },
  "lock.open.fill": { lib: Ionicons, name: "lock-open" },
  eye: { lib: Ionicons, name: "eye-outline" },
  "eye.slash": { lib: Ionicons, name: "eye-off-outline" },
  "moon.fill": { lib: Ionicons, name: "moon" },
  "sun.max.fill": { lib: Ionicons, name: "sunny" },
  "house.fill": { lib: Ionicons, name: "home" },
  "book.fill": { lib: MaterialCommunityIcons, name: "book-open-variant" },
  "graduationcap.fill": { lib: MaterialCommunityIcons, name: "school" },
  "camera.fill": { lib: Ionicons, name: "camera" },
  photo: { lib: Ionicons, name: "image-outline" },
  "doc.text": { lib: Ionicons, name: "document-text-outline" },
  ellipsis: { lib: Ionicons, name: "ellipsis-horizontal" },
  "star.fill": { lib: Ionicons, name: "star" },
  "heart.fill": { lib: Ionicons, name: "heart" },
  "wifi.slash": { lib: Ionicons, name: "cloud-offline-outline" },
  "list.bullet": { lib: Ionicons, name: "list" },
  "tablecells.fill": { lib: Ionicons, name: "grid" },
  "creditcard.fill": { lib: Ionicons, name: "card" },
  "arrow.trending.up": { lib: Ionicons, name: "trending-up" },
  "arrow.trending.down": { lib: Ionicons, name: "trending-down" },
  "shield.fill": { lib: Ionicons, name: "shield-checkmark" },
  power: { lib: Ionicons, name: "log-out-outline" },
  "church.fill": { lib: MaterialCommunityIcons, name: "church" },
};

function AndroidSymbol({ sfName, size, color }) {
  const mapping = ANDROID_MAP[sfName] || {
    lib: Ionicons,
    name: "help-circle-outline",
  };
  const VectorIcon = mapping.lib;
  return <VectorIcon name={mapping.name} size={size} color={color} />;
}

export function Icon({
  name,
  size = DEFAULT_SIZE,
  weight = DEFAULT_WEIGHT,
  color,
  style,
  fill = false,
  animationSpec,
}) {
  const { colors } = useTheme();

  const resolvedColor = color || colors.textPrimary;
  const resolvedName = fill && !name.endsWith(".fill") ? `${name}.fill` : name;

  if (Platform.OS === "ios") {
    return (
      <SymbolView
        name={resolvedName}
        size={size}
        weight={weight}
        tintColor={resolvedColor}
        animationSpec={animationSpec}
        style={[{ width: size, height: size }, style]}
      />
    );
  }

  return (
    <View style={[{ width: size, height: size }, style]}>
      <AndroidSymbol
        sfName={resolvedName}
        size={size - 2}
        color={resolvedColor}
      />
    </View>
  );
}

export function IconButton({
  name,
  size = 24,
  weight = "regular",
  color,
  backgroundColor,
  onPress,
  disabled = false,
  loading = false,
  haptic = "selection",
  style,
  accessibilityLabel,
  testID,
}) {
  const { colors } = useTheme();

  // N8: sin label explícito, derivamos uno legible del nombre del símbolo
  // ("arrow.clockwise" → "Arrow clockwise") para lectores de pantalla.
  const etiqueta =
    accessibilityLabel ||
    String(name || "")
      .split(".")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
      .join(" ");

  const handlePress = () => {
    if (disabled || loading) return;
    if (onPress) onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityLabel={etiqueta}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [
        {
          backgroundColor: backgroundColor || colors.surfaceVariant,
          borderRadius: 12,
          padding: 10,
          opacity: disabled || loading ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <Icon
          name="arrow.clockwise"
          size={size}
          weight={weight}
          color={color || colors.textSecondary}
          animationSpec={{
            effect: {
              type: "variableColor",
              cumulative: true,
              reversing: true,
            },
          }}
        />
      ) : (
        <Icon
          name={name}
          size={size}
          weight={weight}
          color={color || colors.textPrimary}
        />
      )}
    </Pressable>
  );
}

export function IconWithBadge({
  name,
  size = 24,
  weight = "regular",
  color,
  badgeCount,
  badgeColor,
  badgeSize = 16,
  style,
}) {
  const { colors } = useTheme();

  if (!badgeCount || badgeCount <= 0) {
    return (
      <Icon
        name={name}
        size={size}
        weight={weight}
        color={color}
        style={style}
      />
    );
  }

  const displayCount = badgeCount > 99 ? "99+" : badgeCount.toString();

  return (
    <React.Fragment>
      <Icon
        name={name}
        size={size}
        weight={weight}
        color={color}
        style={style}
      />
      <View
        style={{
          position: "absolute",
          top: -4,
          right: -4,
          minWidth: badgeSize,
          height: badgeSize,
          borderRadius: badgeSize / 2,
          backgroundColor: badgeColor || colors.error,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 4,
          borderWidth: 2,
          borderColor: colors.surface,
        }}
        pointerEvents="none"
      >
        <Text
          style={{
            color: colors.onPrimary,
            fontSize: 10,
            fontWeight: "bold",
            lineHeight: 12,
          }}
        >
          {displayCount}
        </Text>
      </View>
    </React.Fragment>
  );
}
