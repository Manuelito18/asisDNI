// src/screens/NuevoApoderadoScreen.jsx — REQ 2.4
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useState, useEffect } from "react";
import Animated, { FadeInDown } from "../lib/motion";
import { useLocalSearchParams, useRouter } from "expo-router";
import { PickerModal } from "../components/ui/PickerModal";
import {
  getApoderadosDeAlumno,
  getMemberFull,
  createGuardian,
  createStudentGuardian,
  buscarApoderadoDuplicado,
} from "../../services/api/subaseQuerrys/membersQueries";
import { mensajeAmigable } from "../utils/errores";
import { useTheme } from "../theme/ThemeProvider";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { Avatar } from "../components/ui/Avatar";
import { useToast } from "../components/ui/Toast";
import { useImagePicker } from "../hooks/useImagePicker";

const PARENTESCOS = [
  "Padre",
  "Madre",
  "Tío",
  "Abuelo",
  "Tutor legal",
  "Apoderado",
];
const PARENTESCOS_DATA = PARENTESCOS.map((p) => ({ id: p, full_name: p }));

export function NuevoApoderaScreen() {
  const { studentId, studentName } = useLocalSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const { pickImage: openImagePicker, pickerSheet } = useImagePicker();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [direccion, setDireccion] = useState("");
  const [relationship, setRelationship] = useState("Apoderado");
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  // Nombre del alumno destino del vínculo (param o carga de respaldo).
  const [nombreAlumno, setNombreAlumno] = useState(studentName || null);

  useEffect(() => {
    if (!studentId || studentName) return undefined;
    let activo = true;
    getMemberFull(studentId)
      .then((m) => {
        if (activo && m?.full_name) setNombreAlumno(m.full_name);
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [studentId, studentName]);

  const pickImage = async () => {
    const uri = await openImagePicker({ allowsEditing: true, aspect: [1, 1] });
    if (!uri) return;
    setImageUri(uri);
  };

  const crear = async () => {
    try {
      setLoading(true);
      const nuevoGuardian = await createGuardian({
        full_name: name.trim(),
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        address: direccion.trim(),
      });

      // REQ 2.4: si venimos desde la ficha del alumno, vinculamos al apoderado
      // con su parentesco. El primero en vincularse queda como principal.
      if (studentId && nuevoGuardian) {
        const existentes = await getApoderadosDeAlumno(studentId);
        await createStudentGuardian({
          student_id: studentId,
          guardian_id: nuevoGuardian.id,
          relationship,
          is_primary: existentes.length === 0,
        });
      }

      toast.success(
        studentId
          ? "Apoderado registrado y vinculado al alumno."
          : "Apoderado registrado. Podrás vincularlo desde el perfil del alumno.",
      );
      setName("");
      setPhone("");
      setEmail("");
      setDireccion("");
      setImageUri(null);
      // Con alumno destino confirmado, cerramos el flujo: el vínculo queda
      // visible al volver al perfil del alumno (o al listado de miembros).
      if (studentId) router.back();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo registrar."));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!name.trim()) {
      toast.warning("El nombre del apoderado es obligatorio.");
      return;
    }

    // N4: pre-validación de posibles duplicados. Al no haber constraint
    // único en guardians, se confirma antes de registrar.
    try {
      const dups = await buscarApoderadoDuplicado({
        full_name: name,
        phone,
        email,
      });
      if (dups.length > 0) {
        const detalle = dups
          .map((d) =>
            [d.full_name, d.phone, d.email].filter(Boolean).join(" · "),
          )
          .join("\n");
        Alert.alert(
          "Posible apoderado duplicado",
          `Ya existe:\n${detalle}\n\n¿Registrarlo de todas formas?`,
          [
            { text: "Cancelar", style: "cancel" },
            { text: "Registrar igual", onPress: () => crear() },
          ],
        );
        return;
      }
    } catch (_e) {
      // Si la pre-validación falla (red), no bloqueamos el registro.
    }

    crear();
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
          <Animated.View
            entering={FadeInDown.springify().damping(17)}
            style={{ alignItems: "center", marginBottom: spacing.xl }}
          >
            <View style={{ position: "relative" }}>
              <Avatar uri={imageUri} name={name || "?"} size={110} />
              <Pressable
                onPress={pickImage}
                accessibilityRole="button"
                accessibilityLabel="Elegir foto del apoderado"
                style={styles.cameraFab(colors)}
              >
                <Icon name="camera.fill" size={15} color="#FFFFFF" />
              </Pressable>
            </View>
          </Animated.View>

          <View style={[styles.card(colors), { marginBottom: spacing.xl }]}>
            <Input
              label="Nombre Completo *"
              leftIcon="person.fill"
              value={name}
              onChangeText={setName}
              placeholder="Ej. Juan Pérez"
            />
            <Input
              label="Teléfono"
              leftIcon="phone.fill"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="987..."
            />
            <Input
              label="Email"
              leftIcon="envelope"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="correo@ejemplo.com"
            />
            <Input
              label="Dirección"
              value={direccion}
              onChangeText={setDireccion}
              placeholder="Ingresa la dirección"
            />
          </View>

          {studentId ? (
            <View style={styles.alumnoVinculo(colors)}>
              <Icon name="person.2.fill" size={16} color={colors.primaryDark} />
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  flex: 1,
                  color: colors.textSecondary,
                  fontSize: 13,
                }}
              >
                Se vinculará a{" "}
                <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
                  {nombreAlumno || "el alumno"}
                </Text>{" "}
                y quedará en su ficha de apoderados.
              </Text>
            </View>
          ) : null}

          {studentId ? (
            <PickerModal
              label="Parentesco con el alumno"
              data={PARENTESCOS_DATA}
              selectedId={relationship}
              onSelect={(r) => setRelationship(r)}
              placeholder="Selecciona el parentesco"
            />
          ) : null}

          <Button
            label="REGISTRAR APODERADO"
            onPress={handleRegister}
            loading={loading}
            fullWidth
            size="lg"
            style={{ marginTop: spacing.xl }}
          />
        </ScrollView>
      </View>
      {pickerSheet}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  }),
  alumnoVinculo: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.primaryLight,
    borderRadius: 14,
    borderCurve: "continuous",
    padding: 14,
    marginBottom: 16,
  }),
  cameraFab: (colors) => ({
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.surfaceVariant,
  }),
});
