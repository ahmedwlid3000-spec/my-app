import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors } from "../../src/theme";
import { useAuth } from "../../src/AuthContext";

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [shop, setShop] = useState<any>(null);
  const [gears, setGears] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await api.get("/mechanics/me/shop");
      setShop(s.data);
      if (s.data) {
        const g = await api.get("/gears/mine/list");
        setGears(g.data);
      } else {
        setGears([]);
      }
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const removeGear = (id: string) => {
    Alert.alert("حذف", "هل تريد حذف هذه القطعة؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف", style: "destructive", onPress: async () => {
          try { await api.delete(`/gears/${id}`); await load(); } catch {}
        },
      },
    ]);
  };

  if (loading) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}><ActivityIndicator color={colors.action} /></View>;
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>لوحة ورشتي</Text>
        <Text style={styles.sub}>إدارة ورشتك والكيرات</Text>
      </View>

      {!shop ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="store-plus" size={72} color={colors.silver} />
          <Text style={styles.emptyTitle}>ما سجّلت ورشتك بعد</Text>
          <Text style={styles.emptySub}>سجّل ورشتك حتى يشوفوها الزبائن</Text>
          <TouchableOpacity testID="create-shop-btn" style={styles.primaryBtn} onPress={() => router.push("/shop-setup")}>
            <Text style={styles.primaryBtnText}>تسجيل الورشة</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={styles.shopCard}>
            <View style={styles.shopHead}>
              <Text style={styles.shopName}>{shop.shop_name}</Text>
              <TouchableOpacity testID="edit-shop-btn" onPress={() => router.push("/shop-setup")}>
                <MaterialCommunityIcons name="pencil" size={20} color={colors.silver} />
              </TouchableOpacity>
            </View>
            <Text style={styles.shopSpec}>{shop.specialty} · {shop.city}</Text>
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{shop.rating.toFixed(1)}</Text>
                <Text style={styles.statLabel}>التقييم</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{shop.reviews_count}</Text>
                <Text style={styles.statLabel}>المراجعات</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{gears.length}</Text>
                <Text style={styles.statLabel}>القطع</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity testID="add-gear-btn" style={styles.addBtn} onPress={() => router.push("/add-gear")}>
            <MaterialCommunityIcons name="plus-circle" size={22} color="#fff" />
            <Text style={styles.addBtnText}>إضافة قطعة جديدة</Text>
          </TouchableOpacity>

          <Text style={styles.listTitle}>قطعي المعروضة</Text>
          {gears.length === 0 && <Text style={styles.empty}>لم تضف قطع بعد</Text>}
          {gears.map((g) => (
            <View key={g.id} style={styles.gearRow}>
              {g.image_base64 ? <Image source={{ uri: g.image_base64 }} style={styles.gearImg} /> : <View style={[styles.gearImg, { backgroundColor: colors.input }]} />}
              <View style={{ flex: 1 }}>
                <Text style={styles.gearName}>{g.title}</Text>
                <Text style={styles.gearPrice}>{g.price.toFixed(0)} ر.س · {g.stock} بالمخزون</Text>
              </View>
              <TouchableOpacity testID={`delete-gear-${g.id}`} onPress={() => removeGear(g.id)}>
                <MaterialCommunityIcons name="trash-can-outline" size={22} color={colors.error} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgAlt },
  header: { paddingHorizontal: 20, paddingTop: 14 },
  title: { fontSize: 28, fontWeight: "900", color: colors.primary, textAlign: "right" },
  sub: { color: colors.textSecondary, textAlign: "right", marginTop: 4 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyTitle: { fontSize: 20, fontWeight: "900", color: colors.primary, marginTop: 16 },
  emptySub: { color: colors.textSecondary, textAlign: "center", marginTop: 8 },
  primaryBtn: { backgroundColor: colors.action, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14, marginTop: 20 },
  primaryBtnText: { color: "#fff", fontWeight: "900", fontSize: 15 },
  shopCard: { backgroundColor: colors.primary, margin: 16, padding: 20, borderRadius: 18 },
  shopHead: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  shopName: { color: "#fff", fontSize: 20, fontWeight: "900", textAlign: "right" },
  shopSpec: { color: colors.silver, marginTop: 6, textAlign: "right" },
  statsRow: { flexDirection: "row-reverse", marginTop: 16, gap: 10 },
  stat: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", padding: 14, borderRadius: 12, alignItems: "center" },
  statNum: { color: "#fff", fontSize: 20, fontWeight: "900" },
  statLabel: { color: colors.silver, marginTop: 2, fontSize: 12 },
  addBtn: { marginHorizontal: 16, flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.action, paddingVertical: 14, borderRadius: 14 },
  addBtnText: { color: "#fff", fontWeight: "900", fontSize: 15 },
  listTitle: { fontSize: 18, fontWeight: "900", color: colors.primary, textAlign: "right", paddingHorizontal: 20, marginTop: 22, marginBottom: 10 },
  empty: { textAlign: "center", color: colors.silverMuted, marginTop: 20 },
  gearRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12, backgroundColor: "#fff", marginHorizontal: 16, padding: 12, borderRadius: 14, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  gearImg: { width: 56, height: 56, borderRadius: 10 },
  gearName: { color: colors.primary, fontWeight: "800", textAlign: "right" },
  gearPrice: { color: colors.textSecondary, textAlign: "right", marginTop: 2, fontSize: 13 },
});
 13 },
});
