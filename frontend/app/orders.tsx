import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";

export default function Orders() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.get("/orders/mine");
        setItems(r.data);
      } finally { setLoading(false); }
    })();
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="orders-back" onPress={() => router.back()}>
          <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>طلباتي</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.action} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialCommunityIcons name="package-variant" size={60} color={colors.silver} />
              <Text style={styles.emptyText}>لا توجد طلبات بعد</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.price}>{item.total.toFixed(0)} ر.س</Text>
                <Text style={styles.name}>{item.gear_title}</Text>
              </View>
              <Text style={styles.meta}>الكمية: {item.quantity}</Text>
              <Text style={styles.meta}>العنوان: {item.address}</Text>
              <View style={[styles.status, item.status === "pending" ? styles.pending : styles.done]}>
                <Text style={styles.statusText}>{item.status === "pending" ? "قيد المعالجة" : "مكتمل"}</Text>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgAlt },
  header: { flexDirection: "row-reverse", alignItems: "center", gap: 8, padding: 16 },
  title: { fontSize: 24, fontWeight: "900", color: colors.primary },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 16, fontWeight: "900", color: colors.primary },
  price: { fontSize: 18, fontWeight: "900", color: colors.action },
  meta: { color: colors.textSecondary, textAlign: "right", marginTop: 4, fontSize: 13 },
  status: { alignSelf: "flex-end", marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  pending: { backgroundColor: "#FEF3C7" },
  done: { backgroundColor: "#D1FAE5" },
  statusText: { fontWeight: "800", color: colors.primary, fontSize: 12 },
  empty: { alignItems: "center", marginTop: 80 },
  emptyText: { color: colors.silverMuted, marginTop: 12 },
});
