import React, { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, ActivityIndicator,
  Modal, TextInput, Alert, KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors } from "../../src/theme";
import { useAuth } from "../../src/AuthContext";

export default function GearDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [gear, setGear] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [qty, setQty] = useState("1");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.get(`/gears/${id}`);
        setGear(r.data);
      } finally { setLoading(false); }
    })();
  }, [id]);

  const placeOrder = async () => {
    if (!address || !phone) { Alert.alert("تنبيه", "أكمل العنوان والجوال"); return; }
    setSubmitting(true);
    try {
      await api.post("/orders", {
        gear_id: gear.id,
        quantity: parseInt(qty || "1", 10) || 1,
        address, phone,
      });
      setModal(false);
      Alert.alert("تم الطلب", "تم تسجيل طلبك بنجاح. سيتم التواصل معك.", [
        { text: "موافق", onPress: () => router.replace("/orders") },
      ]);
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر إنشاء الطلب");
    } finally { setSubmitting(false); }
  };

  if (loading || !gear) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}><ActivityIndicator color={colors.action} /></View>;
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.heroWrap}>
          {gear.image_base64 ? (
            <Image source={{ uri: gear.image_base64 }} style={styles.heroImg} />
          ) : (
            <View style={[styles.heroImg, { backgroundColor: colors.input }]} />
          )}
          <TouchableOpacity testID="gear-back" style={styles.backBtn} onPress={() => router.back()}>
            <MaterialCommunityIcons name="chevron-right" size={26} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.sheet}>
          <Text style={styles.cat}>{gear.category}</Text>
          <Text style={styles.name}>{gear.title}</Text>
          <Text style={styles.seller}>البائع: {gear.seller_name}</Text>
          <Text style={styles.price}>{gear.price.toFixed(0)} ر.س</Text>
          <Text style={styles.stock}>المخزون: {gear.stock} قطعة</Text>
          <Text style={styles.descTitle}>الوصف</Text>
          <Text style={styles.desc}>{gear.description}</Text>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          testID="gear-order-btn"
          style={styles.orderBtn}
          onPress={() => setModal(true)}
          activeOpacity={0.9}
        >
          <MaterialCommunityIcons name="cart-plus" size={22} color="#fff" />
          <Text style={styles.orderBtnText}>اطلب الكير</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalBg}>
          <View style={styles.modal}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>إتمام الطلب</Text>
            <Text style={styles.label}>الكمية</Text>
            <TextInput testID="order-qty" style={styles.input} value={qty} onChangeText={setQty} keyboardType="numeric" />
            <Text style={styles.label}>العنوان</Text>
            <TextInput testID="order-address" style={styles.input} value={address} onChangeText={setAddress} placeholder="المدينة، الحي، الشارع" placeholderTextColor={colors.placeholder} />
            <Text style={styles.label}>رقم الجوال</Text>
            <TextInput testID="order-phone" style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+9665xxxxxxxx" placeholderTextColor={colors.placeholder} />
            <TouchableOpacity testID="order-confirm" style={styles.confirm} onPress={placeOrder} disabled={submitting}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.orderBtnText}>تأكيد الطلب (الدفع عند الاستلام)</Text>}
            </TouchableOpacity>
            <TouchableOpacity testID="order-cancel" onPress={() => setModal(false)} style={{ alignItems: "center", marginTop: 12 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  heroWrap: { width: "100%", height: 320 },
  heroImg: { width: "100%", height: "100%" },
  backBtn: { position: "absolute", top: 12, right: 16, width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  sheet: { backgroundColor: "#fff", marginTop: -24, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  cat: { color: colors.silverMuted, textAlign: "right", letterSpacing: 1, textTransform: "uppercase", fontSize: 11 },
  name: { fontSize: 26, fontWeight: "900", color: colors.primary, textAlign: "right", marginTop: 6 },
  seller: { color: colors.textSecondary, textAlign: "right", marginTop: 6 },
  price: { fontSize: 28, color: colors.action, fontWeight: "900", textAlign: "right", marginTop: 16 },
  stock: { color: colors.success, textAlign: "right", marginTop: 4, fontWeight: "700" },
  descTitle: { fontSize: 16, color: colors.primary, fontWeight: "800", textAlign: "right", marginTop: 20 },
  desc: { color: colors.textSecondary, textAlign: "right", lineHeight: 24, marginTop: 8 },
  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: colors.border },
  orderBtn: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.action, paddingVertical: 16, borderRadius: 14 },
  orderBtnText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modal: { backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30 },
  handle: { width: 40, height: 4, backgroundColor: colors.border, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 22, fontWeight: "900", color: colors.primary, textAlign: "right", marginBottom: 10 },
  label: { color: colors.primary, fontWeight: "700", textAlign: "right", marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: colors.input, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, textAlign: "right", color: colors.primary },
  confirm: { backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 20 },
});
