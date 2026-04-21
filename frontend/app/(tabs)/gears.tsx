import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors } from "../../src/theme";

type Gear = { id: string; title: string; price: number; image_base64: string; category: string; seller_name: string };

export default function Gears() {
  const router = useRouter();
  const [items, setItems] = useState<Gear[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (search?: string) => {
    setLoading(true);
    try {
      const r = await api.get("/gears", { params: search ? { q: search } : {} });
      setItems(r.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>سوق الكيرات</Text>
        <Text style={styles.sub}>كيرات أصلية من فيترية موثوقين</Text>
      </View>

      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.silverMuted} />
        <TextInput
          testID="gears-search-input"
          style={styles.searchInput}
          placeholder="دور على كير"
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
          numColumns={2}
          columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 40, gap: 12 }}
          ListEmptyComponent={<Text style={styles.empty}>لا توجد منتجات</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`gear-card-${item.id}`}
              style={styles.card}
              onPress={() => router.push(`/gear/${item.id}`)}
              activeOpacity={0.85}
            >
              {item.image_base64 ? (
                <Image source={{ uri: item.image_base64 }} style={styles.img} />
              ) : (
                <View style={[styles.img, { backgroundColor: colors.input }]} />
              )}
              <View style={{ padding: 10 }}>
                <Text style={styles.cat}>{item.category}</Text>
                <Text numberOfLines={2} style={styles.name}>{item.title}</Text>
                <Text style={styles.price}>{item.price.toFixed(0)} ر.س</Text>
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
  card: { flex: 1, backgroundColor: "#fff", borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: colors.border },
  img: { width: "100%", aspectRatio: 1 },
  cat: { color: colors.silverMuted, fontSize: 11, textAlign: "right", textTransform: "uppercase", letterSpacing: 1 },
  name: { fontSize: 14, fontWeight: "800", color: colors.primary, textAlign: "right", marginTop: 4, minHeight: 36 },
  price: { color: colors.action, fontWeight: "900", marginTop: 6, textAlign: "right", fontSize: 16 },
  empty: { textAlign: "center", color: colors.silverMuted, marginTop: 40 },
});
