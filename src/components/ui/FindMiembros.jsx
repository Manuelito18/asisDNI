import { TextInput, View, Pressable } from "react-native";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "./Icon";

export function FindMiembros({ onSearch }) {
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearch?.(text.trim()), 350);
    return () => clearTimeout(timer.current);
  }, [text, onSearch]);

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: focused ? colors.primary : colors.border,
        backgroundColor: colors.surface,
        paddingHorizontal: 14,
        height: 48,
        gap: 10,
      }}
    >
      <Icon
        name="magnifyingglass"
        size={20}
        color={focused ? colors.primary : colors.textTertiary}
      />
      <TextInput
        className="flex-1"
        style={{ fontSize: 15, color: colors.textPrimary }}
        onChangeText={setText}
        value={text}
        placeholder="Buscar miembros..."
        placeholderTextColor={colors.textTertiary}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
      />
      {text.length > 0 && (
        <Pressable
          onPress={() => setText("")}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Limpiar búsqueda"
        >
          <Icon
            name="xmark.circle.fill"
            size={18}
            color={colors.textTertiary}
          />
        </Pressable>
      )}
    </View>
  );
}
