import { View, Text, StyleSheet } from "react-native";
import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { useTheme } from "../../theme/ThemeProvider";
import { getImageUrl } from "../../../services/supabase/storage";
import { Avatar } from "../ui/Avatar";
import { Badge } from "../ui/Badge";

export function HomePanel() {
  const { profile } = useAuth();
  const { colors } = useTheme();
  const [photoUrl, setPhotoUrl] = useState(null);

  useEffect(() => {
    let active = true;
    setPhotoUrl(null);
    if (!profile?.photo_url) return;
    getImageUrl(profile.photo_url).then((u) => {
      if (active) setPhotoUrl(u);
    });
    return () => {
      active = false;
    };
  }, [profile?.photo_url]);

  return (
    <View style={styles.card(colors)}>
      <Avatar uri={photoUrl} name={profile?.full_name} size={40} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={{
            fontSize: 14.5,
            fontWeight: "700",
            color: colors.textPrimary,
          }}
        >
          {profile?.full_name || "Validador"}
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{ fontSize: 12.5, color: colors.textSecondary, marginTop: 1 }}
        >
          {profile?.email || ""}
        </Text>
      </View>
      {profile?.role ? (
        <Badge label={profile.role} variant="info" size="sm" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceVariant,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  }),
});
