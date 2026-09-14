import { View, Text } from "react-native";
import { Link, useRouter } from "expo-router";
import { Icon } from "./Icon";
import { Badge } from "./Badge";
import { PressableItem } from "./PressableItem";
import { useTheme } from "../../theme/ThemeProvider";

export function CardClase({ clase, yaTomo }) {
  const router = useRouter();
  const { colors, elevation } = useTheme();

  return (
    <Link href={{ pathname: "/asis", params: { claseId: clase.id } }} asChild>
      <Link.Trigger>
        <PressableItem
          onPress={() =>
            router.push({ pathname: "/asis", params: { claseId: clase.id } })
          }
          accessibilityLabel={`Clase ${clase.name}, maestro ${clase.main_teacher_name}`}
          style={{ marginBottom: 12 }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderRadius: 18,
              borderCurve: "continuous",
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              boxShadow: elevation.level1,
            }}
          >
            <View
              style={{
                backgroundColor: colors.primaryLight,
                padding: 12,
                borderRadius: 14,
                marginRight: 12,
              }}
            >
              <Icon name="person.2.fill" size={26} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                numberOfLines={1}
                style={{
                  fontSize: 15.5,
                  fontWeight: "700",
                  color: colors.textPrimary,
                }}
              >
                {clase.name || "Sin nombre"}
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  color: colors.textSecondary,
                  fontSize: 13,
                  marginTop: 2,
                }}
              >
                {clase.main_teacher_name || "Sin maestro asignado"}
              </Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <Badge
                label={yaTomo ? "Completado" : "Pendiente"}
                variant={yaTomo ? "success" : "warning"}
                size="sm"
                dot
                animated={!yaTomo}
                style={{ marginBottom: 6 }}
              />
              <Icon
                name="chevron.right"
                size={20}
                color={colors.textTertiary}
              />
            </View>
          </View>
        </PressableItem>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        <Link.MenuAction
          title="Tomar asistencia"
          icon="checkmark.circle"
          onPress={() =>
            router.push({ pathname: "/asis", params: { claseId: clase.id } })
          }
        />
        <Link.MenuAction
          title="Ver auditoría"
          icon="doc.text"
          onPress={() =>
            router.push({
              pathname: "/auditoria",
              params: { claseId: clase.id },
            })
          }
        />
      </Link.Menu>
    </Link>
  );
}
