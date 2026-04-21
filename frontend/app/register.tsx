import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../src/AuthContext";
import { colors } from "../src/theme";

export default function Register() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const initialRole = params.role === "mechanic" ? "mechanic" : "customer";
  const [role, setRole] = useState<"customer" | "mechanic">(initialRole);
  const { register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name || !email || !password) {
      Alert.alert("تنبيه", "يرجى تعبئة جميع الحقول المطلوبة");
      return;
    }
    if (password.length < 6) {
      Alert.alert("تنبيه", "كلمة المرور يجب أن تكون 6 أحرف على الأقل");
      return;
    }
    setLoading(true);
    try {
      await register({ name, email: email.trim(), password, role, phone });
      router.replace("/(tabs)");
    } catch (e: any) {
      const msg = e?.response?.data?.detail || "تعذّر إنشاء الحساب";
      Alert.alert("خطأ", typeof msg === "string" ? msg : "حدث خطأ أثناء التسجيل");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="register-back-btn" style={styles.back} onPress={() => router.back()}>
            <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
          </TouchableOpacity>

          <Text style={styles.title}>إنشاء حساب جديد</Text>
          <Text style={styles.subtitle}>أكمل بياناتك للانضمام إلى عالم الثقة</Text>

          <View style={styles.rolePicker}>
            <TouchableOpacity
              testID="role-pick-customer"
              style={[styles.roleBtn, role === "customer" && styles.roleBtnActive]}
              onPress={() => setRole("customer")}
            >
              <MaterialCommunityIcons name="car" size={20} color={role === "customer" ? "#fff" : colors.primary} />
              <Text style={[styles.roleText, role === "customer" && { color: "#fff" }]}>عميل</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="role-pick-mechanic"
              style={[styles.roleBtn, role === "mechanic" && styles.roleBtnActive]}
              onPress={() => setRole("mechanic")}
            >
              <MaterialCommunityIcons name="wrench" size={20} color={role === "mechanic" ? "#fff" : colors.primary} />
              <Text style={[styles.roleText, role === "mechanic" && { color: "#fff" }]}>فيتر</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>الاسم الكامل</Text>
          <TextInput testID="register-name-input" style={styles.input} value={name} onChangeText={setName} placeholder="مثال: محمد أحمد" placeholderTextColor={colors.placeholder} />

          <Text style={styles.label}>البريد الإلكتروني</Text>
          <TextInput testID="register-email-input" style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="name@example.com" placeholderTextColor={colors.placeholder} />

          <Text style={styles.label}>رقم الجوال (اختياري)</Text>
          <TextInput testID="register-phone-input" style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+9665xxxxxxxx" placeholderTextColor={colors.placeholder} />

          <Text style={styles.label}>كلمة المرور</Text>
          <TextInput testID="register-password-input" style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="6 أحرف على الأقل" placeholderTextColor={colors.placeholder} />

          <TouchableOpacity
            testID="register-submit-btn"
            style={[styles.btn, loading && { opacity: 0.6 }]}
            onPress={submit}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>إنشاء الحساب</Text>}
          </TouchableOpacity>

          <TouchableOpacity testID="register-to-login" onPress={() => router.replace("/login")} style={{ marginTop: 16 }}>
            <Text style={styles.link}>لدي حساب — تسجيل الدخول</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 24, flexGrow: 1 },
  back: { alignSelf: "flex-end", padding: 4 },
  title: { fontSize: 28, fontWeight: "900", color: colors.primary, textAlign: "right", marginTop: 8 },
  subtitle: { fontSize: 14, color: colors.textSecondary, textAlign: "right", marginTop: 6, marginBottom: 20 },
  rolePicker: { flexDirection: "row-reverse", gap: 8, backgroundColor: colors.input, padding: 6, borderRadius: 14, marginBottom: 12 },
  roleBtn: { flex: 1, flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 10 },
  roleBtnActive: { backgroundColor: colors.primary },
  roleText: { color: colors.primary, fontWeight: "800" },
  label: { color: colors.primary, fontSize: 14, fontWeight: "700", textAlign: "right", marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: colors.input, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: colors.primary, textAlign: "right" },
  btn: { backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 24 },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  link: { color: colors.action, textAlign: "center", fontWeight: "700" },
});
