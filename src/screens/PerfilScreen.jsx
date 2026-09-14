// src/screens/PerfilScreen.jsx
import { View, Text, ScrollView, StyleSheet, Pressable } from "react-native";
import logger from "../utils/logger";
import * as Linking from "expo-linking";
import Animated, { FadeInDown } from "../lib/motion";
import { useState, useCallback } from "react";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import {
  getMemberFull,
  getApoderadosDeAlumno,
  getApoderadosDisponibles,
  linkGuardian,
  updateGuardianRelationship,
  setPrimaryGuardian,
  unlinkGuardian,
  deleteStudent,
} from "../../services/api/subaseQuerrys/membersQueries";
import { removeStudentPhotos } from "../../services/supabase/storage";
import {
  getMisPermisosClaseBatch,
  cambiarEstadoMatricula,
} from "../../services/api/subaseQuerrys/classQueries";
import { usePhotoUrl } from "../hooks/usePhotoUrl";
import { useAuth } from "../auth/AuthContext";
import { PickerModal } from "../components/ui/PickerModal";
import { mensajeAmigable } from "../utils/errores";
import { useTheme } from "../theme/ThemeProvider";
import { calcularEdad } from "../utils/fechas";
import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { HeroGradient } from "../components/ui/HeroGradient";
import { SectionTitle } from "../components/ui/SectionTitle";
import { Icon } from "../components/ui/Icon";
import { SkeletonCard } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { BottomSheet } from "../components/ui/BottomSheet";
import { useToast } from "../components/ui/Toast";
import { triggerHaptic, HAPTIC } from "../utils/haptics";

const PARENTESCOS = [
  "Padre",
  "Madre",
  "Tío",
  "Abuelo",
  "Tutor legal",
  "Apoderado",
];
const PARENTESCOS_DATA = PARENTESCOS.map((p) => ({ id: p, full_name: p }));

const ESTADOS_MATRICULA = {
  activo: { texto: "Activo", variant: "success" },
  retirado: { texto: "Retirado", variant: "error" },
  graduado: { texto: "Graduado", variant: "info" },
};

