import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../../src/AuthContext";
import { api } from "../../src/api";
import { colors } from "../../src/theme";

export default function Profile() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [unread, setUnread] = useState(0);

  useFocusEffect(useCallback(() => {
    (async () => {
      try {
        const r = await api.get("/notifications/unread-count");
        setUnread(r.data?.count || 0);
      } catch {}
    })();
  }, []));

  const confirmLogout = () => {
    Alert.alert("تسجيل الخروج", "هل تريد فعلاً تسجيل الخروج؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "خروج",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/");
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <MaterialCommunityIcons
            name={user?.role === "mechanic" ? "wrench" : "account"}
            size={40}
            color={colors.silver}
          />
        </View>
        <Text style={styles.name} testID="profile-name">{user?.name}</Text>
        <Text style={styles.role}>{user?.role === "mechanic" ? "حساب فيتر" : "حساب عميل"}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <View style={styles.list}>
        <TouchableOpacity testID="profile-notifications-btn" style={styles.row} onPress={() => router.push("/notifications")}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.silverMuted} />
          <View style={{ flex: 1, flexDirection: "row-reverse", alignItems: "center", gap: 8 }}>
            <Text style={styles.rowText}>تنبيهات</Text>
            {unread > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unread > 99 ? "99+" : String(unread)}</Text>
              </View>
            )}
          </View>
          <MaterialCommunityIcons name="bell-ring" size={22} color={colors.action} />
        </TouchableOpacity>

        <TouchableOpacity testID="profile-orders-btn" style={styles.row} onPress={() => router.push("/orders")}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.silverMuted} />
          <Text style={styles.rowText}>طلباتي</Text>
          <MaterialCommunityIcons name="package-variant" size={22} color={colors.action} />
        </TouchableOpacity>

        {user?.role === "mechanic" && (
          <TouchableOpacity testID="profile-dashboard-btn" style={styles.row} onPress={() => router.push("/dashboard")}>
            <MaterialCommunityIcons name="chevron-left" size={22} color={colors.silverMuted} />
            <Text style={styles.rowText}>لوحة ورشتي</Text>
            <MaterialCommunityIcons name="store" size={22} color={colors.action} />
          </TouchableOpacity>
        )}

        <TouchableOpacity testID="profile-support-btn" style={styles.row} onPress={() => router.push("/support")}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.silverMuted} />
          <Text style={styles.rowText}>تواصل مع الدعم الفني</Text>
          <MaterialCommunityIcons name="headset" size={22} color={colors.action} />
        </TouchableOpacity>

        <TouchableOpacity testID="profile-logout-btn" style={[styles.row, styles.danger]} onPress={confirmLogout}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.error} />
          <Text style={[styles.rowText, { color: colors.error }]}>تسجيل الخروج</Text>
          <MaterialCommunityIcons name="logout" size={22} color={colors.error} />
        </TouchableOpacity>
      </View>

      <Text style={styles.footer}>GB عالم الثقة © 2026</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgAlt },
  hero: {
    backgroundColor: colors.primary, margin: 20, padding: 24, borderRadius: 22, alignItems: "center",
  },
  avatar: {
    width: 88, height: 88, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center", justifyContent: "center", marginBottom: 12,
  },
  name: { color: "#fff", fontSize: 22, fontWeight: "900" },
  role: { color: colors.silver, marginTop: 4, fontWeight: "700" },
  email: { color: "rgba(255,255,255,0.6)", marginTop: 6, fontSize: 13 },
  list: { marginHorizontal: 20, gap: 10 },
  row: {
    flexDirection: "row-reverse", alignItems: "center", gap: 12,
    backgroundColor: "#fff", padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border,
  },
  rowText: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.primary, textAlign: "right" },
  badge: { backgroundColor: colors.error, minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  danger: { borderColor: "#FEE2E2" },
  footer: { textAlign: "center", color: colors.silverMuted, marginTop: 24 },
});
