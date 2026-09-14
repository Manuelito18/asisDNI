import { Link, useRouter } from "expo-router";
import { View, Text } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { colorsForGender } from "../../theme/tokens";
import { usePhotoUrl } from "../../hooks/usePhotoUrl";
import { Avatar } from "./Avatar";
import { Badge } from "./Badge";
import { PressableItem } from "./PressableItem";
import { Icon } from "./Icon";

export function MemberCard({ member }) {
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const photoUrl = usePhotoUrl(member.photo_url);

  const calculateAge = (birthDate) => {
    if (!birthDate) return null;
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  const edad = calculateAge(member.birth_date);

  const cardBg =
    member.gender === "masculino" || member.gender === "femenino"
      ? colorsForGender(member.gender, colors).ring
      : colors.surface;

  const estadoColor =
    member.enrollment_status === "retirado"
      ? colors.error
      : member.enrollment_status === "graduado"
        ? colors.primaryDark
        : colors.success;

  return (
    <Link href={`/${member.id}`} asChild>
      <Link.Trigger>
        <PressableItem
          onPress={() => router.push(`/${member.id}`)}
          accessibilityLabel={`Miembro ${member.full_name}`}
          style={{ marginBottom: spacing.md }}
        >
          <View
            style={[
              {
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: spacing.card,
                borderRadius: 18,
                borderCurve: "continuous",
                backgroundColor: cardBg,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                flex: 1,
              }}
            >
              <Avatar
                uri={photoUrl}
                name={member.full_name}
                size={50}
                gender={member.gender}
                statusColor={estadoColor}
                statusLabel={
                  member.enrollment_status === "retirado"
                    ? "Retirado"
                    : member.enrollment_status === "graduado"
                      ? "Graduado"
                      : "Activo"
                }
              />
              <View style={{ flex: 1 }}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={{
                    fontSize: 15.5,
                    fontWeight: "700",
                    color: colors.textPrimary,
                  }}
                >
                  {member.full_name || "Sin nombre"}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    marginTop: 5,
                  }}
                >
                  <Badge
                    label={
                      member.enrollment_status === "retirado"
                        ? "Retirado"
                        : member.enrollment_status === "graduado"
                          ? "Graduado"
                          : "Activo"
                    }
                    variant={
                      member.enrollment_status === "retirado"
                        ? "error"
                        : member.enrollment_status === "graduado"
                          ? "info"
                          : "success"
                    }
                    size="sm"
                  />
                  {edad !== null && (
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        fontSize: 13,
                        color: colors.textSecondary,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {edad} años
                    </Text>
                  )}
                </View>
              </View>
            </View>
            <Icon name="chevron.right" size={16} color={colors.textTertiary} />
          </View>
        </PressableItem>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        <Link.MenuAction
          title="Ver perfil"
          icon="person.fill"
          onPress={() => router.push(`/${member.id}`)}
        />
      </Link.Menu>
    </Link>
  );
}
