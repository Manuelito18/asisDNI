import { useState } from "react";
import { View, Text, FlatList, StyleSheet } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "./Icon";
import { BottomSheet } from "./BottomSheet";
import { PressableItem } from "./PressableItem";
import { HAPTIC } from "../../utils/haptics";

export function PickerModal({
  label,
  data,
  selectedId,
  onSelect,
  placeholder,
  open,
  onOpenChange,
}) {
  const { colors } = useTheme();
  const isControlled = typeof open === "boolean";
  const [internalVisible, setInternalVisible] = useState(false);
  const visible = isControlled ? open : internalVisible;
  const setVisible = (next) => {
    if (isControlled) onOpenChange?.(next);
    else setInternalVisible(next);
  };

  const selectedItem = data?.find(
    (item) => String(item.id) === String(selectedId),
  );
  const displayLabel = selectedItem
    ? selectedItem.name || selectedItem.full_name
    : placeholder;

  const itemLabel = (item) => item.full_name || item.name;

  const handleSelect = (id) => {
    onSelect(id);
    setVisible(false);
  };

  return (
    <View style={{ marginBottom: 24 }}>
      <Text maxFontSizeMultiplier={1.3} style={styles.label(colors)}>
        {label}
      </Text>

      <PressableItem
        onPress={() => setVisible(true)}
        haptic={HAPTIC.selection}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${displayLabel || ""}`}
        contentStyle={styles.trigger(colors)}
      >
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          style={[
            styles.triggerText,
            {
              color: selectedItem ? colors.textPrimary : colors.textTertiary,
            },
          ]}
        >
          {displayLabel}
        </Text>
        <Icon name="chevron.down" size={18} color={colors.textTertiary} />
      </PressableItem>

      <BottomSheet
        visible={visible}
        onClose={() => setVisible(false)}
        title={placeholder || label}
        heightFraction={0.55}
      >
        {(data?.length ?? 0) === 0 ? (
          <View style={{ paddingVertical: 40, alignItems: "center" }}>
            <Icon
              name="magnifyingglass"
              size={32}
              color={colors.textTertiary}
            />
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                marginTop: 12,
                color: colors.textSecondary,
                fontSize: 14,
              }}
            >
              No hay opciones disponibles
            </Text>
          </View>
        ) : (
          <FlatList
            data={data}
            keyExtractor={(item) => String(item.id)}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 16, gap: 6 }}
            renderItem={({ item }) => {
              const active = String(item.id) === String(selectedId);
              return (
                <PressableItem
                  onPress={() => handleSelect(item.id)}
                  haptic={HAPTIC.selection}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={itemLabel(item)}
                  contentStyle={styles.option(colors, active)}
                >
                  <View
                    style={[
                      styles.optionAvatar(colors),
                      active && {
                        backgroundColor: colors.primaryLight,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Icon
                      name="person.fill"
                      size={15}
                      color={active ? colors.primaryDark : colors.textTertiary}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}
                    style={[
                      styles.optionText,
                      {
                        color: active ? colors.primaryDark : colors.textPrimary,
                        fontWeight: active ? "700" : "500",
                      },
                    ]}
                  >
                    {itemLabel(item)}
                  </Text>
                  {active && (
                    <Icon
                      name="checkmark.circle.fill"
                      size={20}
                      color={colors.primary}
                    />
                  )}
                </PressableItem>
              );
            }}
          />
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  label: (colors) => ({
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
    marginBottom: 6,
  }),
  trigger: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    minHeight: 50,
    gap: 8,
  }),
  triggerText: { flex: 1, fontSize: 15 },
  option: (colors, active) => ({
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderCurve: "continuous",
    backgroundColor: active ? colors.primaryLight : colors.surfaceVariant,
  }),
  optionAvatar: (colors) => ({
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  }),
  optionText: { flex: 1, fontSize: 15 },
});
