import React, { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert,
  Image, TextInput, Clipboard as RNClipboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api } from "../src/api";
import { colors } from "../src/theme";

type Plan = "monthly" | "semi";

export default function Subscribe() {
  const router = useRouter();
  const [shop, setShop] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Plan>("semi");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [info, setInfo] = useState<any>({ zaincash_number: "07700000000" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, i] = await Promise.all([
        api.get("/mechanics/me/shop"),
        api.get("/payments/info"),
      ]);
      setShop(s.data);
      if (i.data) setInfo(i.data);
      if (s.data?.subscription_plan) setSelected(s.data.subscription_plan);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const pickReceipt = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("إذن مرفوض", "سمح لنا بالوصول للصور"); return; }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      base64: true,
      quality: 0.5,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      setReceipt(`data:image/jpeg;base64,${res.assets[0].base64}`);
    }
  };

  const copyNumber = () => {
    try {
      (RNClipboard as any).setString?.(info.zaincash_number);
      Alert.alert("تم النسخ ✓", info.zaincash_number);
    } catch {}
  };

  const submit = async () => {
    if (!shop) { Alert.alert("تنبيه", "لازم تسجّل الورشة أولاً"); return; }
    if (!receipt) {
      Alert.alert("مطلوب", "يجب إرفاق وصل التحويل (زين كاش) قبل إرسال الطلب");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/mechanics/subscribe", { plan: selected, receipt_base64: receipt, note });
      Alert.alert("تم ✅", "استلمنا طلبك والإيصال. بعد ما نتأكد من التحويل، بنفعّل العلامة الزرقاء ونوصلك تنبيه.", [
        { text: "موافق", onPress: () => router.back() },
      ]);
      load();
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذّر إرسال الطلب");
    } finally { setSubmitting(false); }
  };

  if (loading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}><ActivityIndicator color="#fff" /></View>;

  const status = shop?.subscription_status;
  const price = selected === "monthly" ? "$2" : "$10";

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <TouchableOpacity testID="sub-back" onPress={() => router.back()} style={styles.back}>
          <MaterialCommunityIcons name="chevron-right" size={28} color="#fff" />
        </TouchableOpacity>

        <View style={styles.hero}>
          <View style={styles.badgeCircle}>
            <MaterialCommunityIcons name="check-decagram" size={48} color="#fff" />
          </View>
          <Text style={styles.title}>اشترك بالعلامة الزرقاء</Text>
          <Text style={styles.subtitle}>خلي ورشتك تتميّز وتكسب ثقة الزبون بسرعة أكبر</Text>
        </View>

        {shop?.blue_verified ? (
          <View style={[styles.statusBanner, { backgroundColor: "#065F46" }]}>
            <MaterialCommunityIcons name="check-decagram" size={22} color="#fff" />
            <Text style={styles.statusText}>
              حسابك موثّق{shop.subscription_expires_at ? ` · تنتهي ${new Date(shop.subscription_expires_at).toLocaleDateString("ar-IQ")}` : ""}
            </Text>
          </View>
        ) : status === "pending" ? (
          <View style={[styles.statusBanner, { backgroundColor: "#92400E" }]}>
            <MaterialCommunityIcons name="clock-outline" size={22} color="#fff" />
            <Text style={styles.statusText}>طلبك قيد المراجعة · {shop?.subscription_plan === "semi" ? "6 أشهر" : "شهري"}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>اختر الباقة</Text>

        <PlanCard testID="plan-monthly" selected={selected === "monthly"} onPress={() => setSelected("monthly")}
          title="الباقة الشهرية" price="$2" per="/ شهر" badge={null}
          features={["تفعيل العلامة الزرقاء ٣٠ يوم", "ظهور مميّز بالقائمة", "إلغاء في أي وقت"]} />

        <PlanCard testID="plan-semi" selected={selected === "semi"} onPress={() => setSelected("semi")}
          title="باقة 6 أشهر" price="$10" per="/ 6 أشهر" badge="الأوفر" saveText="توفير $2 مع باقة 6 أشهر"
          features={["تفعيل العلامة الزرقاء ٦ شهور", "أولوية ظهور أعلى", "شارة «الأوفر» خاصة بك"]} />

        {/* Manual Payment Instructions */}
        <View style={styles.payBox}>
          <View style={styles.payHead}>
            <MaterialCommunityIcons name="cellphone-arrow-down" size={22} color="#fff" />
            <Text style={styles.payTitle}>طريقة الدفع — زين كاش</Text>
          </View>
          <Text style={styles.payInstr}>
            للتفعيل، يرجى إرسال المبلغ ({price}) عبر <Text style={{ fontWeight: "900" }}>زين كاش</Text> إلى الرقم
            التالي، وأرفق صورة وصل التحويل في الأسفل:
          </Text>
          <TouchableOpacity testID="copy-zain-number" style={styles.numberRow} onPress={copyNumber}>
            <MaterialCommunityIcons name="content-copy" size={18} color={colors.action} />
            <Text style={styles.numberText}>{info.zaincash_number}</Text>
          </TouchableOpacity>
          <Text style={styles.payHint}>اضغط على الرقم لنسخه</Text>
        </View>

        {/* Receipt upload */}
        <Text style={styles.label}>إرفاق وصل التحويل *</Text>
        <TouchableOpacity testID="pick-receipt" style={styles.receiptPick} onPress={pickReceipt}>
          {receipt ? (
            <Image source={{ uri: receipt }} style={styles.receiptImg} />
          ) : (
            <View style={styles.receiptPlaceholder}>
              <MaterialCommunityIcons name="camera-plus" size={36} color={colors.silver} />
              <Text style={styles.receiptText}>اضغط لاختيار صورة الوصل</Text>
            </View>
          )}
        </TouchableOpacity>
        {receipt && (
          <TouchableOpacity testID="clear-receipt" onPress={() => setReceipt("")} style={styles.clearBtn}>
            <MaterialCommunityIcons name="close" size={14} color={colors.error} />
            <Text style={styles.clearText}>إزالة الصورة</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.label}>ملاحظة (اختياري)</Text>
        <TextInput
          testID="sub-note"
          style={styles.noteInput}
          value={note}
          onChangeText={setNote}
          placeholder="مثال: وقت التحويل، اسم المرسل..."
          placeholderTextColor={colors.placeholder}
          multiline
        />

        <TouchableOpacity testID="sub-pay-btn" style={[styles.sendBtn, submitting && { opacity: 0.6 }]} onPress={submit} disabled={submitting}>
          {submitting ? <ActivityIndicator color="#fff" /> : (
            <>
              <MaterialCommunityIcons name="send-check" size={20} color="#fff" />
              <Text style={styles.sendBtnText}>إرسال الطلب للتفعيل</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.freeBox}>
          <MaterialCommunityIcons name="star-check" size={22} color={colors.rating} />
          <View style={{ flex: 1 }}>
            <Text style={styles.freeTitle}>مجاني: نجمتين ⭐⭐ لحاملي الشهادة</Text>
            <Text style={styles.freeDesc}>إذا عندك شهادة رسمية، المالك راح يعطيك نجمتين مجاناً بدون اشتراك.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanCard(props: any) {
  const { testID, selected, onPress, badge, title, price, per, saveText, features } = props;
  return (
    <TouchableOpacity testID={testID} style={[planStyles.card, selected && planStyles.cardSelected]} onPress={onPress} activeOpacity={0.92}>
      {badge && <View style={planStyles.bestBadge}><Text style={planStyles.bestText}>{badge}</Text></View>}
      <View style={planStyles.head}>
        <View style={{ flex: 1 }}>
          <Text style={planStyles.title}>{title}</Text>
          <View style={planStyles.priceRow}>
            <Text style={planStyles.price}>{price}</Text>
            <Text style={planStyles.per}>{per}</Text>
          </View>
          {saveText ? <Text style={planStyles.save}>{saveText}</Text> : null}
        </View>
        <View style={[planStyles.radio, selected && planStyles.radioSel]}>
          {selected && <MaterialCommunityIcons name="check" size={16} color="#fff" />}
        </View>
      </View>
      <View style={planStyles.features}>
        {features.map((f: string, i: number) => (
          <View key={i} style={planStyles.featRow}>
            <MaterialCommunityIcons name="check-circle" size={16} color={colors.action} />
            <Text style={planStyles.featText}>{f}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

const planStyles = StyleSheet.create({
  card: {
    marginHorizontal: 20, marginBottom: 12, padding: 18, borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 2, borderColor: "rgba(192,192,192,0.3)",
  },
  cardSelected: { borderColor: colors.action, backgroundColor: "rgba(0,102,255,0.15)" },
  bestBadge: { position: "absolute", top: -10, left: 18, backgroundColor: colors.rating, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  bestText: { color: "#0A192F", fontWeight: "900", fontSize: 11 },
  head: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  title: { color: "#fff", fontSize: 18, fontWeight: "900", textAlign: "right" },
  priceRow: { flexDirection: "row-reverse", alignItems: "baseline", gap: 6, marginTop: 4 },
  price: { color: "#fff", fontSize: 28, fontWeight: "900" },
  per: { color: colors.silver, fontSize: 13, fontWeight: "700" },
  save: { color: "#FBBF24", fontSize: 12, fontWeight: "800", marginTop: 4, textAlign: "right" },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.silver, alignItems: "center", justifyContent: "center" },
  radioSel: { backgroundColor: colors.action, borderColor: colors.action },
  features: { marginTop: 14, gap: 6 },
  featRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  featText: { color: colors.silver, fontSize: 13, flex: 1, textAlign: "right" },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  back: { alignSelf: "flex-end", padding: 12 },
  hero: { alignItems: "center", paddingHorizontal: 24, marginBottom: 20 },
  badgeCircle: { width: 88, height: 88, borderRadius: 28, backgroundColor: colors.action, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  title: { color: "#fff", fontSize: 26, fontWeight: "900", textAlign: "center" },
  subtitle: { color: colors.silver, fontSize: 14, textAlign: "center", marginTop: 8, lineHeight: 22 },
  statusBanner: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginHorizontal: 20, padding: 14, borderRadius: 14, marginBottom: 16 },
  statusText: { color: "#fff", fontWeight: "800", flex: 1, textAlign: "right", fontSize: 13 },
  sectionTitle: { color: "#fff", fontSize: 15, fontWeight: "900", textAlign: "right", paddingHorizontal: 20, marginBottom: 10, marginTop: 4 },

  payBox: { marginHorizontal: 20, marginTop: 16, padding: 14, borderRadius: 14, backgroundColor: "rgba(0,102,255,0.12)", borderWidth: 1, borderColor: colors.action },
  payHead: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  payTitle: { color: "#fff", fontWeight: "900", fontSize: 15, textAlign: "right" },
  payInstr: { color: colors.silver, fontSize: 13, lineHeight: 22, marginTop: 8, textAlign: "right" },
  numberRow: {
    flexDirection: "row-reverse", alignItems: "center", gap: 10,
    backgroundColor: "#fff", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, marginTop: 10,
  },
  numberText: { flex: 1, color: colors.primary, fontSize: 22, fontWeight: "900", textAlign: "center", letterSpacing: 2 },
  payHint: { color: colors.silverMuted, fontSize: 11, textAlign: "right", marginTop: 6 },

  label: { color: "#fff", fontWeight: "900", marginHorizontal: 20, marginTop: 16, marginBottom: 8, textAlign: "right" },
  receiptPick: { marginHorizontal: 20, borderRadius: 14, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 2, borderStyle: "dashed", borderColor: colors.silver },
  receiptPlaceholder: { padding: 30, alignItems: "center", gap: 8 },
  receiptText: { color: colors.silver, fontSize: 13, fontWeight: "700" },
  receiptImg: { width: "100%", height: 220, backgroundColor: "#fff" },
  clearBtn: { flexDirection: "row-reverse", alignItems: "center", gap: 4, alignSelf: "flex-end", marginHorizontal: 20, marginTop: 6 },
  clearText: { color: colors.error, fontSize: 12, fontWeight: "700" },

  noteInput: {
    marginHorizontal: 20, backgroundColor: "rgba(255,255,255,0.1)",
    color: "#fff", borderRadius: 12, padding: 12, textAlign: "right", minHeight: 70, textAlignVertical: "top",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.15)",
  },

  sendBtn: { flexDirection: "row-reverse", gap: 10, alignItems: "center", justifyContent: "center", marginHorizontal: 20, marginTop: 20, backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16 },
  sendBtnText: { color: "#fff", fontWeight: "900", fontSize: 16 },

  freeBox: {
    flexDirection: "row-reverse", alignItems: "center", gap: 10,
    marginHorizontal: 20, marginTop: 14, padding: 14,
    backgroundColor: "rgba(245,158,11,0.15)", borderRadius: 14, borderWidth: 1, borderColor: "rgba(245,158,11,0.4)",
  },
  freeTitle: { color: "#fff", fontWeight: "900", fontSize: 14, textAlign: "right" },
  freeDesc: { color: colors.silver, fontSize: 12, textAlign: "right", marginTop: 4, lineHeight: 18 },
});
