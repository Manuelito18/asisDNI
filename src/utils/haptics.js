import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

export const HAPTIC = {
  selection: "selection",
  light: "light",
  medium: "medium",
  heavy: "heavy",
  success: "success",
  warning: "warning",
  error: "error",
};

export function triggerHaptic(pattern = HAPTIC.selection) {
  if (Platform.OS === "web") return;
  try {
    switch (pattern) {
      case HAPTIC.light:
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case HAPTIC.medium:
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case HAPTIC.heavy:
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case HAPTIC.success:
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case HAPTIC.warning:
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case HAPTIC.error:
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      case HAPTIC.selection:
      default:
        Haptics.selectionAsync();
    }
  } catch {
    // Los hápticos no son críticos; fallan silenciosamente
  }
}
