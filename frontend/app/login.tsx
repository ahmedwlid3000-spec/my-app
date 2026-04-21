import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../src/AuthContext";
import { colors } from "../src/theme";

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
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e: any) {
      const msg = e?.response?.data?.detail || "تعذّر تسجيل الدخول";
      Alert.alert("خطأ", typeof msg === "string" ? msg : "بيانات غير صحيحة");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="login-back-btn" style={styles.back} onPress={() => router.back()}>
            <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
          </TouchableOpacity>

          <Text style={styles.title}>مرحبًا بعودتك</Text>
          <Text style={styles.subtitle}>سجّل دخولك للمتابعة</Text>

          <View style={styles.form}>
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

            <TouchableOpacity testID="login-to-register" onPress={() => router.replace("/role")} style={{ marginTop: 16 }}>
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
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 24, flexGrow: 1 },
  back: { alignSelf: "flex-end", padding: 4, marginBottom: 8 },
  title: { fontSize: 32, fontWeight: "900", color: colors.primary, textAlign: "right" },
  subtitle: { fontSize: 15, color: colors.textSecondary, textAlign: "right", marginTop: 8, marginBottom: 24 },
  form: { gap: 8 },
  label: { color: colors.primary, fontSize: 14, fontWeight: "700", textAlign: "right", marginTop: 12 },
  input: {
    backgroundColor: colors.input, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: colors.primary, textAlign: "right",
  },
  btn: {
    backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16,
    alignItems: "center", marginTop: 24,
  },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  link: { color: colors.action, textAlign: "center", fontWeight: "700" },
  hint: { marginTop: 24, backgroundColor: colors.bgAlt, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.border },
  hintTitle: { color: colors.primary, fontWeight: "800", textAlign: "right", marginBottom: 6 },
  hintText: { color: colors.textSecondary, textAlign: "right", fontSize: 13, marginTop: 2 },
});
