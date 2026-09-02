import { useCallback, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { BottomSheet } from "../components/ui/BottomSheet";
import { Icon } from "../components/ui/Icon";
import { useTheme } from "../theme/ThemeProvider";
import { useToast } from "../components/ui/Toast";
import { triggerHaptic, HAPTIC } from "../utils/haptics";
import logger from "../utils/logger";

const DEFAULTS = {
  allowsEditing: false,
  aspect: undefined,
  quality: 0.5,
  mediaTypes: ["images"],
  allowsMultiple: false,
};

async function ensurePermission(getter, requester) {
  const current = await getter();
  if (current.granted) return true;
  const req = await requester();
  if (req.granted) return true;
  return false;
}

async function safePick(launcher, options) {
  const result = await launcher(options);
  if (result.canceled) return null;
  if (!result.assets || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

export function useImagePicker(globalOptions = {}) {
  const { colors, spacing, typography } = useTheme();
  const toast = useToast();
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resolver, setResolver] = useState(null);
  const [activeOptions, setActiveOptions] = useState({});

  const close = useCallback(
    (value) => {
      if (resolver) {
        resolver(value);
        setResolver(null);
      }
      setVisible(false);
    },
    [resolver],
  );

  const runLauncher = useCallback(
    async (source) => {
      if (!resolver) return;
      const opts = { ...DEFAULTS, ...globalOptions, ...activeOptions };
      try {
        let uri = null;
        if (source === "camera") {
          const ok = await ensurePermission(
            ImagePicker.getCameraPermissionsAsync,
            ImagePicker.requestCameraPermissionsAsync,
          );
          if (!ok) {
            toast.warning("Se necesita permiso de cámara para tomar fotos.");
            close(null);
            return;
          }
          uri = await safePick(ImagePicker.launchCameraAsync, opts);
        } else {
          const ok = await ensurePermission(
            ImagePicker.getMediaLibraryPermissionsAsync,
            ImagePicker.requestMediaLibraryPermissionsAsync,
          );
          if (!ok) {
            toast.warning("Se necesita permiso para acceder a la galería.");
            close(null);
            return;
          }
          uri = await safePick(ImagePicker.launchImageLibraryAsync, opts);
        }
        if (uri) triggerHaptic(HAPTIC.light);
        close(uri);
      } catch (err) {
        logger.error("useImagePicker error:", err);
        toast.error("No se pudo obtener la imagen.");
        close(null);
      } finally {
        setLoading(false);
      }
    },
    [resolver, globalOptions, activeOptions, toast, close],
  );

  const pickImage = useCallback(
    (options = {}) =>
      new Promise((resolve) => {
        setActiveOptions(options);
        setResolver(() => resolve);
        setLoading(false);
        setVisible(true);
      }),
    [],
  );

  const onChoose = (source) => {
    triggerHaptic(HAPTIC.selection);
    setLoading(true);
    runLauncher(source);
  };

  const onCancel = () => {
    triggerHaptic(HAPTIC.light);
    close(null);
  };

  const pickerSheet = (
    <BottomSheet
      visible={visible}
      onClose={() => {
        if (!loading) onCancel();
      }}
      title="Elegir imagen"
      heightFraction={0.36}
    >
      <View style={{ gap: 10, marginTop: spacing.sm }}>
        <OptionRow
          icon="camera.fill"
          label="Tomar foto"
          description="Usa la cámara del dispositivo"
          onPress={() => onChoose("camera")}
          disabled={loading}
          colors={colors}
          typography={typography}
        />
        <OptionRow
          icon="photo"
          label="Elegir de la galería"
          description="Selecciona una imagen existente"
          onPress={() => onChoose("library")}
          disabled={loading}
          colors={colors}
          typography={typography}
        />
        <Pressable
          onPress={onCancel}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Cancelar"
          style={({ pressed }) => [
            styles.cancelButton(colors),
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              fontWeight: "600",
              fontSize: 15,
            }}
          >
            Cancelar
          </Text>
        </Pressable>
      </View>
    </BottomSheet>
  );

  return { pickImage, pickerSheet, isLoading: loading };
}

function OptionRow({
  icon,
  label,
  description,
  onPress,
  disabled,
  colors,
  typography,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.option(colors),
        pressed && !disabled && { backgroundColor: colors.surfaceVariant },
        disabled && { opacity: 0.6 },
      ]}
    >
      <View style={styles.optionIcon(colors)}>
        <Icon name={icon} size={22} color={colors.primaryDark} />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            ...typography.bodyLarge,
            color: colors.textPrimary,
            fontWeight: "700",
          }}
        >
          {label}
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 12.5,
            color: colors.textTertiary,
            marginTop: 1,
          }}
        >
          {description}
        </Text>
      </View>
      <Icon name="chevron.right" size={16} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    borderCurve: "continuous",
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
  }),
  optionIcon: (colors) => ({
    width: 42,
    height: 42,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  }),
  cancelButton: (colors) => ({
    paddingVertical: 14,
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: colors.surfaceVariant,
    alignItems: "center",
    marginTop: 2,
  }),
});
