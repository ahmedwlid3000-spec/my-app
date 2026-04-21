import React, { useEffect } from "react";
import { View, Text, StyleSheet, ImageBackground, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../src/AuthContext";
import { colors } from "../src/theme";

export default function Onboarding() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      if ((user as any).role === "admin") {
        router.replace("/admin");
      } else {
        router.replace("/(tabs)");
      }
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.action} size="large" />
      </View>
    );
  }

  return (
    <ImageBackground
      source={{ uri: "https://customer-assets.emergentagent.com/job_trusted-garage-4/artifacts/6b5ovx69_WhatsApp%20Image%202026-04-21%20at%204.02.36%20PM.jpeg" }}
      style={styles.bg}
      resizeMode="cover"
    >
      <LinearGradient
        colors={["rgba(2,12,27,0.2)", "rgba(2,12,27,0.7)", "rgba(2,12,27,0.98)"]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.topBrand}>
          <Text style={styles.logo} testID="app-logo">GB</Text>
          <Text style={styles.logoSub}>عالم الثقة</Text>
        </View>
        <View style={styles.bottom}>
          <Text style={styles.title}>سيارتك والكيرات{"\n"}بين إيديك</Text>
          <Text style={styles.subtitle}>
            دز على أفضل الفيترية واشتري كيرات أصلية بثقة.
          </Text>
          <TouchableOpacity
            testID="onboarding-customer-btn"
            style={styles.cta}
            onPress={() => router.push({ pathname: "/register", params: { role: "customer" } })}
            activeOpacity={0.9}
          >
            <Text style={styles.ctaText}>دخول عادي</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="onboarding-mechanic-btn"
            style={styles.ctaSecondary}
            onPress={() => router.push({ pathname: "/register", params: { role: "mechanic" } })}
            activeOpacity={0.9}
          >
            <Text style={styles.ctaSecondaryText}>دخول فيتر فقط</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="onboarding-login-link" onPress={() => router.push("/login")}>
            <Text style={styles.secondaryLink}>عندي حساب — تسجيل الدخول</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  bg: { flex: 1, backgroundColor: colors.primary },
  safe: { flex: 1, justifyContent: "space-between", paddingHorizontal: 24, paddingVertical: 24 },
  topBrand: { alignItems: "flex-end" },
  logo: { color: colors.silver, fontSize: 48, fontWeight: "900", letterSpacing: 2 },
  logoSub: { color: "#fff", fontSize: 18, fontWeight: "700", marginTop: 2 },
  bottom: { gap: 16 },
  title: { color: "#fff", fontSize: 34, fontWeight: "900", lineHeight: 44, textAlign: "right" },
  subtitle: { color: "rgba(255,255,255,0.75)", fontSize: 16, textAlign: "right", lineHeight: 24 },
  cta: {
    backgroundColor: colors.action,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 12,
    shadowColor: colors.action,
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 8,
  },
  ctaText: { color: "#fff", fontSize: 18, fontWeight: "800" },
  ctaSecondary: {
    backgroundColor: "transparent",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.silver,
  },
  ctaSecondaryText: { color: colors.silver, fontSize: 18, fontWeight: "800" },
  secondaryLink: { color: colors.silver, textAlign: "center", fontSize: 15, marginTop: 8, fontWeight: "600" },
});
