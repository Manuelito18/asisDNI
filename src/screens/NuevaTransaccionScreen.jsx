import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useState, useEffect } from "react";
import logger from "../utils/logger";
import { useRouter } from "expo-router";
import {
  getCategories,
  insertTransaction,
} from "../../services/api/subaseQuerrys/financeQueries";
import { uploadToBucket } from "../../services/supabase/storage";
import { useTheme } from "../theme/ThemeProvider";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { PressableItem } from "../components/ui/PressableItem";
import { useToast } from "../components/ui/Toast";
import { HAPTIC } from "../utils/haptics";
import { useImagePicker } from "../hooks/useImagePicker";

const METODOS = [
  "efectivo",
  "yape",
  "plin",
  "transferencia",
  "deposito",
  "otro",
];

const TIPOS = [
  { label: "Ingreso", value: "ingreso" },
  { label: "Egreso", value: "egreso" },
];

export function NuevaTransaccionScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const { pickImage: openImagePicker, pickerSheet } = useImagePicker();

  const [type, setType] = useState("ingreso");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [method, setMethod] = useState("efectivo");
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch((e) => logger.error("Error cargando categorías:", e));
  }, []);

  const categoriasTipo = categories.filter((c) => c.type === type);
  // Si la categoría seleccionada no pertenece al tipo actual (o aún no hay
  // selección), se toma la primera disponible: derivación en render que
  // reemplaza al antiguo efecto de sincronización.
  const categoriaActiva = categoriasTipo.some((c) => c.id === categoryId)
    ? categoryId
    : categoriasTipo[0]?.id || null;

  const montoNum = parseFloat(amount);

  const elegirComprobante = async () => {
    const uri = await openImagePicker({ allowsEditing: false });
    if (uri) setReceipt(uri);
  };

  const guardar = async () => {
    if (!montoNum || montoNum <= 0) {
      toast.warning("Ingresa un monto válido.");
      return;
    }
    if (!categoriaActiva) {
      toast.warning("Selecciona una categoría.");
      return;
    }
    try {
      setSaving(true);
      let receipt_url = null;
      if (receipt) {
        receipt_url = await uploadToBucket("receipts", "comprobantes", receipt);
      }
      await insertTransaction({
        type,
        amount: montoNum,
        category_id: categoriaActiva,
        description,
        method,
        receipt_url,
      });
      toast.success("Movimiento registrado correctamente.");
      router.back();
    } catch (error) {
      logger.error("Error guardando transacción:", error);
      toast.error("No se pudo registrar el movimiento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            padding: spacing.screen,
            paddingBottom: 40,
          }}
        >
          <Text style={styles.label(colors)}>Tipo de movimiento</Text>
          <SegmentedControl options={TIPOS} value={type} onChange={setType} />

          <View style={{ height: spacing.xl }} />

          <Input
            label="Monto (S/)"
            leftIcon="banknotes.fill"
            keyboardType="decimal-pad"
            placeholder="0.00"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={styles.label(colors)}>Categoría</Text>
          {categoriasTipo.length === 0 ? (
            <Text style={{ color: colors.textTertiary, fontSize: 13.5 }}>
              No hay categorías disponibles.
            </Text>
          ) : (
            <View style={styles.chipWrap}>
              {categoriasTipo.map((c) => {
                const active = categoriaActiva === c.id;
                return (
                  <PressableItem
                    key={c.id}
                    onPress={() => setCategoryId(c.id)}
                    haptic={HAPTIC.selection}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    contentStyle={styles.chip(colors, active)}
                  >
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        fontSize: 13.5,
                        fontWeight: active ? "700" : "500",
                        color: active ? "#FFFFFF" : colors.textSecondary,
                      }}
                    >
                      {c.name}
                    </Text>
                  </PressableItem>
                );
              })}
            </View>
          )}

          <View style={{ height: spacing.xl }} />

          <Text style={styles.label(colors)}>Método de pago</Text>
          <View style={styles.chipWrap}>
            {METODOS.map((m) => {
              const active = method === m;
              return (
                <PressableItem
                  key={m}
                  onPress={() => setMethod(m)}
                  haptic={HAPTIC.selection}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  contentStyle={styles.chip(colors, active)}
                >
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={{
                      fontSize: 13.5,
                      fontWeight: active ? "700" : "500",
                      color: active ? "#FFFFFF" : colors.textSecondary,
                      textTransform: "capitalize",
                    }}
                  >
                    {m}
                  </Text>
                </PressableItem>
              );
            })}
          </View>

          <View style={{ height: spacing.xl }} />

          <Input
            label="Descripción (opcional)"
            value={description}
            onChangeText={setDescription}
            placeholder="Ej: Compra de materiales"
            multiline
          />

          <Text style={styles.label(colors)}>Comprobante (opcional)</Text>
          <Pressable
            onPress={elegirComprobante}
            accessibilityRole="button"
            accessibilityLabel="Adjuntar comprobante"
            style={[
              styles.dropzone(colors),
              receipt && styles.dropzoneOk(colors),
            ]}
          >
            <Icon
              name={receipt ? "checkmark.circle.fill" : "camera.fill"}
              size={22}
              color={receipt ? colors.success : colors.textTertiary}
            />
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                marginLeft: 10,
                flex: 1,
                fontWeight: "600",
                fontSize: 13.5,
                color: receipt ? colors.success : colors.textSecondary,
              }}
            >
              {receipt
                ? "Comprobante seleccionado"
                : "Toca para adjuntar una foto del comprobante"}
            </Text>
          </Pressable>

          <View style={{ marginTop: spacing.xl }}>
            <Button
              label="GUARDAR MOVIMIENTO"
              onPress={guardar}
              loading={saving}
              fullWidth
              size="lg"
            />
          </View>
        </ScrollView>
      </View>
      {pickerSheet}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  label: (colors) => ({
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
    marginBottom: 8,
    marginTop: 8,
  }),
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: (colors, active) => ({
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: active ? colors.primary : colors.border,
    backgroundColor: active ? colors.primary : colors.surface,
  }),
  dropzone: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 2,
    borderCurve: "continuous",
    borderRadius: 18,
    borderStyle: "dashed",
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 18,
  }),
  dropzoneOk: (colors) => ({
    borderStyle: "solid",
    borderColor: colors.success,
    backgroundColor: colors.successLight,
  }),
});
