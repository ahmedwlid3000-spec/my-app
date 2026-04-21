import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../src/theme";

export default function RoleSelection() {
  const router = useRouter();

  const pick = (role: "customer" | "mechanic") => {
    router.push({ pathname: "/register", params: { role } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <TouchableOpacity testID="role-back-btn" style={styles.back} onPress={() => router.back()}>
        <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.title}>من أنت؟</Text>
        <Text style={styles.subtitle}>اختر نوع الحساب للمتابعة</Text>
      </View>

      <View style={styles.cards}>
        <TouchableOpacity
          testID="role-customer-card"
          style={styles.card}
          activeOpacity={0.9}
          onPress={() => pick("customer")}
        >
          <View style={[styles.iconWrap, { backgroundColor: "#E6F0FF" }]}>
            <MaterialCommunityIcons name="car" size={40} color={colors.action} />
          </View>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle}>أنا عميل</Text>
            <Text style={styles.cardDesc}>أدور فيتر موثوق أو كيرات أصلية</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          testID="role-mechanic-card"
          style={[styles.card, styles.cardDark]}
          activeOpacity={0.9}
          onPress={() => pick("mechanic")}
        >
          <View style={[styles.iconWrap, { backgroundColor: "rgba(255,255,255,0.12)" }]}>
            <MaterialCommunityIcons name="wrench" size={40} color={colors.silver} />
          </View>
          <View style={styles.cardText}>
            <Text style={[styles.cardTitle, { color: "#fff" }]}>أنا فيتر</Text>
            <Text style={[styles.cardDesc, { color: colors.silver }]}>أقدّم خدمات أو أبيع كيرات</Text>
          </View>
        </TouchableOpacity>
      </View>

      <TouchableOpacity testID="role-login-link" onPress={() => router.push("/login")} style={styles.loginLink}>
        <Text style={styles.loginLinkText}>لدي حساب — تسجيل الدخول</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24 },
  back: { alignSelf: "flex-end", padding: 8, marginTop: 8 },
  header: { marginTop: 24, marginBottom: 32 },
  title: { fontSize: 34, fontWeight: "900", color: colors.primary, textAlign: "right" },
  subtitle: { fontSize: 16, color: colors.textSecondary, textAlign: "right", marginTop: 8 },
  cards: { gap: 16 },
  card: {
    backgroundColor: colors.bgAlt,
    borderRadius: 20,
    padding: 20,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardDark: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  iconWrap: { width: 72, height: 72, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 20, fontWeight: "800", color: colors.primary, textAlign: "right" },
  cardDesc: { fontSize: 14, color: colors.textSecondary, textAlign: "right", marginTop: 4 },
  loginLink: { alignSelf: "center", marginTop: 32, padding: 12 },
  loginLinkText: { color: colors.action, fontWeight: "700", fontSize: 15 },
});
