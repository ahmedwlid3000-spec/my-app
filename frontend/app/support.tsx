import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";

export default function Support() {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!message.trim()) {
      Alert.alert("تنبيه", "اكتب مقترحك أو مشكلتك");
      return;
    }
    setLoading(true);
    try {
      await api.post("/support", { subject, message });
      Alert.alert("تم الإرسال ✅", "شكراً لتواصلك. بنرجعلك بأقرب وقت.", [
        { text: "موافق", onPress: () => router.back() },
      ]);
      setSubject("");
      setMessage("");
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر إرسال الرسالة");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="support-back" onPress={() => router.back()} style={styles.back}>
            <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
          </TouchableOpacity>

          <View style={styles.hero}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="headset" size={34} color={colors.silver} />
            </View>
            <Text style={styles.title}>تواصل مع الدعم الفني</Text>
            <Text style={styles.subtitle}>أرسل مقترحك أو مشكلتك، وبنجاوبك بأقرب وقت ممكن.</Text>
          </View>

          <Text style={styles.label}>عنوان الرسالة</Text>
          <TextInput
            testID="support-subject"
            style={styles.input}
            value={subject}
            onChangeText={setSubject}
            placeholder="مثال: اقتراح تحسين، مشكلة بتسجيل الدخول..."
            placeholderTextColor={colors.placeholder}
          />

          <Text style={styles.label}>رسالتك *</Text>
          <TextInput
            testID="support-message"
            style={[styles.input, styles.textarea]}
            value={message}
            onChangeText={setMessage}
            placeholder="اكتب رسالتك هنا..."
            placeholderTextColor={colors.placeholder}
            multiline
            numberOfLines={6}
          />

          <TouchableOpacity
            testID="support-submit"
            style={[styles.btn, loading && { opacity: 0.6 }]}
            onPress={submit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="send" size={18} color="#fff" />
                <Text style={styles.btnText}>إرسال الرسالة</Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.note}>
            <MaterialCommunityIcons name="lock-outline" size={16} color={colors.silverMuted} />
            <Text style={styles.noteText}>رسالتك خاصة وتصل مباشرة لمالك التطبيق فقط.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgAlt },
  back: { alignSelf: "flex-end", padding: 4 },
  hero: { alignItems: "center", marginVertical: 16 },
  iconCircle: {
    width: 72, height: 72, borderRadius: 20, backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center", marginBottom: 12,
  },
  title: { fontSize: 24, fontWeight: "900", color: colors.primary, textAlign: "center" },
  subtitle: { fontSize: 14, color: colors.textSecondary, textAlign: "center", marginTop: 6, paddingHorizontal: 12 },
  label: { color: colors.primary, fontSize: 14, fontWeight: "800", textAlign: "right", marginTop: 16, marginBottom: 6 },
  input: {
    backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: colors.primary, textAlign: "right", borderWidth: 1, borderColor: colors.border,
  },
  textarea: { minHeight: 140, textAlignVertical: "top" },
  btn: {
    flexDirection: "row-reverse", gap: 10,
    backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16,
    alignItems: "center", justifyContent: "center", marginTop: 24,
  },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  note: {
    flexDirection: "row-reverse", gap: 8, alignItems: "center",
    marginTop: 20, padding: 12, backgroundColor: "#fff",
    borderRadius: 12, borderWidth: 1, borderColor: colors.border,
  },
  noteText: { color: colors.silverMuted, fontSize: 13, flex: 1, textAlign: "right" },
});
