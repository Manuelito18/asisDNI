import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { uploadToBucket } from "../../services/supabase/storage";
import { getClasesPeriodoActivo } from "../../services/api/subaseQuerrys/classQueries";
import {
  createStudent,
  updateStudent,
  updateStudentPhoto,
  createEnrollment,
  upsertEnrollment,
  buscarAlumnoDuplicado,
} from "../../services/api/subaseQuerrys/membersQueries";
import { usePhotoUrl } from "../hooks/usePhotoUrl";
import { useImagePicker } from "../hooks/useImagePicker";
import { PickerModal } from "../components/ui/PickerModal";
import { useRouter } from "expo-router";
import { mensajeAmigable } from "../utils/errores";
import { calcularEdad, estaFueraDeRango } from "../utils/fechas";
import { useTheme } from "../theme/ThemeProvider";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { Avatar } from "../components/ui/Avatar";
import { useToast } from "../components/ui/Toast";
import { BottomSheet } from "../components/ui/BottomSheet";
import { CenterDialog } from "../components/ui/CenterDialog";
import { triggerHaptic, HAPTIC } from "../utils/haptics";

export function NuevoAlumnoScreen({ member = null }) {
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const { pickImage: openImagePicker, pickerSheet } = useImagePicker();

  const finalizar = () => {
    router.back();
  };

  const [loading, setLoading] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [excepcionVisible, setExcepcionVisible] = useState(false);
  const [confirmarSinClase, setConfirmarSinClase] = useState(false);
  const [claseSheetOpen, setClaseSheetOpen] = useState(false);
  // Alumno recién creado (modo nuevo): dispara el diálogo de apoderado.
  const [alumnoCreado, setAlumnoCreado] = useState(null);

  // Inicializados desde `member` (modo edición); en modo nuevo arrancan vacíos.
  const [nombre, setNombre] = useState(member?.full_name || "");
  const [documento, setDocumento] = useState(member?.document_number || "");
  const [fechaNacimiento, setFechaNacimiento] = useState(
    member?.birth_date ? new Date(member.birth_date) : new Date(),
  );
  const [fechaConfirmada, setFechaConfirmada] = useState(
    Boolean(member?.birth_date),
  );
  const [esMasculino, setEsMasculino] = useState(member?.gender !== "femenino");
  const [telefono, setTelefono] = useState(member?.phone || "");
  const [email, setEmail] = useState(member?.email || "");
  const [alergias, setAlergias] = useState(member?.allergies || "");
  const [notas, setNotas] = useState(member?.notes || "");
  const [imageUri, setImageUri] = useState(member?.photo_url || null);
  const [claseId, setClaseId] = useState(member?.class_id || null);
  // Motivo opcional de la excepción de edad; en edición se pre-carga desde la
  // matrícula existente para no re-escribirlo en cada guardado.
  const [motivoExcepcion, setMotivoExcepcion] = useState(() => {
    const matriculaActual = member?.enrollments?.find(
      (e) => e.classes?.id === member?.class_id,
    );
    return matriculaActual?.motivo_excepcion || "";
  });

  // Buckets privados: resolvemos una URL firmada para la vista previa.
  // usePhotoUrl ya maneja URIs locales (file://) y URLs remotas sin
  // llamar a storage, así que previewUrl es directamente photoUrl.
  const photoUrl = usePhotoUrl(imageUri);
  const previewUrl = photoUrl;

  const [getClases, setGetClases] = useState([]);

  useEffect(() => {
    let activo = true;
    // REQ 2.1: solo se matricula en clases del periodo lectivo activo.
    getClasesPeriodoActivo().then((clases) => {
      if (activo) setGetClases(clases);
    });
    return () => {
      activo = false;
    };
  }, []);

  const pickImage = async () => {
    const uri = await openImagePicker({ allowsEditing: true, aspect: [1, 1] });
    if (!uri) return;
    setImageUri(uri);
  };

  const uploadImage = async (uri, folder) => {
    // Bucket privado "student-photos"; la ruta exige <student_id>/archivo
    return uploadToBucket("student-photos", folder, uri);
  };

  // REQ 2.3: la clase elegida define un rango de edad. Si la edad del alumno
  // queda fuera, la matrícula requiere excepción explícita del responsable.
  const claseSeleccionada = getClases.find((c) => c.id === claseId);
  const edad = fechaConfirmada ? calcularEdad(fechaNacimiento) : null;
  const fueraDeRango = estaFueraDeRango(edad, claseSeleccionada);

  const handleRegister = async () => {
    const faltantes = [];

    if (!nombre) faltantes.push("el nombre");
    if (!fechaConfirmada) faltantes.push("la fecha");

    if (faltantes.length > 0) {
      let mensaje = "";
      if (faltantes.length === 1) {
        mensaje = `Falta ${faltantes[0]}.`;
      } else if (faltantes.length === 2) {
        mensaje = `Faltan ${faltantes[0]} y ${faltantes[1]}.`;
      } else {
        const ultimo = faltantes.pop();
        mensaje = `Faltan ${faltantes.join(", ")} y ${ultimo}.`;
      }
      toast.warning(`Parece que hay un error: ${mensaje}`);
      return;
    }

    if (!claseId) {
      triggerHaptic(HAPTIC.warning);
      setConfirmarSinClase(true);
      return;
    }

    if (fueraDeRango) {
      triggerHaptic(HAPTIC.warning);
      setExcepcionVisible(true);
      return;
    }

    guardar(false);
  };

  // NOTA: la BD exige class_id NOT NULL en enrollments (nuevaDB.sql:568),
  // por lo que no existe "registrar sin clase". El BottomSheet de abajo
  // solo invita a elegir una clase (o cancelar para corregir antes).

  const guardar = async (excepcion) => {
    setLoading(true);
    const tieneImagenNueva = imageUri && imageUri.startsWith("file://");

    try {
      // N4: pre-validación de duplicados (DNI único; nombre + fecha únicos)
      // en modo nuevo. En edición el registro ya existe y la DB protege.
      if (!member) {
        const dups = await buscarAlumnoDuplicado({
          document_number: documento,
          full_name: nombre,
          birth_date: fechaNacimiento.toISOString().split("T")[0],
        });
        if (dups.length > 0) {
          const doc = documento.trim().toLowerCase();
          const coincidioDni = dups.some(
            (d) =>
              doc &&
              d.document_number &&
              String(d.document_number).trim().toLowerCase() === doc,
          );
          triggerHaptic(HAPTIC.warning);
          toast.error(
            coincidioDni
              ? "Ya existe un alumno con ese DNI. Verifica el número."
              : "Ya existe un alumno con el mismo nombre y fecha de nacimiento.",
          );
          return;
        }
      }

      // El enum gender ya no es boolean: ahora es 'masculino' | 'femenino'
      const studentData = {
        full_name: nombre,
        document_number: documento.trim() ? documento.trim() : null,
        birth_date: fechaNacimiento.toISOString().split("T")[0],
        gender: esMasculino ? "masculino" : "femenino",
        phone: telefono,
        email: email,
        allergies: alergias,
        notes: notas,
        is_active: true,
      };

      let alumnoId = member?.id || null;
      // El motivo solo tiene sentido (y solo se guarda) con excepción activa.
      const motivoFinal = excepcion ? motivoExcepcion.trim() || null : null;

      if (member) {
        // --- MODO EDICIÓN ---
        if (tieneImagenNueva) {
          const url = await uploadImage(imageUri, member.id);
          if (url) studentData.photo_url = url;
        }

        await updateStudent(member.id, studentData);

        await upsertEnrollment(
          {
            student_id: member.id,
            class_id: claseId,
            status: "activo",
            excepcion_edad: excepcion,
            motivo_excepcion: motivoFinal,
          },
          "class_id,student_id",
        );
      } else {
        // --- MODO NUEVO ---
        // Primero el alumno (sin foto), luego la matrícula, luego la foto:
        // el bucket student-photos pide la ruta <student_id>/ y el RLS exige
        // que el maestro ya sea staff de la clase para poder subir.
        const newStudent = await createStudent(studentData);
        alumnoId = newStudent.id;

        await createEnrollment({
          class_id: claseId,
          student_id: newStudent.id,
          excepcion_edad: excepcion,
          motivo_excepcion: motivoFinal,
        });

        if (tieneImagenNueva) {
          const url = await uploadImage(imageUri, newStudent.id);
          if (url) await updateStudentPhoto(newStudent.id, url);
        }
      }

      toast.success(member ? "Alumno actualizado." : "Alumno registrado.");
      if (member) {
        finalizar();
      } else {
        // Modo nuevo: ofrecer enlazar un apoderado antes de salir.
        setAlumnoCreado({ id: alumnoId, nombre: studentData.full_name });
      }
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo guardar el alumno."));
    } finally {
      setLoading(false);
    }
  };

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
          <View style={{ alignItems: "center", marginBottom: spacing.xl }}>
            <View style={{ position: "relative" }}>
              <Avatar
                uri={previewUrl}
                name={nombre || "?"}
                size={110}
                gender={esMasculino ? "masculino" : "femenino"}
              />
              <Pressable
                onPress={pickImage}
                accessibilityRole="button"
                accessibilityLabel="Elegir foto del alumno"
                style={styles.cameraFab(colors)}
              >
                <Icon name="camera.fill" size={15} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <View style={[styles.card(colors), { marginBottom: spacing.xl }]}>
            <Input
              label="Nombre Completo *"
              leftIcon="person.fill"
              value={nombre}
              onChangeText={setNombre}
              placeholder="Ej. Juan Pérez"
            />
            <Input
              label="DNI"
              leftIcon="doc.text"
              value={documento}
              onChangeText={setDocumento}
              keyboardType="number-pad"
              placeholder="Ej. 75841236"
            />

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label(colors)}>F. Nacimiento *</Text>
                <Pressable
                  onPress={() => setShowDatePicker(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Fecha de nacimiento"
                  style={styles.dateTrigger(colors)}
                >
                  <Text
                    maxFontSizeMultiplier={1.3}
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      fontSize: 14,
                      color: fechaConfirmada
                        ? colors.textPrimary
                        : colors.textTertiary,
                    }}
                  >
                    {fechaConfirmada
                      ? fechaNacimiento.toLocaleDateString("es-PE")
                      : "Ingresar fecha"}
                  </Text>
                  <Icon name="calendar" size={17} color={colors.primary} />
                </Pressable>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.label(colors)}>Género</Text>
                <View style={styles.genderWrap(colors)}>
                  {[
                    { key: true, letra: "M", activo: esMasculino },
                    { key: false, letra: "F", activo: !esMasculino },
                  ].map((g) => (
                    <Pressable
                      key={g.letra}
                      onPress={() => {
                        triggerHaptic(HAPTIC.selection);
                        setEsMasculino(g.key);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: g.activo }}
                      accessibilityLabel={`Género ${g.letra === "M" ? "masculino" : "femenino"}`}
                      style={[
                        styles.genderCell,
                        g.activo && styles.genderCellActiva(colors),
                      ]}
                    >
                      <Text
                        maxFontSizeMultiplier={1.2}
                        style={{
                          fontWeight: "700",
                          fontSize: 14,
                          color: g.activo ? "#FFFFFF" : colors.textTertiary,
                        }}
                      >
                        {g.letra}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            <Input
              label="Teléfono"
              leftIcon="phone.fill"
              value={telefono}
              onChangeText={setTelefono}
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
          </View>

          <View style={[styles.card(colors), { marginBottom: spacing.xl }]}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <Icon
                name="exclamationmark.circle.fill"
                size={18}
                color={colors.error}
              />
              <Text
                style={[
                  styles.label(colors),
                  { marginLeft: 8, marginBottom: 0 },
                ]}
              >
                Alergias / Condiciones
              </Text>
            </View>
            <Input
              value={alergias}
              onChangeText={setAlergias}
              placeholder="Ninguna..."
              multiline
            />
            <Input
              label="Notas Adicionales"
              value={notas}
              onChangeText={setNotas}
              placeholder="Observaciones..."
              multiline
            />
          </View>

          <PickerModal
            label="Seleccionar la Clase"
            data={getClases}
            selectedId={claseId}
            onSelect={(id) => setClaseId(id)}
            placeholder="Clases"
            open={claseSheetOpen}
            onOpenChange={setClaseSheetOpen}
          />

          {/* REQ 2.3: aviso de edad vs rango de la clase seleccionada */}
          {claseSeleccionada &&
            (claseSeleccionada.min_age != null ||
              claseSeleccionada.max_age != null) && (
              <View
                style={[
                  styles.rangoAviso(colors),
                  fueraDeRango && styles.rangoFuera(colors),
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontSize: 12,
                    fontWeight: "500",
                    color: fueraDeRango ? colors.warning : colors.textSecondary,
                  }}
                >
                  {edad !== null
                    ? `Edad del alumno: ${edad} años · `
                    : "Ingresa la fecha para calcular la edad · "}
                  Rango de la clase: {claseSeleccionada.min_age ?? "—"} a{" "}
                  {claseSeleccionada.max_age ?? "—"} años.
                  {fueraDeRango ? " Se matriculará bajo excepción." : ""}
                </Text>
              </View>
            )}

          <Button
            label={member ? "GUARDAR CAMBIOS" : "REGISTRAR ALUMNO"}
            onPress={handleRegister}
            loading={loading}
            fullWidth
            size="lg"
            style={{ marginTop: 0 }}
          />
        </ScrollView>

        <BottomSheet
          visible={excepcionVisible}
          onClose={() => setExcepcionVisible(false)}
          title="Edad fuera del rango"
          heightFraction={0.58}
        >
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              fontSize: 14,
              marginBottom: spacing.lg,
            }}
          >
            El alumno tiene {edad} años y el rango de la clase es de{" "}
            {claseSeleccionada?.min_age ?? "—"} a{" "}
            {claseSeleccionada?.max_age ?? "—"} años. ¿Deseas matricularlo con
            excepción?
          </Text>
          <Input
            label="Motivo de la excepción (opcional)"
            value={motivoExcepcion}
            onChangeText={setMotivoExcepcion}
            placeholder="Ej. discapacidad intelectual, indicación del pastorado..."
            multiline
          />
          <View style={{ gap: 10, marginTop: spacing.lg }}>
            <Button
              label="MATRICULAR CON EXCEPCIÓN"
              onPress={() => {
                setExcepcionVisible(false);
                guardar(true);
              }}
              fullWidth
            />
            <Button
              label="ELEGIR OTRA CLASE"
              variant="secondary"
              onPress={() => {
                setExcepcionVisible(false);
                setClaseSheetOpen(true);
              }}
              fullWidth
            />
            <Button
              label="Cancelar"
              onPress={() => setExcepcionVisible(false)}
              variant="ghost"
              fullWidth
            />
          </View>
        </BottomSheet>

        <BottomSheet
          visible={confirmarSinClase}
          onClose={() => setConfirmarSinClase(false)}
          title="Selecciona una clase"
          heightFraction={0.42}
        >
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              fontSize: 14,
              marginBottom: spacing.xl,
            }}
          >
            Para registrar al alumno es obligatorio asignarle una clase. La
            matrícula y el rango de edad se validan al guardar.
          </Text>
          <View style={{ gap: 10 }}>
            <Button
              label="ELEGIR UNA CLASE"
              onPress={() => {
                setConfirmarSinClase(false);
                setClaseSheetOpen(true);
              }}
              fullWidth
            />
            <Button
              label="Cancelar"
              onPress={() => setConfirmarSinClase(false)}
              variant="ghost"
              fullWidth
            />
          </View>
        </BottomSheet>
        {pickerSheet}

        <CenterDialog
          visible={Boolean(alumnoCreado)}
          onClose={finalizar}
          icon="checkmark.circle.fill"
          iconColor="success"
          title="Alumno registrado"
          message={`¿Deseas registrar un apoderado para ${alumnoCreado?.nombre || "el alumno"}? También puedes hacerlo después desde su perfil.`}
          actions={[
            {
              label: "REGISTRAR APODERADO",
              leftIcon: "person.badge.plus",
              onPress: () => {
                router.replace({
                  pathname: "/nuevoApoderado",
                  params: {
                    studentId: alumnoCreado.id,
                    studentName: alumnoCreado.nombre,
                  },
                });
              },
            },
            { label: "AHORA NO", variant: "ghost", onPress: finalizar },
          ]}
        />

        {showDatePicker && (
          <DateTimePicker
            value={fechaNacimiento}
            mode="date"
            display="default"
            maximumDate={new Date()}
            onValueChange={(e, d) => {
              setShowDatePicker(false);
              if (d) {
                triggerHaptic(HAPTIC.selection);
                setFechaNacimiento(d);
                setFechaConfirmada(true);
              }
            }}
            onDismiss={() => setShowDatePicker(false)}
          />
        )}
      </View>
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
    padding: 18,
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
  label: (colors) => ({
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
    marginBottom: 6,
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
    gap: 8,
  }),
  genderWrap: (colors) => ({
    flexDirection: "row",
    backgroundColor: colors.surfaceVariant,
    borderRadius: 14,
    borderCurve: "continuous",
    padding: 4,
  }),
  genderCell: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  genderCellActiva: (colors) => ({
    backgroundColor: colors.primary,
    boxShadow: "0 1px 3px rgba(0,0,0,0.12)",
  }),
  rangoAviso: (colors) => ({
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: -8,
    marginBottom: 16,
  }),
  rangoFuera: (colors) => ({
    backgroundColor: colors.warningLight,
    borderColor: "rgba(217,119,6,0.35)",
  }),
});
