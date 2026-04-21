import React, { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, ActivityIndicator,
  TextInput, Alert, KeyboardAvoidingView, Platform, Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors } from "../../src/theme";
import { useAuth } from "../../src/AuthContext";

export default function MechanicDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [mech, setMech] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [gears, setGears] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [m, r, g] = await Promise.all([
        api.get(`/mechanics/${id}`),
        api.get(`/mechanics/${id}/reviews`),
        api.get(`/gears`, { params: { mechanic_id: id } }),
      ]);
      setMech(m.data);
      setReviews(r.data);
      setGears(g.data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const submitReview = async () => {
    if (!comment.trim()) { Alert.alert("تنبيه", "اكتب تعليقك"); return; }
    setSubmitting(true);
    try {
      await api.post(`/mechanics/${id}/reviews`, { rating, comment });
      setComment("");
      setRating(5);
      await load();
      Alert.alert("تم", "شكراً لتقييمك");
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر إرسال التقييم");
    } finally {
      setSubmitting(false);
    }
  };

  const openNavigation = () => {
    const lat = mech?.lat;
    const lng = mech?.lng;
    if (lat == null || lng == null) {
      Alert.alert("غير متوفر", "الفيتر ما ثبّت موقع الورشة بعد");
      return;
    }
    const label = encodeURIComponent(mech?.shop_name || "الورشة");
    const googleUrl = Platform.select({
      ios: `comgooglemaps://?daddr=${lat},${lng}&directionsmode=driving`,
      android: `google.navigation:q=${lat},${lng}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    }) as string;
    const googleWeb = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    const wazeUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes&q=${label}`;

    const openGoogle = async () => {
      try {
        const can = await Linking.canOpenURL(googleUrl);
        await Linking.openURL(can ? googleUrl : googleWeb);
      } catch {
        Linking.openURL(googleWeb);
      }
    };
    const openWaze = async () => {
      try {
        await Linking.openURL(wazeUrl);
      } catch {
        Alert.alert("خطأ", "ما قدرنا نفتح Waze");
      }
    };

    Alert.alert(
      "اتجه للورشة",
      "اختر التطبيق لفتح الاتجاهات",
      [
        { text: "Google Maps", onPress: openGoogle },
        { text: "Waze", onPress: openWaze },
        { text: "إلغاء", style: "cancel" },
      ],
      { cancelable: true }
    );
  };

  if (loading || !mech) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}><ActivityIndicator color={colors.action} /></View>;
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={styles.heroWrap}>
            {mech.avatar_base64 ? (
              <Image source={{ uri: mech.avatar_base64 }} style={styles.heroImg} />
            ) : (
              <View style={[styles.heroImg, { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }]}>
                <MaterialCommunityIcons name="wrench" size={64} color={colors.silver} />
              </View>
            )}
            <TouchableOpacity testID="mech-back" style={styles.backBtn} onPress={() => router.back()}>
              <MaterialCommunityIcons name="chevron-right" size={26} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.info}>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
              <Text style={styles.name}>{mech.shop_name}</Text>
              {mech.blue_verified && (
                <MaterialCommunityIcons name="check-decagram" size={22} color={colors.action} />
              )}
              {mech.certified && (
                <View style={{ flexDirection: "row-reverse", gap: 1, marginLeft: 4 }}>
                  <MaterialCommunityIcons name="star" size={16} color={colors.rating} />
                  <MaterialCommunityIcons name="star" size={16} color={colors.rating} />
                </View>
              )}
            </View>
            <Text style={styles.spec}>{mech.specialty}</Text>
            <View style={styles.meta}>
              <View style={styles.rating}>
                <MaterialCommunityIcons name="star" size={16} color={colors.rating} />
                <Text style={styles.ratingText}>{mech.rating.toFixed(1)} ({mech.reviews_count} تقييم)</Text>
              </View>
              <View style={styles.city}>
                <MaterialCommunityIcons name="map-marker" size={16} color={colors.silverMuted} />
                <Text style={styles.cityText}>{mech.city}</Text>
              </View>
            </View>

            {mech.bio ? <Text style={styles.bio}>{mech.bio}</Text> : null}
            {mech.address ? <Text style={styles.address}>العنوان: {mech.address}</Text> : null}
            {mech.lat != null && mech.lng != null ? (
              <View style={styles.locRow}>
                <MaterialCommunityIcons name="map-marker-check" size={16} color={colors.success} />
                <Text style={styles.locText}>الموقع مثبّت على الخريطة</Text>
              </View>
            ) : (
              <View style={styles.locRow}>
                <MaterialCommunityIcons name="map-marker-off" size={16} color={colors.silverMuted} />
                <Text style={[styles.locText, { color: colors.silverMuted }]}>الفيتر ما ثبّت الموقع بعد</Text>
              </View>
            )}

            <TouchableOpacity
              testID="mech-directions"
              style={styles.directionsBtn}
              onPress={openNavigation}
              disabled={mech.lat == null || mech.lng == null}
            >
              <MaterialCommunityIcons name="navigation-variant" size={20} color="#fff" />
              <Text style={styles.directionsText}>اتجه للورشة</Text>
            </TouchableOpacity>

            <View style={styles.ctaRow}>
              <TouchableOpacity testID="mech-call" style={[styles.cta, { backgroundColor: colors.action }]}>
                <MaterialCommunityIcons name="phone" size={20} color="#fff" />
                <Text style={styles.ctaText}>{mech.phone || "اتصال"}</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="mech-whatsapp" style={[styles.cta, { backgroundColor: "#25D366" }]}>
                <MaterialCommunityIcons name="whatsapp" size={20} color="#fff" />
                <Text style={styles.ctaText}>واتساب</Text>
              </TouchableOpacity>
            </View>
          </View>

          {gears.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>كيرات من هذه الورشة</Text>
              <ScrollView horizontal inverted showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
                {gears.map((g) => (
                  <TouchableOpacity key={g.id} style={styles.gearCard} onPress={() => router.push(`/gear/${g.id}`)}>
                    {g.image_base64 ? <Image source={{ uri: g.image_base64 }} style={styles.gearImg} /> : <View style={[styles.gearImg, { backgroundColor: colors.input }]} />}
                    <Text numberOfLines={1} style={styles.gearTitle}>{g.title}</Text>
                    <Text style={styles.gearPrice}>{g.price.toFixed(0)} ر.س</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>التقييمات ({reviews.length})</Text>
            {reviews.map((r) => (
              <View key={r.id} style={styles.review}>
                <View style={styles.reviewHead}>
                  <View style={styles.reviewStars}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <MaterialCommunityIcons key={i} name={i < r.rating ? "star" : "star-outline"} size={14} color={colors.rating} />
                    ))}
                  </View>
                  <Text style={styles.reviewName}>{r.user_name}</Text>
                </View>
                <Text style={styles.reviewComment}>{r.comment}</Text>
              </View>
            ))}
            {reviews.length === 0 && <Text style={styles.empty}>لا توجد تقييمات بعد</Text>}
          </View>

          {user?.role === "customer" && (
            <View style={[styles.section, { backgroundColor: colors.bgAlt, marginHorizontal: 16, borderRadius: 16, padding: 14 }]}>
              <Text style={styles.sectionTitle}>أضف تقييمك</Text>
              <View style={styles.starPick}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <TouchableOpacity key={i} testID={`rate-${i + 1}`} onPress={() => setRating(i + 1)}>
                    <MaterialCommunityIcons name={i < rating ? "star" : "star-outline"} size={30} color={colors.rating} />
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                testID="review-comment"
                style={styles.textarea}
                value={comment}
                onChangeText={setComment}
                placeholder="اكتب رأيك..."
                placeholderTextColor={colors.placeholder}
                multiline
                numberOfLines={3}
              />
              <TouchableOpacity testID="review-submit" style={styles.submit} onPress={submitReview} disabled={submitting}>
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>إرسال التقييم</Text>}
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  heroWrap: { width: "100%", height: 240, backgroundColor: colors.primary },
  heroImg: { width: "100%", height: "100%" },
  backBtn: { position: "absolute", top: 12, right: 16, width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  info: { padding: 20 },
  name: { fontSize: 26, fontWeight: "900", color: colors.primary, textAlign: "right" },
  spec: { fontSize: 15, color: colors.textSecondary, textAlign: "right", marginTop: 4 },
  meta: { flexDirection: "row-reverse", gap: 14, marginTop: 10 },
  rating: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
  ratingText: { color: colors.primary, fontWeight: "800", fontSize: 13 },
  city: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
  cityText: { color: colors.textSecondary, fontSize: 13 },
  bio: { color: colors.textSecondary, textAlign: "right", marginTop: 12, lineHeight: 22 },
  address: { color: colors.silverMuted, textAlign: "right", marginTop: 6, fontSize: 13 },
  ctaRow: { flexDirection: "row-reverse", gap: 10, marginTop: 16 },
  locRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: 10 },
  locText: { color: colors.success, fontWeight: "700", fontSize: 13 },
  directionsBtn: {
    flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 10,
    backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 14, marginTop: 12,
    borderWidth: 1, borderColor: colors.silver,
  },
  directionsText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  cta: { flex: 1, flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 14 },
  ctaText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  section: { marginTop: 18, paddingHorizontal: 4 },
  sectionTitle: { fontSize: 18, fontWeight: "900", color: colors.primary, textAlign: "right", paddingHorizontal: 16, marginBottom: 12 },
  gearCard: { width: 140, backgroundColor: "#fff", borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: colors.border, padding: 8 },
  gearImg: { width: "100%", aspectRatio: 1, borderRadius: 10 },
  gearTitle: { fontWeight: "800", color: colors.primary, textAlign: "right", marginTop: 6, fontSize: 13 },
  gearPrice: { color: colors.action, fontWeight: "900", textAlign: "right", marginTop: 2 },
  review: { backgroundColor: "#fff", marginHorizontal: 16, padding: 14, borderRadius: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  reviewHead: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  reviewStars: { flexDirection: "row-reverse", gap: 2 },
  reviewName: { fontWeight: "800", color: colors.primary },
  reviewComment: { color: colors.textSecondary, textAlign: "right", marginTop: 6 },
  empty: { textAlign: "center", color: colors.silverMuted, marginVertical: 12 },
  starPick: { flexDirection: "row-reverse", gap: 6, justifyContent: "center", marginVertical: 10 },
  textarea: { backgroundColor: "#fff", borderRadius: 12, padding: 12, textAlign: "right", minHeight: 80, textAlignVertical: "top", borderWidth: 1, borderColor: colors.border },
  submit: { backgroundColor: colors.action, borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 10 },
  submitText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
