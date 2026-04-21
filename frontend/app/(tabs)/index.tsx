import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../../src/AuthContext";
import { api } from "../../src/api";
import { colors } from "../../src/theme";

type Mechanic = {
  id: string;
  shop_name: string;
  specialty: string;
  city: string;
  avatar_base64: string;
  rating: number;
  reviews_count: number;
};
type Gear = { id: string; title: string; price: number; image_base64: string; category: string };

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [gears, setGears] = useState<Gear[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [m, g] = await Promise.all([api.get("/mechanics"), api.get("/gears")]);
      setMechanics(m.data);
      setGears(g.data);
    } catch (e) {
      // noop
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.action} />}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hi}>أهلاً، {user?.name}</Text>
            <Text style={styles.brand} testID="home-brand">GB عالم الثقة</Text>
          </View>
          <TouchableOpacity
            testID="home-logo-badge"
            style={styles.badge}
            onPress={() => router.push("/profile")}
          >
            <MaterialCommunityIcons name="shield-check" size={22} color={colors.silver} />
          </TouchableOpacity>
        </View>

        {/* Hero card */}
        <TouchableOpacity
          testID="home-hero"
          style={styles.hero}
          activeOpacity={0.9}
          onPress={() => router.push("/(tabs)/mechanics")}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>خدمة سريعة وموثوقة</Text>
            <Text style={styles.heroSub}>احجز ويّا أفضل فيتر يمّك</Text>
            <View style={styles.heroCta}>
              <Text style={styles.heroCtaText}>تصفّح الآن</Text>
              <MaterialCommunityIcons name="arrow-left" size={18} color="#fff" />
            </View>
          </View>
          <MaterialCommunityIcons name="car-wrench" size={78} color={colors.silver} style={{ opacity: 0.85 }} />
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator color={colors.action} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Top mechanics */}
            <View style={styles.sectionHead}>
              <TouchableOpacity onPress={() => router.push("/(tabs)/mechanics")}>
                <Text style={styles.seeAll}>عرض الكل</Text>
              </TouchableOpacity>
              <Text style={styles.sectionTitle}>أفضل الفيترية</Text>
            </View>
            <ScrollView horizontal inverted showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
              {mechanics.slice(0, 6).map((m) => (
                <TouchableOpacity
                  key={m.id}
                  testID={`home-mech-${m.id}`}
                  style={styles.mechCard}
                  onPress={() => router.push(`/mechanic/${m.id}`)}
                >
                  {m.avatar_base64 ? (
                    <Image source={{ uri: m.avatar_base64 }} style={styles.mechImg} />
                  ) : (
                    <View style={[styles.mechImg, { backgroundColor: colors.input, alignItems: "center", justifyContent: "center" }]}>
                      <MaterialCommunityIcons name="wrench" size={34} color={colors.silverMuted} />
                    </View>
                  )}
                  <Text numberOfLines={1} style={styles.mechName}>{m.shop_name}</Text>
                  <Text numberOfLines={1} style={styles.mechSpec}>{m.specialty}</Text>
                  <View style={styles.ratingRow}>
                    <Text style={styles.ratingText}>{m.rating.toFixed(1)}</Text>
                    <MaterialCommunityIcons name="star" size={14} color={colors.rating} />
                    <Text style={styles.reviewsText}>({m.reviews_count})</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Featured gears */}
            <View style={styles.sectionHead}>
              <TouchableOpacity onPress={() => router.push("/(tabs)/gears")}>
                <Text style={styles.seeAll}>عرض الكل</Text>
              </TouchableOpacity>
              <Text style={styles.sectionTitle}>كيرات مميزة</Text>
            </View>
            <View style={styles.grid}>
              {gears.slice(0, 4).map((g) => (
                <TouchableOpacity
                  key={g.id}
                  testID={`home-gear-${g.id}`}
                  style={styles.gearCard}
                  onPress={() => router.push(`/gear/${g.id}`)}
                >
                  {g.image_base64 ? (
                    <Image source={{ uri: g.image_base64 }} style={styles.gearImg} />
                  ) : (
                    <View style={[styles.gearImg, { backgroundColor: colors.input }]} />
                  )}
                  <View style={{ padding: 10 }}>
                    <Text numberOfLines={1} style={styles.gearTitle}>{g.title}</Text>
                    <Text style={styles.gearPrice}>{g.price.toFixed(0)} ر.س</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgAlt },
  header: { flexDirection: "row-reverse", alignItems: "center", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 12 },
  hi: { color: colors.textSecondary, fontSize: 13, textAlign: "right" },
  brand: { color: colors.primary, fontSize: 22, fontWeight: "900", textAlign: "right", marginTop: 2 },
  badge: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  hero: {
    backgroundColor: colors.primary, marginHorizontal: 20, marginTop: 12, padding: 22,
    borderRadius: 22, flexDirection: "row-reverse", alignItems: "center", gap: 10, overflow: "hidden",
  },
  heroTitle: { color: "#fff", fontSize: 22, fontWeight: "900", textAlign: "right" },
  heroSub: { color: colors.silver, marginTop: 6, textAlign: "right", fontSize: 13 },
  heroCta: { backgroundColor: colors.action, alignSelf: "flex-end", flexDirection: "row-reverse", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, marginTop: 14 },
  heroCtaText: { color: "#fff", fontWeight: "800" },
  sectionHead: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginTop: 28, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "900", color: colors.primary },
  seeAll: { color: colors.action, fontWeight: "700", fontSize: 13 },
  hScroll: { paddingHorizontal: 16, gap: 12, flexDirection: "row-reverse" },
  mechCard: { width: 160, backgroundColor: "#fff", borderRadius: 16, padding: 10, marginHorizontal: 4, borderWidth: 1, borderColor: colors.border },
  mechImg: { width: "100%", height: 100, borderRadius: 12, marginBottom: 8 },
  mechName: { fontSize: 14, fontWeight: "800", color: colors.primary, textAlign: "right" },
  mechSpec: { fontSize: 12, color: colors.textSecondary, textAlign: "right", marginTop: 2 },
  ratingRow: { flexDirection: "row-reverse", alignItems: "center", gap: 4, marginTop: 6 },
  ratingText: { fontWeight: "800", color: colors.primary, fontSize: 13 },
  reviewsText: { color: colors.silverMuted, fontSize: 11 },
  grid: { flexDirection: "row-reverse", flexWrap: "wrap", paddingHorizontal: 16, gap: 12 },
  gearCard: { width: "47%", backgroundColor: "#fff", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: colors.border, margin: 4 },
  gearImg: { width: "100%", aspectRatio: 1 },
  gearTitle: { fontSize: 14, fontWeight: "800", color: colors.primary, textAlign: "right" },
  gearPrice: { color: colors.action, fontWeight: "900", marginTop: 4, textAlign: "right", fontSize: 15 },
});
