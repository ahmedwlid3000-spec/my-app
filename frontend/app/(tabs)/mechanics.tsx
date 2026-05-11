import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Image, TextInput,
  ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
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
  lat?: number | null;
  lng?: number | null;
  blue_verified?: boolean;
  certified?: boolean;
};

type SortMode = "rating" | "nearest";

// Haversine formula — distance in km
function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(km: number) {
  if (km < 1) return `${Math.round(km * 1000)} م`;
  if (km < 10) return `${km.toFixed(1)} كم`;
  return `${Math.round(km)} كم`;
}

export default function Mechanics() {
  const router = useRouter();
  const [items, setItems] = useState<Mechanic[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [sortMode, setSortMode] = useState<SortMode>("rating");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);

  const load = useCallback(async (search?: string) => {
    setLoading(true);
    try {
      const r = await api.get("/mechanics", { params: search ? { q: search } : {} });
      setItems(r.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const enableLocation = async () => {
    setLocLoading(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("إذن مرفوض", "لازم تفعّل خدمة الموقع حتى نحددلك أقرب فيتر");
        setLocLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      setSortMode("nearest");
      Alert.alert("تم ✅", "تم تفعيل الموقع. راح نعرضلك أقرب فيتر إلك.");
    } catch (e: any) {
      Alert.alert("خطأ", "تعذّر جلب موقعك");
    } finally {
      setLocLoading(false);
    }
  };

  // Compute the sorted+distanced list
  const sorted = useMemo(() => {
    const withDist = items.map((m) => {
      let dist: number | null = null;
      if (coords && m.lat != null && m.lng != null) {
        dist = distanceKm(coords.lat, coords.lng, m.lat, m.lng);
      }
      return { ...m, _distance: dist };
    });

    if (sortMode === "nearest" && coords) {
      return [...withDist].sort((a, b) => {
        const da = a._distance ?? Number.POSITIVE_INFINITY;
        const db = b._distance ?? Number.POSITIVE_INFINITY;
        return da - db;
      });
    }
    // default: rating desc
    return [...withDist].sort((a, b) => b.rating - a.rating);
  }, [items, sortMode, coords]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>الفيترية</Text>
        <Text style={styles.sub}>اختر ورشة موثوقة يمّك</Text>
      </View>

      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.silverMuted} />
        <TextInput
          testID="mechanics-search-input"
          style={styles.searchInput}
          placeholder="ابحث باسم الورشة أو التخصص"
          placeholderTextColor={colors.placeholder}
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => load(q)}
          returnKeyType="search"
        />
      </View>

      {/* Sort toggle */}
      <View style={styles.sortWrap}>
        <View style={styles.sortRow}>
          <TouchableOpacity
            testID="sort-rating"
            style={[styles.sortBtn, sortMode === "rating" && styles.sortBtnActive]}
            onPress={() => setSortMode("rating")}
          >
            <MaterialCommunityIcons
              name="star"
              size={16}
              color={sortMode === "rating" ? "#fff" : colors.primary}
            />
            <Text style={[styles.sortText, sortMode === "rating" && { color: "#fff" }]}>
              أفضل تقييم
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="sort-nearest"
            style={[styles.sortBtn, sortMode === "nearest" && styles.sortBtnActive]}
            onPress={() => {
              if (!coords) {
                enableLocation();
              } else {
                setSortMode("nearest");
              }
            }}
          >
            <MaterialCommunityIcons
              name="map-marker-distance"
              size={16}
              color={sortMode === "nearest" ? "#fff" : colors.primary}
            />
            <Text style={[styles.sortText, sortMode === "nearest" && { color: "#fff" }]}>
              أقرب فيتر لك
            </Text>
          </TouchableOpacity>
        </View>

        {!coords ? (
          <TouchableOpacity
            testID="enable-location-btn"
            style={styles.locateBtn}
            onPress={enableLocation}
            disabled={locLoading}
          >
            {locLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="crosshairs-gps" size={18} color="#fff" />
                <Text style={styles.locateText}>تفعيل الموقع</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.locActive}>
            <MaterialCommunityIcons name="map-marker-check" size={16} color={colors.success} />
            <Text style={styles.locActiveText}>الموقع مفعّل — يعرض الأقرب إليك</Text>
            <TouchableOpacity onPress={() => { setCoords(null); setSortMode("rating"); }}>
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.silverMuted} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.action} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ListEmptyComponent={<Text style={styles.empty}>لا توجد نتائج</Text>}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              testID={`mech-row-${item.id}`}
              style={styles.card}
              onPress={() => router.push(`/mechanic/${item.id}`)}
              activeOpacity={0.85}
            >
              {sortMode === "nearest" && coords && index < 3 && item._distance != null && (
                <View style={[styles.badge, index === 0 && styles.badgeTop]}>
                  <Text style={styles.badgeText}>{index === 0 ? "الأقرب" : `#${index + 1}`}</Text>
                </View>
              )}
              {item.avatar_base64 ? (
                <Image source={{ uri: item.avatar_base64 }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: colors.input, alignItems: "center", justifyContent: "center" }]}>
                  <MaterialCommunityIcons name="wrench" size={28} color={colors.silverMuted} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 4 }}>
                  <Text style={styles.name}>{item.shop_name}</Text>
                  {item.blue_verified && (
                    <MaterialCommunityIcons name="check-decagram" size={16} color={colors.action} />
                  )}
                  {item.certified && (
                    <View style={{ flexDirection: "row-reverse" }}>
                      <MaterialCommunityIcons name="star" size={12} color={colors.rating} />
                      <MaterialCommunityIcons name="star" size={12} color={colors.rating} />
                    </View>
                  )}
                </View>
                <Text style={styles.spec}>{item.specialty}</Text>
                <View style={styles.metaRow}>
                  <View style={styles.rating}>
                    <MaterialCommunityIcons name="star" size={14} color={colors.rating} />
                    <Text style={styles.ratingText}>{item.rating.toFixed(1)} ({item.reviews_count})</Text>
                  </View>
                  <View style={styles.city}>
                    <MaterialCommunityIcons name="map-marker" size={14} color={colors.silverMuted} />
                    <Text style={styles.cityText}>{item.city}</Text>
                  </View>
                  {item._distance != null && (
                    <View style={styles.distChip}>
                      <MaterialCommunityIcons name="navigation-variant" size={12} color={colors.action} />
                      <Text style={styles.distText}>{formatDistance(item._distance)}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgAlt },
  header: { paddingHorizontal: 20, paddingTop: 14 },
  title: { fontSize: 28, fontWeight: "900", color: colors.primary, textAlign: "right" },
  sub: { color: colors.textSecondary, textAlign: "right", marginTop: 4 },
  searchWrap: {
    flexDirection: "row-reverse", alignItems: "center", gap: 8,
    backgroundColor: "#fff", marginHorizontal: 20, marginTop: 14, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.primary, textAlign: "right" },

  sortWrap: { paddingHorizontal: 20, marginTop: 12, gap: 10 },
  sortRow: { flexDirection: "row-reverse", gap: 8, backgroundColor: colors.input, padding: 5, borderRadius: 14 },
  sortBtn: {
    flex: 1, flexDirection: "row-reverse", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 10, borderRadius: 10,
  },
  sortBtnActive: { backgroundColor: colors.primary },
  sortText: { color: colors.primary, fontWeight: "800", fontSize: 13 },
  locateBtn: {
    flexDirection: "row-reverse", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: colors.action, paddingVertical: 12, borderRadius: 12,
  },
  locateText: { color: "#fff", fontWeight: "900", fontSize: 14 },
  locActive: {
    flexDirection: "row-reverse", alignItems: "center", gap: 8,
    backgroundColor: "#D1FAE5", borderWidth: 1, borderColor: "#A7F3D0",
    paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12,
  },
  locActiveText: { color: "#065F46", fontWeight: "700", fontSize: 13, flex: 1, textAlign: "right" },

  card: {
    backgroundColor: "#fff", borderRadius: 18, padding: 14, marginBottom: 12,
    flexDirection: "row-reverse", gap: 14, alignItems: "center", borderWidth: 1, borderColor: colors.border,
    position: "relative",
  },
  badge: {
    position: "absolute", top: -6, left: 12, backgroundColor: colors.silver,
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, zIndex: 2,
  },
  badgeTop: { backgroundColor: colors.action },
  badgeText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  avatar: { width: 72, height: 72, borderRadius: 16 },
  name: { fontSize: 16, fontWeight: "900", color: colors.primary, textAlign: "right" },
  spec: { color: colors.textSecondary, textAlign: "right", marginTop: 2, fontSize: 13 },
  metaRow: { flexDirection: "row-reverse", gap: 10, marginTop: 8, alignItems: "center", flexWrap: "wrap" },
  rating: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
  ratingText: { color: colors.primary, fontWeight: "700", fontSize: 12 },
  city: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
  cityText: { color: colors.textSecondary, fontSize: 12 },
  distChip: {
    flexDirection: "row-reverse", alignItems: "center", gap: 4,
    backgroundColor: "rgba(0,102,255,0.08)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
  },
  distText: { color: colors.action, fontWeight: "800", fontSize: 12 },
  empty: { textAlign: "center", color: colors.silverMuted, marginTop: 40 },
});
