import { View, Text } from "react-native";
import Animated, { FadeInUp, FadeOut } from "../../lib/motion";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "./Icon";
import { Button } from "./Button";

export function EmptyState({
  icon = "tray",
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  style,
}) {
  const { colors, spacing, typography } = useTheme();

  return (
    <Animated.View
      entering={FadeInUp.springify().damping(15)}
      exiting={FadeOut.duration(150)}
      style={[
        {
          alignItems: "center",
          justifyContent: "center",
          paddingVertical: spacing.xxxl + spacing.xl,
          paddingHorizontal: spacing.xxl,
          gap: spacing.md,
        },
        style,
      ]}
    >
      <View
        style={{
          width: 96,
          height: 96,
          borderRadius: 48,
          backgroundColor: colors.surfaceVariant,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: spacing.sm,
        }}
      >
        <Icon name={icon} size={40} color={colors.textTertiary} />
      </View>

      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          ...typography.h3,
          color: colors.textPrimary,
          textAlign: "center",
        }}
      >
        {title}
      </Text>

      {description ? (
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            ...typography.body,
            color: colors.textSecondary,
            textAlign: "center",
            maxWidth: 280,
          }}
        >
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing.md }}>
          <Button label={actionLabel} onPress={onAction} size="md" />
        </View>
      ) : null}

      {secondaryLabel && onSecondaryAction ? (
        <Button
          label={secondaryLabel}
          onPress={onSecondaryAction}
          variant="ghost"
          size="sm"
        />
      ) : null}
    </Animated.View>
  );
}
