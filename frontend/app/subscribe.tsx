import React, { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";

type Plan = "monthly" | "semi";

export default function Subscribe() {
  const router = useRouter();
  const [shop, setShop] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Plan>("semi");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get("/mechanics/me/shop");
      setShop(r.data);
      if (r.data?.subscription_plan) {
        setSelected(r.data.subscription_plan);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const submit = async () => {
    if (!shop) {
      Alert.alert("تنبيه", "لازم تسجّل الورشة أولاً");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/mechanics/subscribe", { plan: selected });
      Alert.alert(
        "تم استلام طلبك ✅",
        "بعد ما يتأكد المالك من وصول الدفع، راح يفعّلك بالعلامة الزرقاء.",
        [{ text: "موافق", onPress: () => router.back() }]
      );
      load();
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذّر إرسال الطلب");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}><ActivityIndicator color="#fff" /></View>;
  }

  const status = shop?.subscription_status;
  const currentPlan = shop?.subscription_plan;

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
          <Text style={styles.subtitle}>
            خلي ورشتك تتميّز بالعلامة الزرقاء وتكسب ثقة الزبون بسرعة أكثر
          </Text>
        </View>

        {/* Current status banner */}
        {shop?.blue_verified ? (
          <View style={[styles.statusBanner, { backgroundColor: "#065F46" }]}>
            <MaterialCommunityIcons name="check-decagram" size={22} color="#fff" />
            <Text style={styles.statusText}>
              ورشتك موثّقة بالعلامة الزرقاء{shop.subscription_expires_at ? ` · تنتهي ${new Date(shop.subscription_expires_at).toLocaleDateString("ar-IQ")}` : ""}
            </Text>
          </View>
        ) : status === "pending" ? (
          <View style={[styles.statusBanner, { backgroundColor: "#92400E" }]}>
            <MaterialCommunityIcons name="clock-outline" size={22} color="#fff" />
            <Text style={styles.statusText}>طلبك قيد مراجعة المالك · الباقة: {currentPlan === "semi" ? "6 أشهر" : "شهري"}</Text>
          </View>
        ) : status === "rejected" ? (
          <View style={[styles.statusBanner, { backgroundColor: colors.error }]}>
            <MaterialCommunityIcons name="close-circle-outline" size={22} color="#fff" />
            <Text style={styles.statusText}>الطلب السابق انرفض · جرّب تشترك مرة ثانية</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>اختر الباقة الي تناسبك</Text>

        {/* Plan: Monthly */}
        <PlanCard
          testID="plan-monthly"
          selected={selected === "monthly"}
          onPress={() => setSelected("monthly")}
          badge={null}
          title="الباقة الشهرية"
          price="$2"
          per="/ شهر"
          features={["تفعيل العلامة الزرقاء ٣٠ يوم", "ظهور مميّز بالقائمة", "إلغاء في أي وقت"]}
        />

        {/* Plan: 6 months */}
        <PlanCard
          testID="plan-semi"
          selected={selected === "semi"}
          onPress={() => setSelected("semi")}
          badge="الأوفر"
          title="باقة 6 أشهر"
          price="$10"
          per="/ كل 6 أشهر"
          saveText="توفير أكثر مع باقة 6 أشهر ($2 وفّرها)"
          features={["تفعيل العلامة الزرقاء ٦ شهور", "أولوية بالظهور فوق الفيترية", "شارة «الأوفر» خاصة بك"]}
        />

        <TouchableOpacity
          testID="sub-pay-btn"
          style={[styles.payBtn, submitting && { opacity: 0.6 }]}
          onPress={submit}
          disabled={submitting}
        >
          {submitting ? <ActivityIndicator color="#fff" /> : (
            <>
              <MaterialCommunityIcons name="credit-card-check-outline" size={20} color="#fff" />
              <Text style={styles.payBtnText}>دفع الرسوم وإرسال الطلب</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.note}>
          <MaterialCommunityIcons name="information-outline" size={16} color={colors.silver} />
          <Text style={styles.noteText}>
            الدفع يتم خارج التطبيق. بعد ما يوصل الدفع للمالك، بيفعّل العلامة الزرقاء على حسابك.
          </Text>
        </View>

        <View style={styles.freeBox}>
          <MaterialCommunityIcons name="star-check" size={22} color={colors.rating} />
          <View style={{ flex: 1 }}>
            <Text style={styles.freeTitle}>مجاني: نجمتين ⭐⭐ لحاملي الشهادة</Text>
            <Text style={styles.freeDesc}>إذا عندك شهادة رسمية بالميكانيكا، المالك راح يعطيك نجمتين مجاناً بدون اشتراك.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanCard(props: {
  testID: string; selected: boolean; onPress: () => void;
  badge: string | null; title: string; price: string; per: string;
  saveText?: string; features: string[];
}) {
  const { testID, selected, onPress, badge, title, price, per, saveText, features } = props;
  return (
    <TouchableOpacity
      testID={testID}
      style={[planStyles.card, selected && planStyles.cardSelected]}
      onPress={onPress}
      activeOpacity={0.92}
    >
      {badge && (
        <View style={planStyles.bestBadge}>
          <Text style={planStyles.bestText}>{badge}</Text>
        </View>
      )}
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
        {features.map((f, i) => (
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
  bestBadge: {
    position: "absolute", top: -10, left: 18,
    backgroundColor: colors.rating, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10,
  },
  bestText: { color: "#0A192F", fontWeight: "900", fontSize: 11 },
  head: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  title: { color: "#fff", fontSize: 18, fontWeight: "900", textAlign: "right" },
  priceRow: { flexDirection: "row-reverse", alignItems: "baseline", gap: 6, marginTop: 4 },
  price: { color: "#fff", fontSize: 28, fontWeight: "900" },
  per: { color: colors.silver, fontSize: 13, fontWeight: "700" },
  save: { color: "#FBBF24", fontSize: 12, fontWeight: "800", marginTop: 4, textAlign: "right" },
  radio: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.silver,
    alignItems: "center", justifyContent: "center",
  },
  radioSel: { backgroundColor: colors.action, borderColor: colors.action },
  features: { marginTop: 14, gap: 6 },
  featRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  featText: { color: colors.silver, fontSize: 13, flex: 1, textAlign: "right" },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  back: { alignSelf: "flex-end", padding: 12 },
  hero: { alignItems: "center", paddingHorizontal: 24, marginBottom: 20 },
  badgeCircle: {
    width: 88, height: 88, borderRadius: 28, backgroundColor: colors.action,
    alignItems: "center", justifyContent: "center", marginBottom: 14,
  },
  title: { color: "#fff", fontSize: 26, fontWeight: "900", textAlign: "center" },
  subtitle: { color: colors.silver, fontSize: 14, textAlign: "center", marginTop: 8, lineHeight: 22 },
  statusBanner: {
    flexDirection: "row-reverse", alignItems: "center", gap: 10,
    marginHorizontal: 20, padding: 14, borderRadius: 14, marginBottom: 16,
  },
  statusText: { color: "#fff", fontWeight: "800", flex: 1, textAlign: "right", fontSize: 13 },
  sectionTitle: { color: "#fff", fontSize: 15, fontWeight: "900", textAlign: "right", paddingHorizontal: 20, marginBottom: 10, marginTop: 4 },
  payBtn: {
    flexDirection: "row-reverse", gap: 10, alignItems: "center", justifyContent: "center",
    marginHorizontal: 20, marginTop: 12, backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16,
  },
  payBtnText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  note: {
    flexDirection: "row-reverse", alignItems: "center", gap: 8,
    marginHorizontal: 20, marginTop: 14, padding: 12,
    backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 12,
  },
  noteText: { color: colors.silver, fontSize: 12, flex: 1, textAlign: "right", lineHeight: 18 },
  freeBox: {
    flexDirection: "row-reverse", alignItems: "center", gap: 10,
    marginHorizontal: 20, marginTop: 14, padding: 14,
    backgroundColor: "rgba(245,158,11,0.15)", borderRadius: 14, borderWidth: 1, borderColor: "rgba(245,158,11,0.4)",
  },
  freeTitle: { color: "#fff", fontWeight: "900", fontSize: 14, textAlign: "right" },
  freeDesc: { color: colors.silver, fontSize: 12, textAlign: "right", marginTop: 4, lineHeight: 18 },
});
