import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
  ImageBackground,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../src/AuthContext";
import { colors } from "../src/theme";

const BG_URI =
  "https://customer-assets.emergentagent.com/job_trusted-garage-4/artifacts/6b5ovx69_WhatsApp%20Image%202026-04-21%20at%204.02.36%20PM.jpeg";

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !password) {
      Alert.alert("تنبيه", "يرجى إدخال البريد وكلمة المرور");
      return;
    }
    setLoading(true);
    try {
      const u = await login(email.trim(), password);
      if ((u as any).role === "admin") {
        router.replace("/admin");
      } else {
        router.replace("/(tabs)");
      }
    } catch (e: any) {
      const msg = e?.response?.data?.detail || "تعذّر تسجيل الدخول";
      Alert.alert("خطأ", typeof msg === "string" ? msg : "بيانات غير صحيحة");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground source={{ uri: BG_URI }} style={styles.bg} resizeMode="cover">
      <LinearGradient
        colors={["rgba(2,12,27,0.55)", "rgba(2,12,27,0.85)", "rgba(2,12,27,0.98)"]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <TouchableOpacity testID="login-back-btn" style={styles.back} onPress={() => router.back()}>
              <MaterialCommunityIcons name="chevron-right" size={28} color="#fff" />
            </TouchableOpacity>

            <View style={styles.brand}>
              <Text style={styles.brandLogo}>GB</Text>
              <Text style={styles.brandSub}>عالم الثقة</Text>
            </View>

            <Text style={styles.title}>مرحبًا بعودتك</Text>
            <Text style={styles.subtitle}>سجّل دخولك للمتابعة</Text>

            <View style={styles.card}>
              <Text style={styles.label}>البريد الإلكتروني</Text>
              <TextInput
                testID="login-email-input"
                style={styles.input}
                placeholder="name@example.com"
                placeholderTextColor={colors.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />

              <Text style={styles.label}>كلمة المرور</Text>
              <TextInput
                testID="login-password-input"
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={colors.placeholder}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              <TouchableOpacity
                testID="login-submit-btn"
                style={[styles.btn, loading && { opacity: 0.6 }]}
                onPress={submit}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>تسجيل الدخول</Text>}
              </TouchableOpacity>

              <TouchableOpacity testID="login-to-register" onPress={() => router.replace("/role")} style={{ marginTop: 14 }}>
                <Text style={styles.link}>ليس لدي حساب — إنشاء حساب</Text>
              </TouchableOpacity>

              <View style={styles.hint}>
                <Text style={styles.hintTitle}>حسابات تجريبية:</Text>
                <Text style={styles.hintText}>عميل: customer@demo.com / demo1234</Text>
                <Text style={styles.hintText}>فيتر: ahmed.mech@demo.com / demo1234</Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: colors.primary },
  scroll: { padding: 20, flexGrow: 1 },
  back: { alignSelf: "flex-end", padding: 4 },
  brand: { alignItems: "flex-end", marginTop: 4, marginBottom: 24 },
  brandLogo: { color: colors.silver, fontSize: 38, fontWeight: "900", letterSpacing: 2 },
  brandSub: { color: "#fff", fontSize: 15, fontWeight: "700", marginTop: 2 },
  title: { fontSize: 30, fontWeight: "900", color: "#fff", textAlign: "right" },
  subtitle: { fontSize: 14, color: "rgba(255,255,255,0.75)", textAlign: "right", marginTop: 6, marginBottom: 18 },
  card: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 20,
    padding: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(192,192,192,0.4)",
  },
  label: { color: colors.primary, fontSize: 14, fontWeight: "700", textAlign: "right", marginTop: 10 },
  input: {
    backgroundColor: colors.input, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 16, color: colors.primary, textAlign: "right",
  },
  btn: {
    backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16,
    alignItems: "center", marginTop: 20,
  },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  link: { color: colors.action, textAlign: "center", fontWeight: "700" },
  hint: { marginTop: 18, backgroundColor: colors.bgAlt, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.border },
  hintTitle: { color: colors.primary, fontWeight: "800", textAlign: "right", marginBottom: 6 },
  hintText: { color: colors.textSecondary, textAlign: "right", fontSize: 13, marginTop: 2 },
});