export function PerfilScreen() {
  const { id } = useLocalSearchParams();
  const toast = useToast();
  const { profile } = useAuth();
  const { colors, spacing, typography } = useTheme();
  const isAdmin = ["admin", "pastor"].includes(profile?.role);
  // La eliminación física de alumnos es exclusivamente del administrador.
  const esAdmin = profile?.role === "admin";

  const [member, setMember] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [apoderados, setApoderados] = useState([]);
  const [disponibles, setDisponibles] = useState([]);
  const [permisos, setPermisos] = useState({});
  const [cambiando, setCambiando] = useState(null);
  const [relacionVincular, setRelacionVincular] = useState("Apoderado");
  // Confirmaciones por BottomSheet
  const [confirmarEstado, setConfirmarEstado] = useState(null);
  const [parentescoDe, setParentescoDe] = useState(null);
  const [disolverA, setDisolverA] = useState(null);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const photoUrl = usePhotoUrl(member.photo_url);

  const cargar = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getMemberFull(id);
      setMember(data);
      if (data) {
        setApoderados(await getApoderadosDeAlumno(id));
        setDisponibles(await getApoderadosDisponibles());
        const clases = [
          ...new Set(
            (data.enrollments || []).map((e) => e.classes?.id).filter(Boolean),
          ),
        ];
        const mapaPermisos = await getMisPermisosClaseBatch(clases);
        setPermisos(Object.fromEntries(mapaPermisos));
      }
    } catch (err) {
      logger.error("Error cargando miembros:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const router = useRouter();
  const editarAlumno = () => {
    router.push({
      pathname: "/nuevoAlumno",
      params: { studentId: id },
    });
  };

  // REQ 2.3: cambiar estado de matrícula con confirmación (RPC con permiso
  // 'matriculas' o admin/pastor). El retiro excluye de listas futuras.
  const puedeGestionarMatricula = (e) =>
    isAdmin || Boolean(permisos[e.classes?.id]?.puede_gestionar_matriculas);

  const ejecutarCambioEstado = async () => {
    const enrollment = confirmarEstado?.enrollment;
    const nuevoEstado = confirmarEstado?.estado;
    setConfirmarEstado(null);
    if (!enrollment) return;
    setCambiando(enrollment.id);
    try {
      await cambiarEstadoMatricula(enrollment.id, nuevoEstado);
      await cargar();
      toast.success("Estado de matrícula actualizado.");
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo cambiar el estado."));
    } finally {
      setCambiando(null);
    }
  };

  const abrirConfirmacionEstado = (enrollment, estado) => {
    triggerHaptic(estado === "retirado" ? HAPTIC.medium : HAPTIC.light);
    setConfirmarEstado({ enrollment, estado });
  };

  // REQ 2.4: vincular un apoderado existente (primer apoderado = principal)
  const vincularApoderado = async (guardianId) => {
    if (!guardianId) return;
    try {
      await linkGuardian({
        studentId: id,
        guardianId,
        relationship: relacionVincular,
        isPrimary: apoderados.length === 0,
      });
      toast.success("Apoderado vinculado.");
      await cargar();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo vincular el apoderado."));
    }
  };

  // REQ 2.4: cambiar el parentesco de un vínculo existente
  const aplicarParentesco = async (apoderado, p) => {
    setParentescoDe(null);
    try {
      await updateGuardianRelationship({
        studentId: id,
        guardianId: apoderado.id,
        relationship: p,
      });
      toast.success("Parentesco actualizado.");
      await cargar();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo cambiar el parentesco."));
    }
  };

  // REQ 2.4: marcar apoderado principal (solo uno por alumno)
  const marcarPrincipal = async (apoderado) => {
    try {
      await setPrimaryGuardian({ studentId: id, guardianId: apoderado.id });
      toast.success("Apoderado principal actualizado.");
      await cargar();
    } catch (error) {
      toast.error(
        mensajeAmigable(error, "No se pudo actualizar el apoderado principal."),
      );
    }
  };

  // REQ 2.4: disolver vínculo (no elimina la ficha del apoderado)
  const ejecutarDisolucion = async () => {
    const apoderado = disolverA;
    setDisolverA(null);
    if (!apoderado) return;
    try {
      await unlinkGuardian({ studentId: id, guardianId: apoderado.id });
      toast.success("Vínculo disuelto.");
      await cargar();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo disolver el vínculo."));
    }
  };

  const nuevoApoderado = () => {
    router.push({
      pathname: "/nuevoApoderado",
      params: { studentId: id, studentName: member.full_name },
    });
  };

  // REQ 2.3: borrado físico de registros erróneos (solo admin y sin
  // historial de asistencia; el RPC lo re-valida en el servidor).
  const puedeEliminarAlumno = esAdmin && !loading && !error;
  const bloqueoEliminacion =
    Number(member.asistenciaCount || 0) > 0
      ? `No se puede eliminar: tiene ${member.asistenciaCount} registro(s) de asistencia. Para excluirlo de las listas, retíralo de sus clases desde el bloque Matrícula.`
      : null;

  const abrirConfirmacionEliminar = () => {
    triggerHaptic(HAPTIC.warning);
    setConfirmarEliminar(true);
  };

  const ejecutarEliminacion = async () => {
    setConfirmarEliminar(false);
    setEliminando(true);
    try {
      // Fotos ANTES del borrado en BD: la RLS del bucket deja de ver los
      // objetos cuando la fila del alumno ya no existe.
      await removeStudentPhotos(id);
      await deleteStudent(id);
      toast.success(`${member.full_name || "Alumno"} eliminado.`);
      router.back();
    } catch (e) {
      toast.error(mensajeAmigable(e, "No se pudo eliminar al alumno."));
    } finally {
      setEliminando(false);
    }
  };

  const contactar = (tipo) => {
    const phone = member?.phone;
    const email = member?.email;

    if (tipo === "email") {
      if (!email) {
        toast.warning("Este alumno no tiene email registrado.");
        return;
      }
      Linking.openURL(`mailto:${email}`).catch(() =>
        toast.error("No se pudo abrir la aplicación de correo."),
      );
      return;
    }

    // llamar / mensaje requieren teléfono
    if (!phone) {
      toast.warning("Este alumno no tiene teléfono registrado.");
      return;
    }
    const url = tipo === "llamar" ? `tel:${phone}` : `sms:${phone}`;
    Linking.openURL(url).catch(() =>
      toast.error("No se pudo abrir la aplicación."),
    );
  };

  const apoderadosVincular = disponibles.filter(
    (g) => !apoderados.some((a) => a.id === g.id),
  );

  const edad = calcularEdad(member.birth_date);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.screen,
        }}
      >
        <SkeletonCard avatar lines={3} />
        <SkeletonCard lines={2} />
      </View>
    );
  }

  if (error) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.screen,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Icon
          name="exclamationmark.triangle.fill"
          size={32}
          color={colors.error}
        />
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontWeight: "700",
            fontSize: 16,
            color: colors.textPrimary,
            marginTop: 12,
          }}
        >
          Error al cargar perfil
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textSecondary,
            fontSize: 13,
            textAlign: "center",
            marginTop: 4,
          }}
        >
          Verifica tu conexión e inténtalo de nuevo.
        </Text>
        <Button
          label="REINTENTAR"
          onPress={cargar}
          variant="secondary"
          size="sm"
          style={{ marginTop: 16 }}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero del alumno con degradado de marca */}
        <Animated.View
          entering={FadeInDown.duration(320)}
          style={{
            paddingHorizontal: spacing.screen,
            paddingTop: spacing.lg,
          }}
        >
          <HeroGradient style={{ alignItems: "center", paddingVertical: 28 }}>
            <View style={styles.avatarHalo}>
              <Avatar
                uri={photoUrl}
                name={member.full_name}
                size={110}
                gender={member.gender}
              />
            </View>

            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontSize: 23,
                fontWeight: "800",
                color: "#FFFFFF",
                marginTop: spacing.lg,
                textAlign: "center",
                paddingHorizontal: spacing.lg,
                letterSpacing: -0.3,
              }}
            >
              {member.full_name || "Cargando..."}
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: "rgba(255,255,255,0.85)",
                fontSize: 15,
                marginTop: 2,
              }}
            >
              {member.class_name}
            </Text>
            {!loading ? (
              <Badge
                label={member.is_active ? "Activo" : "Inactivo"}
                variant={member.is_active ? "success" : "error"}
                animated
                style={{ marginTop: spacing.md }}
              />
            ) : null}

            <Pressable
              onPress={editarAlumno}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Editar alumno"
              style={({ pressed }) => [
                styles.editPill,
                { opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Icon name="pencil" size={14} color="#FFFFFF" />
              <Text maxFontSizeMultiplier={1.2} style={styles.editPillText}>
                EDITAR ALUMNO
              </Text>
            </Pressable>
          </HeroGradient>
        </Animated.View>

        {/* Botones de contacto */}
        <View
          style={[
            styles.contactRow(colors),
            { paddingHorizontal: spacing.screen },
          ]}
        >
          {[
            {
              key: "mensaje",
              icon: "ellipsis",
              label: "Mensaje",
              bg: colors.primaryLight,
              fg: colors.primaryDark,
            },
            {
              key: "llamar",
              icon: "phone.fill",
              label: "Llamar",
              bg: colors.successLight,
              fg: colors.success,
            },
            {
              key: "email",
              icon: "envelope",
              label: "Email",
              bg: colors.primaryLight,
              fg: colors.primaryDark,
            },
          ].map((c) => (
            <Pressable
              key={c.key}
              onPress={() => contactar(c.key)}
              accessibilityRole="button"
              accessibilityLabel={`${c.label} al alumno`}
              style={({ pressed }) => [
                styles.contactBtn,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={[styles.contactIcon, { backgroundColor: c.bg }]}>
                <Icon name={c.icon} size={24} color={c.fg} />
              </View>
              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  color: colors.textSecondary,
                  fontWeight: "600",
                  fontSize: 13,
                }}
              >
                {c.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Datos personales */}
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={[styles.card(colors), styles.cardMargin(spacing)]}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: spacing.lg,
            }}
          >
            <SectionTitle
              icon="person.fill"
              style={{ flex: 1 }}
              right={
                <Pressable onPress={editarAlumno} hitSlop={8}>
                  <Text
                    style={{
                      color: colors.primary,
                      fontWeight: "600",
                      fontSize: 14,
                    }}
                  >
                    Editar
                  </Text>
                </Pressable>
              }
            >
              Datos personales
            </SectionTitle>
          </View>

          {[
            {
              label: "Fecha de Nacimiento",
              value: `${member.birth_date ?? "—"}${edad !== null ? ` (${edad} años)` : ""}`,
            },
            { label: "DNI", value: member.document_number || "Sin registrar" },
            {
              label: "Género",
              value:
                member.gender === "masculino"
                  ? "Masculino"
                  : member.gender === "femenino"
                    ? "Femenino"
                    : "Sin registrar",
            },
            {
              label: "Alergias",
              value: member.allergies || "Sin alergias registradas",
            },
            {
              label: "Notas Adicionales",
              value: member.notes || "Sin notas registradas",
            },
          ].map((row) => (
            <View key={row.label} style={styles.dataRow}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ ...typography.bodySmall, color: colors.textTertiary }}
              >
                {row.label}
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                selectable
                style={{
                  color: colors.textPrimary,
                  fontWeight: "500",
                  fontSize: 15,
                  marginTop: 1,
                }}
              >
                {row.value}
              </Text>
            </View>
          ))}
        </Animated.View>

        {/* Matrículas (REQ 2.3: estados activo/retirado/graduado) */}
        <Animated.View
          entering={FadeInDown.duration(300).delay(80)}
          style={[styles.card(colors), styles.cardMargin(spacing)]}
        >
          <SectionTitle icon="book.fill" style={{ marginBottom: spacing.lg }}>
            Matrícula
          </SectionTitle>
          {(member.enrollments || []).length === 0 ? (
            <EmptyState
              icon="book.fill"
              title="Sin clase asignada"
              description="El alumno no está matriculado en ninguna clase."
              style={{ paddingVertical: spacing.lg }}
            />
          ) : (
            (member.enrollments || []).map((e) => {
              const badge =
                ESTADOS_MATRICULA[e.status] || ESTADOS_MATRICULA.activo;
              const puede = puedeGestionarMatricula(e);
              return (
                <View
                  key={e.id}
                  style={[
                    styles.enrollmentRow,
                    { borderBottomWidth: 1, borderBottomColor: colors.border },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text
                        maxFontSizeMultiplier={1.3}
                        numberOfLines={1}
                        style={{
                          fontWeight: "700",
                          color: colors.textPrimary,
                          fontSize: 15,
                        }}
                      >
                        {e.classes?.name || "Clase"}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={1.3}
                        style={{
                          color: colors.textSecondary,
                          fontSize: 12,
                          marginTop: 2,
                        }}
                      >
                        {e.classes?.min_age != null ||
                        e.classes?.max_age != null
                          ? `Rango: ${e.classes?.min_age ?? "—"} a ${e.classes?.max_age ?? "—"} años`
                          : ""}
                        {e.excepcion_edad
                          ? ` · Bajo excepción${
                              e.motivo_excepcion
                                ? `: ${e.motivo_excepcion}`
                                : ""
                            }`
                          : ""}
                      </Text>
                    </View>
                    <Badge
                      label={badge.texto}
                      variant={badge.variant}
                      size="sm"
                      dot
                    />
                  </View>

                  {puede && (
                    <View
                      style={{ flexDirection: "row", gap: 8, marginTop: 12 }}
                    >
                      {e.status === "activo" ? (
                        <>
                          <Button
                            label="RETIRAR"
                            onPress={() =>
                              abrirConfirmacionEstado(e, "retirado")
                            }
                            disabled={cambiando === e.id}
                            variant="outline"
                            size="sm"
                            fullWidth
                          />
                          <Button
                            label="GRADUAR"
                            onPress={() =>
                              abrirConfirmacionEstado(e, "graduado")
                            }
                            disabled={cambiando === e.id}
                            variant="secondary"
                            size="sm"
                            fullWidth
                          />
                        </>
                      ) : (
                        <Button
                          label="REACTIVAR"
                          onPress={() => abrirConfirmacionEstado(e, "activo")}
                          disabled={cambiando === e.id}
                          size="sm"
                          fullWidth
                        />
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </Animated.View>

        {/* Apoderados (REQ 2.4: N:M, parentesco, principal, disolver) */}
        <Animated.View
          entering={FadeInDown.duration(300).delay(160)}
          style={[
            styles.card(colors),
            styles.cardMargin(spacing),
            { marginBottom: puedeEliminarAlumno ? spacing.xl : 40 },
          ]}
        >
          <SectionTitle icon="person.2.fill">Apoderados</SectionTitle>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textTertiary,
              fontSize: 12,
              marginTop: spacing.sm,
              marginBottom: spacing.lg,
            }}
          >
            Un alumno puede tener varios apoderados; uno es el principal para
            contacto prioritario.
          </Text>

          {apoderados.length === 0 ? (
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: 13.5,
                marginBottom: spacing.md,
              }}
            >
              Sin apoderados vinculados.
            </Text>
          ) : (
            apoderados.map((a) => (
              <View
                key={a.id}
                style={[
                  styles.apoderadoRow,
                  { borderBottomWidth: 1, borderBottomColor: colors.border },
                ]}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Avatar uri={null} name={a.full_name} size={38} />
                  <View style={{ flex: 1, marginHorizontal: 10 }}>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      numberOfLines={1}
                      style={{
                        fontWeight: "700",
                        color: colors.textPrimary,
                        fontSize: 14.5,
                      }}
                    >
                      {a.full_name}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        color: colors.textSecondary,
                        fontSize: 12,
                        marginTop: 2,
                      }}
                    >
                      {a.relationship}
                      {a.phone ? ` · ${a.phone}` : ""}
                    </Text>
                  </View>
                  {a.is_primary ? (
                    <Badge label="Principal" variant="info" size="sm" />
                  ) : (
                    <Button
                      label="PRINCIPAL"
                      onPress={() => marcarPrincipal(a)}
                      variant="ghost"
                      size="sm"
                    />
                  )}
                </View>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                  <Pressable
                    onPress={() => {
                      triggerHaptic(HAPTIC.light);
                      setParentescoDe(a);
                    }}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Cambiar parentesco de ${a.full_name}`}
                    style={({ pressed }) => [
                      styles.miniChip(colors),
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={styles.miniChipText(colors)}
                    >
                      Cambiar parentesco
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerHaptic(HAPTIC.medium);
                      setDisolverA(a);
                    }}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Disolver vínculo con ${a.full_name}`}
                    style={({ pressed }) => [
                      styles.miniChipDanger(colors),
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={styles.miniChipDangerText(colors)}
                    >
                      Disolver vínculo
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}

          <View style={{ marginTop: spacing.xl }}>
            <PickerModal
              label="Parentesco del vínculo"
              data={PARENTESCOS_DATA}
              selectedId={relacionVincular}
              onSelect={(r) => setRelacionVincular(r)}
              placeholder="Selecciona el parentesco"
            />
            {apoderadosVincular.length === 0 ? (
              <Text style={{ color: colors.textTertiary, fontSize: 13 }}>
                No hay apoderados disponibles para vincular.
              </Text>
            ) : (
              <PickerModal
                label="Apoderado existente"
                data={apoderadosVincular}
                selectedId={null}
                onSelect={vincularApoderado}
                placeholder="Selecciona un apoderado"
              />
            )}
            <Button
              label="REGISTRAR NUEVO APODERADO"
              leftIcon="plus"
              variant="secondary"
              fullWidth
              onPress={nuevoApoderado}
            />
          </View>
        </Animated.View>

        {/* Zona administrativa: borrado físico de registros erróneos */}
        {puedeEliminarAlumno && (
          <Animated.View
            entering={FadeInDown.duration(300).delay(240)}
            style={[
              styles.card(colors),
              styles.cardMargin(spacing),
              { marginBottom: 40 },
            ]}
          >
            <SectionTitle icon="trash">Eliminar alumno</SectionTitle>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: bloqueoEliminacion ? colors.error : colors.textSecondary,
                fontSize: 13,
                marginTop: 6,
                marginBottom: spacing.lg,
                lineHeight: 18,
              }}
            >
              {bloqueoEliminacion ||
                "Elimina definitivamente al alumno y sus matrículas (los apoderados vinculados se conservan). Úsalo para registros creados por error. No se puede deshacer."}
            </Text>
            <Button
              label="ELIMINAR ALUMNO"
              leftIcon="trash"
              variant="destructive"
              fullWidth
              disabled={Boolean(bloqueoEliminacion) || eliminando}
              loading={eliminando}
              onPress={abrirConfirmacionEliminar}
            />
          </Animated.View>
        )}
      </ScrollView>

      {/* Confirmación cambio de estado */}
      <BottomSheet
        visible={!!confirmarEstado}
        onClose={() => setConfirmarEstado(null)}
        title={
          confirmarEstado?.estado === "retirado"
            ? "¿Retirar al alumno?"
            : confirmarEstado?.estado === "graduado"
              ? "¿Marcar como graduado?"
              : "¿Reactivar matrícula?"
        }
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
          El alumno pasará al estado &quot;
          {ESTADOS_MATRICULA[confirmarEstado?.estado]?.texto}&quot;.{" "}
          {confirmarEstado?.estado === "retirado"
            ? "Se conserva su historial y dejará de aparecer en las listas de la clase."
            : ""}
        </Text>
        <View style={{ gap: 10 }}>
          <Button
            label="CONFIRMAR"
            onPress={ejecutarCambioEstado}
            variant={
              confirmarEstado?.estado === "retirado" ? "destructive" : "primary"
            }
            fullWidth
          />
          <Button
            label="Cancelar"
            onPress={() => setConfirmarEstado(null)}
            variant="ghost"
            fullWidth
          />
        </View>
      </BottomSheet>

      {/* Selector de parentesco */}
      <BottomSheet
        visible={!!parentescoDe}
        onClose={() => setParentescoDe(null)}
        title={`Parentesco de ${parentescoDe?.full_name ?? ""}`}
        heightFraction={0.55}
      >
        <View style={{ gap: 6, paddingBottom: 16 }}>
          {PARENTESCOS.map((p) => (
            <Pressable
              key={p}
              onPress={() => aplicarParentesco(parentescoDe, p)}
              accessibilityRole="radio"
              style={({ pressed }) => [
                styles.parentescoOption(colors),
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  color: colors.textPrimary,
                  fontWeight: "600",
                  fontSize: 15,
                }}
              >
                {p}
              </Text>
              {parentescoDe?.relationship === p && (
                <Icon
                  name="checkmark.circle.fill"
                  size={20}
                  color={colors.primary}
                />
              )}
            </Pressable>
          ))}
        </View>
      </BottomSheet>

      {/* Confirmación disolver vínculo */}
      <BottomSheet
        visible={!!disolverA}
        onClose={() => setDisolverA(null)}
        title="¿Disolver vínculo?"
        heightFraction={0.4}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textSecondary,
            fontSize: 14,
            marginBottom: spacing.xl,
          }}
        >
          Se desvinculará a {disolverA?.full_name} del alumno. El apoderado se
          conserva para otros alumnos.
        </Text>
        <View style={{ gap: 10 }}>
          <Button
            label="DISOLVER"
            onPress={ejecutarDisolucion}
            variant="destructive"
            fullWidth
          />
          <Button
            label="Cancelar"
            onPress={() => setDisolverA(null)}
            variant="ghost"
            fullWidth
          />
        </View>
      </BottomSheet>

      {/* Confirmación eliminar alumno (solo admin) */}
      <BottomSheet
        visible={confirmarEliminar}
        onClose={() => setConfirmarEliminar(false)}
        title="¿Eliminar alumno?"
        heightFraction={0.42}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textSecondary,
            fontSize: 14,
            marginBottom: spacing.xl,
            lineHeight: 20,
          }}
        >
          Se eliminará definitivamente a{" "}
          <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
            {member.full_name || "este alumno"}
          </Text>{" "}
          junto con sus matrículas y vínculos de apoderados (los apoderados se
          conservan). Esta acción no se puede deshacer.
        </Text>
        <View style={{ gap: 10 }}>
          <Button
            label="ELIMINAR"
            onPress={ejecutarEliminacion}
            loading={eliminando}
            variant="destructive"
            fullWidth
          />
          <Button
            label="Cancelar"
            onPress={() => setConfirmarEliminar(false)}
            variant="ghost"
            fullWidth
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarHalo: {
    borderWidth: 3.5,
    borderColor: "#FFFFFF",
    borderRadius: 999,
    padding: 3.5,
  },
  editPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.22)",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginTop: 16,
  },
  editPillText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  miniChip: (colors) => ({
    backgroundColor: colors.surfaceVariant,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  }),
  miniChipText: (colors) => ({
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  }),
  miniChipDanger: (colors) => ({
    backgroundColor: colors.errorLight,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  }),
  miniChipDangerText: (colors) => ({
    color: colors.error,
    fontSize: 12,
    fontWeight: "700",
  }),
  contactRow: (colors) => ({
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 22,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  }),
  contactBtn: { alignItems: "center" },
  contactIcon: { padding: 15, borderRadius: 999, marginBottom: 8 },
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
  }),
  cardMargin: (spacing) => ({
    marginHorizontal: spacing.screen,
    marginTop: spacing.xl,
  }),
  dataRow: { paddingVertical: 7 },
  enrollmentRow: { paddingVertical: 12 },
  apoderadoRow: { paddingVertical: 12 },
  parentescoOption: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surfaceVariant,
    borderRadius: 14,
    borderCurve: "continuous",
    paddingVertical: 13,
    paddingHorizontal: 16,
  }),
});
