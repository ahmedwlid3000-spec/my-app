import React, { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";

export default function Notifications() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.get("/notifications/mine");
      setItems(r.data);
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    load();
  }, [load]));

  const markAll = async () => {
    try { await api.patch("/notifications/read-all"); await load(); } catch {}
  };

  const markOne = async (id: string) => {
    try { await api.patch(`/notifications/${id}/read`); await load(); } catch {}
  };

  const typeIcon = (t: string) => {
    if (t === "subscription_approved") return { name: "check-decagram" as const, color: colors.success };
    if (t === "subscription_rejected") return { name: "close-circle" as const, color: colors.error };
    return { name: "bell" as const, color: colors.action };
  };

  if (loading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.action} /></View>;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="notif-back" onPress={() => router.back()} style={styles.back}>
          <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>تنبيهات</Text>
        <TouchableOpacity testID="notif-read-all" onPress={markAll} style={styles.markAll}>
          <Text style={styles.markAllText}>قراءة الكل</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        {items.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="bell-off-outline" size={48} color={colors.silverMuted} />
            <Text style={styles.emptyText}>ما كو تنبيهات للحين</Text>
          </View>
        ) : (
          items.map((n) => {
            const i = typeIcon(n.type);
            return (
              <TouchableOpacity
                testID={`notif-${n.id}`}
                key={n.id}
                onPress={() => !n.is_read && markOne(n.id)}
                style={[styles.card, !n.is_read && styles.cardUnread]}
                activeOpacity={0.9}
              >
                <View style={[styles.iconBox, { backgroundColor: i.color + "22" }]}>
                  <MaterialCommunityIcons name={i.name} size={22} color={i.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowHead}>
                    <Text style={styles.cardTitle}>{n.title}</Text>
                    {!n.is_read && <View style={styles.dot} />}
                  </View>
                  <Text style={styles.cardBody}>{n.body}</Text>
                  <Text style={styles.cardDate}>{new Date(n.created_at).toLocaleString("ar-IQ")}</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgAlt },
  header: { flexDirection: "row-reverse", alignItems: "center", padding: 14, gap: 10 },
  back: { padding: 4 },
  title: { flex: 1, fontSize: 22, fontWeight: "900", color: colors.primary, textAlign: "right" },
  markAll: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#fff", borderRadius: 10, borderWidth: 1, borderColor: colors.border },
  markAllText: { color: colors.action, fontWeight: "800", fontSize: 12 },
  empty: { alignItems: "center", padding: 40, gap: 10 },
  emptyText: { color: colors.silverMuted },
  card: {
    flexDirection: "row-reverse", gap: 12, padding: 14, marginBottom: 10,
    backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: colors.border,
  },
  cardUnread: { borderColor: colors.action, borderWidth: 2 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowHead: { flexDirection: "row-reverse", gap: 8, alignItems: "center" },
  cardTitle: { flex: 1, color: colors.primary, fontWeight: "900", textAlign: "right", fontSize: 15 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.action },
  cardBody: { color: colors.textSecondary, textAlign: "right", marginTop: 4, lineHeight: 20 },
  cardDate: { color: colors.silverMuted, fontSize: 11, textAlign: "left", marginTop: 6 },
});
