import React, { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
  Alert, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";

type Status = "all" | "pending" | "confirmed" | "delivered" | "cancelled";

export default function AdminOrders() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Status>("all");

  const load = useCallback(async () => {
    try {
      const params: any = filter !== "all" ? { status: filter } : {};
      const r = await api.get("/admin/orders", { params });
      setOrders(r.data);
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر التحميل");
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const updateStatus = (o: any, newStatus: string) => {
    Alert.alert("تأكيد", `تحديث الحالة إلى ${statusLabel(newStatus)}؟`, [
      { text: "إلغاء", style: "cancel" },
      { text: "تأكيد", onPress: async () => {
        try { await api.patch(`/admin/orders/${o.id}/status`, { status: newStatus }); await load(); } catch (e: any) {
          Alert.alert("خطأ", e?.response?.data?.detail || "فشل");
        }
      }},
    ]);
  };

  const filters: { id: Status; label: string }[] = [
    { id: "all", label: "الكل" },
    { id: "pending", label: "جديد" },
    { id: "confirmed", label: "مؤكد" },
    { id: "delivered", label: "موصّل" },
    { id: "cancelled", label: "ملغي" },
  ];

  if (loading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}><ActivityIndicator color="#fff" /></View>;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="orders-back" onPress={() => router.back()} style={styles.back}>
          <MaterialCommunityIcons name="chevron-right" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>إدارة الطلبات</Text>
          <Text style={styles.sub}>{orders.length} طلب</Text>
        </View>
      </View>

      <View style={styles.filters}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f.id}
            testID={`filter-${f.id}`}
            style={[styles.filterBtn, filter === f.id && styles.filterActive]}
            onPress={() => setFilter(f.id)}
          >
            <Text style={[styles.filterText, filter === f.id && { color: "#fff" }]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}
      >
        {orders.length === 0 ? (
          <Text style={styles.empty}>ما كو طلبات</Text>
        ) : (
          orders.map((o) => (
            <View key={o.id} testID={`order-${o.id}`} style={styles.card}>
              <View style={styles.rowHead}>
                <Text style={styles.gear}>{o.gear_title}</Text>
                <View style={[styles.statusChip, statusStyle(o.status)]}>
                  <Text style={styles.statusChipText}>{statusLabel(o.status)}</Text>
                </View>
              </View>
              <Text style={styles.meta}>الزبون: {o.buyer_name}</Text>
              <Text style={styles.meta}>الهاتف: {o.phone || "-"}</Text>
              <Text style={styles.meta}>العنوان: {o.address || "-"}</Text>
              <Text style={styles.meta}>الكمية: {o.quantity} · الإجمالي: {o.total} ر.س</Text>
              <Text style={styles.date}>{new Date(o.created_at).toLocaleString("ar-IQ")}</Text>

              <View style={styles.actions}>
                {o.status === "pending" && (
                  <TouchableOpacity testID={`confirm-${o.id}`} style={[styles.actionBtn, { backgroundColor: colors.action }]} onPress={() => updateStatus(o, "confirmed")}>
                    <MaterialCommunityIcons name="check" size={14} color="#fff" />
                    <Text style={styles.actionText}>تأكيد</Text>
                  </TouchableOpacity>
                )}
                {(o.status === "pending" || o.status === "confirmed") && (
                  <TouchableOpacity testID={`deliver-${o.id}`} style={[styles.actionBtn, { backgroundColor: colors.success }]} onPress={() => updateStatus(o, "delivered")}>
                    <MaterialCommunityIcons name="truck-delivery" size={14} color="#fff" />
                    <Text style={styles.actionText}>تم التوصيل</Text>
                  </TouchableOpacity>
                )}
                {o.status !== "cancelled" && o.status !== "delivered" && (
                  <TouchableOpacity testID={`cancel-${o.id}`} style={[styles.actionBtn, { backgroundColor: colors.error }]} onPress={() => updateStatus(o, "cancelled")}>
                    <MaterialCommunityIcons name="close" size={14} color="#fff" />
                    <Text style={styles.actionText}>إلغاء</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function statusLabel(s: string) {
  if (s === "pending") return "جديد";
  if (s === "confirmed") return "مؤكد";
  if (s === "delivered") return "موصّل";
  if (s === "cancelled") return "ملغي";
  return s;
}
function statusStyle(s: string) {
  if (s === "delivered") return { backgroundColor: colors.success };
  if (s === "cancelled") return { backgroundColor: colors.error };
  if (s === "confirmed") return { backgroundColor: colors.action };
  return { backgroundColor: "#F59E0B" };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  header: { flexDirection: "row-reverse", padding: 14, alignItems: "center", gap: 10 },
  back: { padding: 4 },
  title: { color: "#fff", fontSize: 22, fontWeight: "900", textAlign: "right" },
  sub: { color: colors.silver, fontSize: 12, textAlign: "right", marginTop: 2 },
  filters: { flexDirection: "row-reverse", gap: 6, paddingHorizontal: 16, marginBottom: 8, flexWrap: "wrap" },
  filterBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.08)" },
  filterActive: { backgroundColor: colors.action },
  filterText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  empty: { color: colors.silverMuted, textAlign: "center", marginTop: 40 },
  card: { backgroundColor: "#fff", borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  rowHead: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  gear: { flex: 1, color: colors.primary, fontWeight: "900", fontSize: 15, textAlign: "right" },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusChipText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  meta: { color: colors.textSecondary, fontSize: 13, textAlign: "right", marginTop: 4 },
  date: { color: colors.silverMuted, fontSize: 11, textAlign: "left", marginTop: 6 },
  actions: { flexDirection: "row-reverse", gap: 6, marginTop: 10, flexWrap: "wrap" },
  actionBtn: { flexDirection: "row-reverse", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  actionText: { color: "#fff", fontWeight: "800", fontSize: 11 },
});
