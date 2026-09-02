import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { createAdminUser } from "../../services/api/subaseQuerrys/usersQueries";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { PressableItem } from "../components/ui/PressableItem";
import { useToast } from "../components/ui/Toast";
import { triggerHaptic, HAPTIC } from "../utils/haptics";
import { useTheme } from "../theme/ThemeProvider";

const ROLES = [
  { value: "maestro", label: "Maestro" },
  { value: "asistente", label: "Asistente" },
  { value: "tesorero", label: "Tesorero" },
  { value: "pastor", label: "Pastor" },
];

export function NuevoUsuarioScreen() {
  const router = useRouter();
  const toast = useToast();
  const { profile } = useAuth();
  const { colors, spacing } = useTheme();
  const esAdmin = profile?.role === "admin";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("maestro");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!esAdmin) {
      toast.error("Solo el administrador puede crear usuarios.");
      return;
    }
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      toast.warning(
        "Completa nombre, correo y una contraseña de al menos 6 caracteres.",
      );
      return;
    }

    try {
      setLoading(true);

      const data = await createAdminUser({
        email: email.trim().toLowerCase(),
        password,
        full_name: fullName.trim(),
        role,
      });

      toast.success(
        data
          ? "Usuario creado. Ya puede iniciar sesión."
          : "No se pudo crear el usuario. Revisa si el correo ya está registrado.",
      );
      router.back();
    } catch (error) {
      toast.error(error.message || "No se pudo crear el usuario.");
    } finally {
      setLoading(false);
    }
  };

  if (profile && !esAdmin) {
    return (
      <View style={styles.restricted(colors)}>
        <Text
          style={{
            color: colors.textSecondary,
            textAlign: "center",
            fontSize: 14,
          }}
        >
          Solo el administrador puede crear usuarios.
        </Text>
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
            padding: spacing.screen,
            paddingTop: spacing.xxxl - 8,
            paddingBottom: 40,
          }}
        >
          <View style={{ alignItems: "center", marginBottom: spacing.xl }}>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: colors.textPrimary,
                fontSize: 28,
                fontWeight: "800",
                letterSpacing: -0.5,
              }}
            >
              Nuevo Usuario
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: colors.textSecondary,
                fontSize: 15,
                marginTop: 4,
                fontWeight: "500",
              }}
            >
              Crea la cuenta de un miembro del equipo
            </Text>
          </View>

          <View style={[styles.card(colors), { marginBottom: spacing.xl }]}>
            <Input
              label="Nombre completo"
              leftIcon="person.fill"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Ej. María Pérez"
            />

            <Input
              label="Correo"
              leftIcon="envelope"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="correo@iglesia.com"
            />

            <Input
              label="Contraseña"
              leftIcon="lock.fill"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Mínimo 6 caracteres"
              helperText="Mínimo 6 caracteres"
            />

            <Text style={styles.roleLabel}>Rol</Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 20,
              }}
            >
              {ROLES.map((r) => {
                const isSelected = role === r.value;
                return (
                  <PressableItem
                    key={r.value}
                    onPress={() => {
                      triggerHaptic(HAPTIC.selection);
                      setRole(r.value);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    contentStyle={styles.roleChip(colors, isSelected)}
                  >
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        fontSize: 13.5,
                        fontWeight: "600",
                        color: isSelected
                          ? colors.onPrimary
                          : colors.textTertiary,
                      }}
                    >
                      {r.label}
                    </Text>
                  </PressableItem>
                );
              })}
            </View>

            <Button
              label="CREAR USUARIO"
              onPress={handleRegister}
              loading={loading}
              fullWidth
              size="lg"
            />

            <Button
              label="Cancelar"
              onPress={() => router.back()}
              variant="ghost"
              fullWidth
            />
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  restricted: (colors) => ({
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    padding: 20,
  }),
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    boxShadow: "0 16px 40px rgba(0,0,0,0.25)",
  }),
  roleLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
    marginBottom: 8,
  },
  roleChip: (colors, isSelected) => ({
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: isSelected ? colors.primary : colors.border,
    backgroundColor: isSelected ? colors.primary : colors.surfaceVariant,
  }),
});
