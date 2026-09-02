// src/screens/GestionUsuariosScreen.jsx
import { View, Text, ScrollView, TextInput, StyleSheet } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "../lib/motion";
import { useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { mensajeAmigable } from "../utils/errores";
import { getUsers } from "../../services/api/subaseQuerrys/membersQueries";
import { updateAdminUser } from "../../services/api/subaseQuerrys/usersQueries";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Avatar } from "../components/ui/Avatar";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { BottomSheet } from "../components/ui/BottomSheet";
import { useToast } from "../components/ui/Toast";

const ROL_LABEL = {
  admin: "Administrador",
  pastor: "Pastor",
  tesorero: "Tesorero",
  maestro: "Maestro",
  asistente: "Asistente",
};

export function GestionUsuariosScreen() {
  const { profile: miPerfil } = useAuth();
  const toast = useToast();
  const { colors, spacing } = useTheme();

  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(null);
  const [nombreEdit, setNombreEdit] = useState("");
  const [procesando, setProcesando] = useState(null);
  const [confirmarEstado, setConfirmarEstado] = useState(null);

  const esAdmin = miPerfil?.role === "admin";

  useFocusEffect(
    useCallback(() => {
      async function cargar() {
        try {
          setLoading(true);
          const data = await getUsers();
          setUsuarios(data || []);
        } catch (error) {
          toast.error(
            mensajeAmigable(error, "No se pudieron cargar los usuarios."),
          );
        } finally {
          setLoading(false);
        }
      }
      if (esAdmin) cargar();
    }, [esAdmin, toast]),
  );

  const empezarEdicion = (u) => {
    setEditando(u.id);
    setNombreEdit(u.full_name);
  };

  const guardarNombre = async (u) => {
    if (!nombreEdit.trim() || nombreEdit.trim() === u.full_name) {
      setEditando(null);
      return;
    }
    try {
      setProcesando(u.id);
      const data = await updateAdminUser(u.id, {
        full_name: nombreEdit.trim(),
      });
      setUsuarios((prev) =>
        prev.map((x) =>
          x.id === u.id ? { ...x, full_name: data.full_name } : x,
        ),
      );
      setEditando(null);
      toast.success("Nombre actualizado.");
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo actualizar el nombre."));
    } finally {
      setProcesando(null);
    }
  };

  const alternarEstado = (u) => {
    setConfirmarEstado(u);
  };

  const ejecutarCambioEstado = async () => {
    const u = confirmarEstado;
    if (!u) return;
    setConfirmarEstado(null);
    try {
      setProcesando(u.id);
      const data = await updateAdminUser(u.id, { is_active: !u.is_active });
      setUsuarios((prev) =>
        prev.map((x) =>
          x.id === u.id ? { ...x, is_active: data.is_active } : x,
        ),
      );
      toast.success(
        data.is_active ? "Cuenta activada." : "Cuenta desactivada.",
      );
    } catch (error) {
      toast.error(
        mensajeAmigable(error, "No se pudo cambiar el estado de la cuenta."),
      );
    } finally {
      setProcesando(null);
    }
  };

  if (!esAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <EmptyState
          icon="lock.fill"
          title="Acceso restringido"
          description="Solo el administrador puede gestionar cuentas."
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: spacing.screen,
          paddingTop: spacing.lg,
          paddingBottom: 40,
        }}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 24,
            fontWeight: "800",
            color: colors.textPrimary,
            letterSpacing: -0.4,
          }}
        >
          Gestión de Usuarios
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textSecondary,
            fontSize: 13.5,
            marginBottom: spacing.lg,
          }}
        >
          Edita nombres y activa/desactiva cuentas. El servidor evita
          desactivarte a ti mismo o al último administrador.
        </Text>

        {loading ? (
          <>
            <SkeletonCard avatar lines={0} />
            <SkeletonCard avatar lines={0} />
            <SkeletonCard avatar lines={0} />
          </>
        ) : usuarios.length === 0 ? (
          <EmptyState
            icon="person.2.fill"
            title="Sin usuarios"
            description="No hay usuarios registrados."
          />
        ) : (
          usuarios.map((u, i) => {
            const esMiCuenta = u.id === miPerfil?.id;
            return (
              <Animated.View
                key={u.id}
                entering={FadeInDown.duration(240).delay(Math.min(i * 40, 400))}
                layout={LinearTransition.springify().damping(22)}
              >
                <View
                  style={[styles.card(colors), { marginBottom: spacing.md }]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <Avatar name={u.full_name} size={44} />
                    <View style={{ flex: 1 }}>
                      {editando === u.id ? (
                        <TextInput
                          value={nombreEdit}
                          onChangeText={setNombreEdit}
                          autoFocus
                          maxFontSizeMultiplier={1.3}
                          style={styles.editInput(colors)}
                        />
                      ) : (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            maxFontSizeMultiplier={1.3}
                            style={{
                              fontWeight: "700",
                              color: colors.textPrimary,
                              fontSize: 15.5,
                              flexShrink: 1,
                            }}
                          >
                            {u.full_name}
                            {esMiCuenta && " (tú)"}
                          </Text>
                          <Badge
                            label={u.is_active ? "Activo" : "Inactivo"}
                            variant={u.is_active ? "success" : "neutral"}
                            size="sm"
                            dot
                          />
                        </View>
                      )}
                      <Text
                        maxFontSizeMultiplier={1.3}
                        numberOfLines={1}
                        style={{
                          color: colors.textSecondary,
                          fontSize: 12.5,
                          marginTop: 2,
                        }}
                      >
                        {u.email || "—"} · {ROL_LABEL[u.role] || u.role}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
                    {editando === u.id ? (
                      <>
                        <Button
                          label="GUARDAR"
                          onPress={() => guardarNombre(u)}
                          loading={procesando === u.id}
                          size="sm"
                          fullWidth
                        />
                        <Button
                          label="CANCELAR"
                          onPress={() => setEditando(null)}
                          variant="ghost"
                          size="sm"
                        />
                      </>
                    ) : (
                      <>
                        <Button
                          label="EDITAR NOMBRE"
                          onPress={() => empezarEdicion(u)}
                          disabled={procesando === u.id}
                          variant="secondary"
                          size="sm"
                          fullWidth
                        />
                        <Button
                          label={u.is_active ? "DESACTIVAR" : "ACTIVAR"}
                          onPress={() => alternarEstado(u)}
                          disabled={procesando === u.id || esMiCuenta}
                          variant={u.is_active ? "outline" : "primary"}
                          size="sm"
                          fullWidth
                        />
                      </>
                    )}
                  </View>
                </View>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      <BottomSheet
        visible={!!confirmarEstado}
        onClose={() => setConfirmarEstado(null)}
        title={
          confirmarEstado?.is_active
            ? `¿Desactivar a ${confirmarEstado?.full_name}?`
            : `¿Activar a ${confirmarEstado?.full_name}?`
        }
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
          {confirmarEstado?.is_active
            ? "Perderá el acceso de inmediato pero su historial se preserva."
            : "Recuperará el acceso con sus permisos anteriores."}
        </Text>
        <View style={{ gap: 10 }}>
          <Button
            label={
              confirmarEstado?.is_active
                ? "DESACTIVAR CUENTA"
                : "ACTIVAR CUENTA"
            }
            onPress={ejecutarCambioEstado}
            variant={confirmarEstado?.is_active ? "destructive" : "primary"}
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  }),
  editInput: (colors) => ({
    backgroundColor: colors.surfaceVariant,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    fontWeight: "600",
    color: colors.textPrimary,
  }),
});
