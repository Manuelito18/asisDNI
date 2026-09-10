import { useRouter } from "expo-router";
import { View, Text, ScrollView, StyleSheet, Pressable } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Animated, { FadeInDown } from "../lib/motion";
import { Estadisticas } from "../components/ui/Estadisticas";
import { AsisCard } from "../components/ui/AsisCard";
import { NameData } from "../components/ui/NameData";
import { HomePanel } from "../components/panels/HomePanel";
import { MaestraAsis } from "../components/panels/MaestraAsis";
import { OfrendaClase } from "../components/panels/OfrendaClase";
import { useTheme } from "../theme/ThemeProvider";
import { triggerHaptic, HAPTIC } from "../utils/haptics";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { SkeletonCard } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { useToast } from "../components/ui/Toast";
import {
  useRegistrarAsistencia,
  formatearFechaSesion,
} from "../hooks/useRegistrarAsistencia";

export function RegistrarAsisScreen({
  clase,
  readOnly = false,
  sesionFecha = null,
}) {
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();

  const {
    esAdmin,
    alumnos,
    loading,
    guardando,
    sinSesion,
    fechaSesion,
    setFechaSesion,
    mostrarDatePicker,
    setMostrarDatePicker,
    periodoRango,
    asistencias,
    temaClase,
    setTemaClase,
    observacion,
    setobservacion,
    asistenciaMaestra,
    setAsistenciaMaestra,
    ofrenda,
    setOfrenda,
    bloqueado,
    banners,
    manejarCambioAsis,
    handleRegister,
    dataEstadisticas,
    puedeGestionarDinero,
  } = useRegistrarAsistencia({
    clase,
    readOnly,
    sesionFecha,
    colors,
    router,
  });

  const onRegister = async () => {
    const result = await handleRegister();
    if (result?.toastWarning) {
      toast.warning(result.toastWarning);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {banners.map((b, i) => (
        <Animated.View
          key={b.key}
          entering={FadeInDown.duration(220).delay(i * 60)}
          accessible
          accessibilityLiveRegion="polite"
          style={[styles.banner(b), i > 0 && { borderTopWidth: 0 }]}
        >
          <Icon name={b.icon} size={15} color={b.color} />
          <Text
            maxFontSizeMultiplier={1.3}
            style={[styles.bannerText(b.color), { flexShrink: 1 }]}
          >
            {b.text}
          </Text>
        </Animated.View>
      ))}

      <View style={styles.header(colors)}>
        <NameData
          clase={clase}
          fechaTexto={readOnly ? formatearFechaSesion(sesionFecha) : undefined}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: spacing.screen,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <>
            <SkeletonCard lines={1} />
            <SkeletonCard avatar lines={2} />
            <SkeletonCard avatar lines={2} />
          </>
        ) : sinSesion ? (
          <EmptyState
            icon="calendar"
            title="Sesión no encontrada"
            description="No hay una sesión registrada de esta clase en esa fecha."
          />
        ) : alumnos.length === 0 ? (
          <EmptyState
            icon="person.2.fill"
            title="No hay alumnos"
            description="Matricula alumnos en esta clase para poder tomar asistencia."
          />
        ) : (
          <View style={{ paddingBottom: spacing.xl }}>
            <View style={{ marginVertical: spacing.md }}>
              <Input
                label="Tema"
                leftIcon="book.fill"
                value={temaClase}
                onChangeText={setTemaClase}
                editable={!bloqueado}
                placeholder="Nombre de la lección"
              />
              <Input
                label="Observaciones"
                value={observacion}
                onChangeText={setobservacion}
                editable={!bloqueado}
                placeholder="Notas de la lección"
                multiline
              />
            </View>

            {esAdmin && !readOnly && (
              <View style={{ marginBottom: spacing.md }}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={styles.fieldLabel(colors)}
                >
                  Fecha de la sesión
                </Text>
                <Pressable
                  onPress={() => setMostrarDatePicker(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Seleccionar fecha de la sesión"
                  style={styles.dateTrigger(colors)}
                >
                  <Text
                    maxFontSizeMultiplier={1.3}
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      fontSize: 14,
                      color: colors.textPrimary,
                      textTransform: "capitalize",
                    }}
                  >
                    {fechaSesion.toLocaleDateString("es-PE", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                  <Icon name="calendar" size={17} color={colors.primary} />
                </Pressable>
                {mostrarDatePicker && (
                  <DateTimePicker
                    value={fechaSesion}
                    mode="date"
                    display="default"
                    minimumDate={periodoRango?.inicio}
                    maximumDate={periodoRango?.fin}
                    onValueChange={(e, d) => {
                      setMostrarDatePicker(false);
                      if (d) {
                        triggerHaptic(HAPTIC.selection);
                        setFechaSesion(d);
                      }
                    }}
                    onDismiss={() => setMostrarDatePicker(false)}
                  />
                )}
              </View>
            )}

            <MaestraAsis
              nombre={clase.main_teacher_name}
              value={asistenciaMaestra}
              onToggle={setAsistenciaMaestra}
              disabled={bloqueado}
            />
            {puedeGestionarDinero && (
              <OfrendaClase
                value={ofrenda}
                onChange={setOfrenda}
                disabled={bloqueado}
              />
            )}

            <View style={{ marginTop: spacing.lg }}>
              {alumnos.map((alumno) => (
                <AsisCard
                  key={alumno.id}
                  alumno={alumno}
                  seleccion={asistencias[alumno.id]}
                  onCambiarAsistencia={manejarCambioAsis}
                  disabled={bloqueado}
                />
              ))}
            </View>

            <Estadisticas data={dataEstadisticas} />

            <View style={{ marginTop: spacing.lg }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontWeight: "700",
                  fontSize: 15,
                  color: colors.textPrimary,
                  marginBottom: spacing.sm + 4,
                }}
              >
                Validado por:
              </Text>
              <HomePanel />
            </View>

            {!readOnly && (
              <View style={{ marginTop: spacing.md }}>
                <Button
                  label="Guardar Registro"
                  onPress={onRegister}
                  loading={guardando}
                  disabled={bloqueado || guardando}
                  fullWidth
                  size="lg"
                />
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: (b) => ({
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 9,
    backgroundColor: b.variant,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.08)",
  }),
  bannerText: (color) => ({
    color,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "left",
  }),
  header: (colors) => ({
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  }),
  fieldLabel: (colors) => ({
    fontSize: 13.5,
    fontWeight: "600",
    color: colors.textSecondary,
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
});
