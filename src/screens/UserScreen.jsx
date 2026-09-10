import { View, Text, ScrollView, StyleSheet, Switch } from "react-native";
import logger from "../utils/logger";
import { useState } from "react";
import { Link } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { useTheme } from "../theme/ThemeProvider";
import { updateProfile } from "../../services/api/subaseQuerrys/usersQueries";
import { uploadToBucket } from "../../services/supabase/storage";
import { usePhotoUrl } from "../hooks/usePhotoUrl";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Icon } from "../components/ui/Icon";
import { PressableItem } from "../components/ui/PressableItem";
import { BottomSheet } from "../components/ui/BottomSheet";
import { useToast } from "../components/ui/Toast";
import { triggerHaptic, HAPTIC } from "../utils/haptics";
import { useImagePicker } from "../hooks/useImagePicker";

export function UserScreen() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const toast = useToast();
  const { colors, spacing, typography, isDark, toggleTheme } = useTheme();
  const { pickImage: openImagePicker, pickerSheet } = useImagePicker();

  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(profile?.full_name || "");
  const [telefono, setTelefono] = useState(profile?.phone || "");
  const [guardando, setGuardando] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const photoUrl = usePhotoUrl(profile?.photo_url);

  // Sincroniza el formulario cuando el perfil cambia (llega de la sesión o
  // tras refreshProfile): ajuste en render recomendado por React, equivalente
  // al efecto de sincronización pero sin cascada de renders.
  const [perfilSincronizado, setPerfilSincronizado] = useState(profile);
  if (perfilSincronizado !== profile) {
    setPerfilSincronizado(profile);
    setNombre(profile?.full_name || "");
    setTelefono(profile?.phone || "");
  }

  const pickImage = async () => {
    const uri = await openImagePicker({ allowsEditing: true, aspect: [1, 1] });
    if (!uri || !session) return;
    try {
      const url = await uploadToBucket("avatars", session.user.id, uri);
      if (url) {
        await updateProfile(session.user.id, { photo_url: url });
        await refreshProfile();
        toast.success("Foto de perfil actualizada.");
      } else {
        toast.error("No se pudo subir la foto.");
      }
    } catch (e) {
      logger.error("Error subiendo foto:", e);
      toast.error("No se pudo subir la foto.");
    }
  };

  const guardarPerfil = async () => {
    if (!session) return;
    try {
      setGuardando(true);
      await updateProfile(session.user.id, {
        full_name: nombre.trim(),
        phone: telefono.trim(),
      });
      await refreshProfile();
      setEditando(false);
      toast.success("Perfil actualizado.");
    } catch (error) {
      toast.error(error.message || "No se pudo actualizar el perfil.");
    } finally {
      setGuardando(false);
    }
  };

  const confirmarLogout = async () => {
    setLogoutVisible(false);
    try {
      await signOut();
    } catch (error) {
      toast.error(error.message || "No se pudo cerrar sesión.");
    }
  };

  const infoRows = [
    {
      icon: "person.fill",
      label: "Nombre Completo",
      value: profile?.full_name,
    },
    { icon: "envelope", label: "Correo electrónico", value: profile?.email },
    { icon: "phone.fill", label: "Teléfono", value: profile?.phone },
    {
      icon: "shield.fill",
      label: "Rol",
      value: profile?.role,
      capitalize: true,
    },
  ];

  const esAdmin = profile?.role === "admin";
  const enlacesAdmin = [
    {
      href: "/nuevoUsuario",
      icon: "person.badge.plus",
      label: "Nuevo usuario",
    },
    {
      href: "/gestionUsuarios",
      icon: "person.2.fill",
      label: "Gestión de usuarios",
    },
    {
      href: "/nuevoPeriodo",
      icon: "calendar",
      label: "Nuevo periodo lectivo",
    },
    { href: "/auditoria", icon: "doc.text", label: "Registro de auditoría" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl + 4,
          paddingTop: spacing.xxxl - 8,
          paddingBottom: 48,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ alignItems: "center", marginBottom: spacing.xl }}>
          <View style={{ position: "relative" }}>
            <Avatar uri={photoUrl} name={profile?.full_name} size={116} />
            <PressableItem
              onPress={pickImage}
              haptic={HAPTIC.light}
              scaleTo={0.88}
              accessibilityLabel="Cambiar foto de perfil"
              contentStyle={styles.cameraFab(colors)}
            >
              <Icon name="camera.fill" size={15} color={colors.onPrimary} />
            </PressableItem>
          </View>

          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontSize: 23,
              fontWeight: "800",
              color: colors.textPrimary,
              marginTop: spacing.lg,
              letterSpacing: -0.3,
            }}
          >
            {profile?.full_name || "Cargando..."}
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              ...typography.bodyLarge,
              color: colors.textSecondary,
              marginTop: 2,
            }}
          >
            {profile?.role ? `Rol: ${profile.role}` : "Miembro del equipo"}
          </Text>

          {!editando && (
            <Button
              label="Editar Perfil"
              leftIcon="pencil"
              onPress={() => setEditando(true)}
              style={{ marginTop: spacing.xl }}
            />
          )}
        </View>

        {editando && (
          <View style={[styles.card(colors), { marginBottom: spacing.xl }]}>
            <Text maxFontSizeMultiplier={1.3} style={styles.cardTitle(colors)}>
              Editar información
            </Text>
            <Input
              label="Nombre Completo"
              value={nombre}
              onChangeText={setNombre}
              leftIcon="person.fill"
            />
            <Input
              label="Teléfono"
              value={telefono}
              onChangeText={setTelefono}
              keyboardType="phone-pad"
              leftIcon="phone.fill"
            />
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Button
                label="GUARDAR"
                onPress={guardarPerfil}
                loading={guardando}
                fullWidth
              />
              <Button
                label="CANCELAR"
                onPress={() => setEditando(false)}
                variant="ghost"
              />
            </View>
          </View>
        )}

        <View style={[styles.card(colors), { marginBottom: spacing.xl }]}>
          <Text maxFontSizeMultiplier={1.3} style={styles.cardTitle(colors)}>
            Información Personal
          </Text>
          <View style={{ gap: spacing.lg }}>
            {infoRows.map((row) => (
              <View
                key={row.label}
                style={{ flexDirection: "row", alignItems: "flex-start" }}
              >
                <Icon name={row.icon} size={20} color={colors.textTertiary} />
                <View style={{ marginLeft: 14, flex: 1 }}>
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={{
                      ...typography.bodySmall,
                      color: colors.textTertiary,
                    }}
                  >
                    {row.label}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={1.3}
                    selectable
                    numberOfLines={1}
                    style={[
                      styles.infoValue(colors),
                      row.capitalize && { textTransform: "capitalize" },
                    ]}
                  >
                    {row.value || "—"}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View
          style={[
            styles.card(colors),
            styles.rowBetween,
            { marginBottom: spacing.xl },
          ]}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flex: 1,
              marginRight: 12,
            }}
          >
            <Icon name="moon.fill" size={20} color={colors.primary} />
            <View style={{ marginLeft: 14, flex: 1 }}>
              <Text maxFontSizeMultiplier={1.3} style={styles.rowTitle(colors)}>
                Modo oscuro
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ ...typography.bodySmall, color: colors.textTertiary }}
              >
                Cambia entre tema claro y oscuro
              </Text>
            </View>
          </View>
          <Switch
            value={isDark}
            onValueChange={() => {
              triggerHaptic(HAPTIC.selection);
              toggleTheme();
            }}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor="#FFFFFF"
            accessibilityRole="switch"
            accessibilityLabel="Modo oscuro"
          />
        </View>

        {esAdmin && (
          <View style={[styles.card(colors), { marginBottom: spacing.xl }]}>
            <Text maxFontSizeMultiplier={1.3} style={styles.cardTitle(colors)}>
              Administración
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                ...typography.bodySmall,
                color: colors.textTertiary,
                marginBottom: 12,
              }}
            >
              Gestión del departamento y trazabilidad
            </Text>
            <View style={{ gap: 10 }}>
              {enlacesAdmin.map((item) => (
                <Link key={item.href} href={item.href} asChild>
                  <PressableItem
                    accessibilityRole="link"
                    accessibilityLabel={item.label}
                    contentStyle={styles.adminRow(colors)}
                  >
                    <View style={styles.adminIcon(colors)}>
                      <Icon
                        name={item.icon}
                        size={17}
                        color={colors.primaryDark}
                      />
                    </View>
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={{
                        color: colors.textPrimary,
                        fontWeight: "700",
                        fontSize: 13.5,
                        flex: 1,
                      }}
                    >
                      {item.label}
                    </Text>
                    <Icon
                      name="chevron.right"
                      size={15}
                      color={colors.textTertiary}
                    />
                  </PressableItem>
                </Link>
              ))}
            </View>
          </View>
        )}

        <Button
          label="Cerrar Sesión"
          leftIcon="power"
          variant="outline"
          onPress={() => {
            triggerHaptic(HAPTIC.medium);
            setLogoutVisible(true);
          }}
          fullWidth
        />

        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            textAlign: "center",
            color: colors.textTertiary,
            fontSize: 12.5,
            marginTop: spacing.xl,
          }}
        >
          Versión 1.0.0 • AsistDNI Cloud
        </Text>
      </ScrollView>

      <BottomSheet
        visible={logoutVisible}
        onClose={() => setLogoutVisible(false)}
        title="¿Cerrar sesión?"
        heightFraction={0.35}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            ...typography.body,
            color: colors.textSecondary,
            marginBottom: spacing.xl,
          }}
        >
          Tendrás que ingresar tus credenciales nuevamente para volver a la
          aplicación.
        </Text>
        <View style={{ gap: 10 }}>
          <Button
            label="SÍ, CERRAR SESIÓN"
            onPress={confirmarLogout}
            variant="destructive"
            fullWidth
          />
          <Button
            label="Cancelar"
            onPress={() => setLogoutVisible(false)}
            variant="ghost"
            fullWidth
          />
        </View>
      </BottomSheet>
      {pickerSheet}
    </View>
  );
}

const styles = StyleSheet.create({
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
  }),
  cardTitle: (colors) => ({
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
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
    borderColor: colors.background,
  }),
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowTitle: (colors) => ({
    fontSize: 15,
    fontWeight: "600",
    color: colors.textPrimary,
  }),
  infoValue: (colors) => ({
    color: colors.textPrimary,
    fontWeight: "500",
    fontSize: 15,
    marginTop: 1,
  }),
  adminRow: (colors) => ({
    backgroundColor: colors.surfaceVariant,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    borderRadius: 14,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
  }),
  adminIcon: (colors) => ({
    backgroundColor: colors.primaryLight,
    padding: 9,
    borderRadius: 999,
    marginRight: 12,
  }),
});
