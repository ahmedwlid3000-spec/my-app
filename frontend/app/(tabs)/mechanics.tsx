import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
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

export default function Mechanics() {
  const router = useRouter();
  const [items, setItems] = useState<Mechanic[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (search?: string) => {
    setLoading(true);
    try {
      const r = await api.get("/mechanics", { params: search ? { q: search } : {} });
      setItems(r.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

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

      {loading ? (
        <ActivityIndicator color={colors.action} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ListEmptyComponent={<Text style={styles.empty}>لا توجد نتائج</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`mech-row-${item.id}`}
              style={styles.card}
              onPress={() => router.push(`/mechanic/${item.id}`)}
              activeOpacity={0.85}
            >
              {item.avatar_base64 ? (
                <Image source={{ uri: item.avatar_base64 }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: colors.input, alignItems: "center", justifyContent: "center" }]}>
                  <MaterialCommunityIcons name="wrench" size={28} color={colors.silverMuted} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.shop_name}</Text>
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
  card: {
    backgroundColor: "#fff", borderRadius: 18, padding: 14, marginBottom: 12,
    flexDirection: "row-reverse", gap: 14, alignItems: "center", borderWidth: 1, borderColor: colors.border,
  },
  avatar: { width: 72, height: 72, borderRadius: 16 },
  name: { fontSize: 16, fontWeight: "900", color: colors.primary, textAlign: "right" },
  spec: { color: colors.textSecondary, textAlign: "right", marginTop: 2, fontSize: 13 },
  metaRow: { flexDirection: "row-reverse", gap: 14, marginTop: 8 },
  rating: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
  ratingText: { color: colors.primary, fontWeight: "700", fontSize: 12 },
  city: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
  cityText: { color: colors.textSecondary, fontSize: 12 },
  empty: { textAlign: "center", color: colors.silverMuted, marginTop: 40 },
});
