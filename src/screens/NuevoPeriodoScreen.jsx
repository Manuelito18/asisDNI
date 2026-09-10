import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useState } from "react";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { createPeriod } from "../../services/api/subaseQuerrys/periodQueries";
import { useTheme } from "../theme/ThemeProvider";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { EmptyState } from "../components/ui/EmptyState";
import { useToast } from "../components/ui/Toast";
import { triggerHaptic, HAPTIC } from "../utils/haptics";

const fmt = (d) => d.toLocaleDateString("es-PE");

function DateField({ label, value, confirmed, onPress, colors, spacing }) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <Text style={styles.label(colors)}>{label}</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${confirmed ? fmt(value) : "sin seleccionar"}`}
        style={styles.dateTrigger(colors)}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            flex: 1,
            fontSize: 15.5,
            color: confirmed ? colors.textPrimary : colors.textTertiary,
          }}
        >
          {confirmed ? fmt(value) : "Selecciona la fecha"}
        </Text>
        <Icon name="calendar" size={20} color={colors.primary} />
      </Pressable>
    </View>
  );
}

export function NuevoPeriodoScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const { profile } = useAuth();
  const esAdmin = profile?.role === "admin";

  const [nombre, setNombre] = useState("");
  const [inicio, setInicio] = useState(new Date());
  const [fin, setFin] = useState(() => {
    const f = new Date();
    f.setFullYear(f.getFullYear() + 1);
    return f;
  });
  const [inicioConfirmada, setInicioConfirmada] = useState(false);
  const [finConfirmada, setFinConfirmada] = useState(false);
  const [picker, setPicker] = useState(null);
  const [loading, setLoading] = useState(false);

  const guardar = async () => {
    if (!esAdmin) {
      toast.error("Solo el administrador puede crear periodos.");
      return;
    }
    if (!nombre.trim()) {
      toast.warning("El nombre del periodo es obligatorio.");
      return;
    }
    if (!inicioConfirmada || !finConfirmada) {
      toast.warning("Selecciona las fechas de inicio y fin.");
      return;
    }
    if (fin < inicio) {
      toast.warning("La fecha de fin no puede ser anterior al inicio.");
      return;
    }

    setLoading(true);
    try {
      const id = await createPeriod({
        name: nombre.trim(),
        start_date: inicio.toISOString().split("T")[0],
        end_date: fin.toISOString().split("T")[0],
      });
      if (!id) throw new Error("No se pudo crear el periodo.");
      toast.success("Periodo creado y activado. El anterior quedó cerrado.");
      router.back();
    } catch (e) {
      toast.error(e.message || "No se pudo crear el periodo.");
    } finally {
      setLoading(false);
    }
  };

  if (profile && !esAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <EmptyState
          icon="lock.fill"
          title="Acceso restringido"
          description="Solo el administrador puede crear periodos lectivos."
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: spacing.screen,
            paddingTop: spacing.xxxl - 8,
            paddingBottom: 40,
          }}
        >
          <View style={{ alignItems: "center", marginBottom: spacing.xxxl }}>
            <View
              style={{
                backgroundColor: colors.primaryLight,
                borderRadius: 999,
                padding: 16,
              }}
            >
              <Icon name="calendar" size={38} color={colors.primaryDark} />
            </View>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontSize: 24,
                fontWeight: "800",
                color: colors.textPrimary,
                marginTop: 14,
                letterSpacing: -0.3,
              }}
            >
              Nuevo Periodo
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: colors.textSecondary,
                marginTop: 4,
                fontSize: 13.5,
                textAlign: "center",
                maxWidth: 280,
              }}
            >
              Al activar un periodo nuevo, el anterior se cierra automáticamente
            </Text>
          </View>

          <Input
            label="Nombre del Periodo"
            leftIcon="pencil"
            value={nombre}
            onChangeText={setNombre}
            placeholder="Ej. 2026-II"
          />

          <DateField
            label="Fecha de Inicio"
            value={inicio}
            confirmed={inicioConfirmada}
            onPress={() => setPicker("inicio")}
            colors={colors}
            spacing={spacing}
          />

          <DateField
            label="Fecha de Fin"
            value={fin}
            confirmed={finConfirmada}
            onPress={() => setPicker("fin")}
            colors={colors}
            spacing={spacing}
          />

          <Button
            label="CREAR Y ACTIVAR PERIODO"
            onPress={guardar}
            loading={loading}
            fullWidth
            size="lg"
          />
        </ScrollView>

        {picker && (
          <DateTimePicker
            value={picker === "fin" ? fin : inicio}
            mode="date"
            display="default"
            onValueChange={(e, d) => {
              setPicker(null);
              if (d) {
                triggerHaptic(HAPTIC.selection);
                if (picker === "fin") {
                  setFin(d);
                  setFinConfirmada(true);
                } else {
                  setInicio(d);
                  setInicioConfirmada(true);
                }
              }
            }}
            onDismiss={() => setPicker(null)}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  label: (colors) => ({
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
    marginBottom: 8,
  }),
  dateTrigger: (colors) => ({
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
  }),
});
