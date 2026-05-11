import React, { useCallback, useMemo, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
  TextInput, Alert, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";

type RoleFilter = "all" | "customer" | "mechanic" | "admin";

export default function AdminUsers() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");

  const load = useCallback(async () => {
    try {
      const params: any = {};
      if (role !== "all") params.role = role;
      if (q.trim()) params.q = q.trim();
      const r = await api.get("/admin/users", { params });
      setUsers(r.data);
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر التحميل");
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, [role, q]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const banUser = (u: any) => {
    Alert.alert(
      u.banned ? "إلغاء الحظر" : "حظر المستخدم",
      `هل تريد ${u.banned ? "إلغاء حظر" : "حظر"} ${u.name}؟`,
      [
        { text: "إلغاء", style: "cancel" },
        { text: u.banned ? "إلغاء الحظر" : "حظر", style: "destructive", onPress: async () => {
            try { await api.patch(`/admin/users/${u.id}/ban`); await load(); } catch (e: any) {
              Alert.alert("خطأ", e?.response?.data?.detail || "فشل");
            }
        }},
      ]
    );
  };

  const deleteUser = (u: any) => {
    Alert.alert(
      "حذف نهائي",
      `سيتم حذف ${u.name} وكل بياناته (الورشة، الكيرات، الإشعارات). هذا الإجراء لا يمكن التراجع عنه.`,
      [
        { text: "إلغاء", style: "cancel" },
        { text: "حذف نهائياً", style: "destructive", onPress: async () => {
            try { await api.delete(`/admin/users/${u.id}`); await load(); } catch (e: any) {
              Alert.alert("خطأ", e?.response?.data?.detail || "فشل");
            }
        }},
      ]
    );
  };

  const roleFilters: { id: RoleFilter; label: string }[] = [
    { id: "all", label: "الكل" },
    { id: "customer", label: "زبائن" },
    { id: "mechanic", label: "فيترية" },
    { id: "admin", label: "مدراء" },
  ];

  const counts = useMemo(() => ({
    total: users.length,
    customers: users.filter((u) => u.role === "customer").length,
    mechanics: users.filter((u) => u.role === "mechanic").length,
    banned: users.filter((u) => u.banned).length,
  }), [users]);

  if (loading) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}><ActivityIndicator color="#fff" /></View>;
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="users-back" onPress={() => router.back()} style={styles.back}>
          <MaterialCommunityIcons name="chevron-right" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>إدارة المستخدمين</Text>
          <Text style={styles.sub}>{counts.total} مستخدم · {counts.banned} محظور</Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.silverMuted} />
        <TextInput
          testID="users-search"
          style={styles.search}
          placeholder="ابحث باسم، بريد، أو هاتف..."
          placeholderTextColor={colors.placeholder}
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => load()}
          returnKeyType="search"
        />
        {!!q && (
          <TouchableOpacity onPress={() => { setQ(""); setTimeout(load, 50); }}>
            <MaterialCommunityIcons name="close" size={20} color={colors.silverMuted} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filters}>
        {roleFilters.map((f) => (
          <TouchableOpacity
            key={f.id}
            testID={`filter-${f.id}`}
            style={[styles.filterBtn, role === f.id && styles.filterActive]}
            onPress={() => setRole(f.id)}
          >
            <Text style={[styles.filterText, role === f.id && { color: "#fff" }]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}
      >
        {users.length === 0 ? (
          <Text style={styles.empty}>ما كو مستخدمين بهذه الفئة</Text>
        ) : (
          users.map((u) => (
            <View key={u.id} testID={`user-${u.id}`} style={[styles.card, u.banned && styles.cardBanned]}>
              <View style={styles.cardHead}>
                <View style={[styles.avatar, u.role === "admin" ? styles.avatarAdmin : u.role === "mechanic" ? styles.avatarMech : styles.avatarCust]}>
                  <MaterialCommunityIcons
                    name={u.role === "admin" ? "shield-crown" : u.role === "mechanic" ? "wrench" : "account"}
                    size={22}
                    color="#fff"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>{u.name}</Text>
                    {u.banned && (
                      <View style={styles.banChip}>
                        <Text style={styles.banChipText}>محظور</Text>
                      </View>
                    )}
                    <View style={[styles.roleChip, u.role === "admin" ? styles.roleAdmin : u.role === "mechanic" ? styles.roleMech : styles.roleCust]}>
                      <Text style={styles.roleChipText}>
                        {u.role === "admin" ? "مالك" : u.role === "mechanic" ? "فيتر" : "زبون"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.email}>{u.email}</Text>
                  {u.phone ? <Text style={styles.meta}>📱 {u.phone}</Text> : null}
                  <Text style={styles.date}>التسجيل: {u.created_at ? new Date(u.created_at).toLocaleDateString("ar-IQ") : "-"}</Text>
                </View>
              </View>
              {u.role !== "admin" && (
                <View style={styles.actions}>
                  <TouchableOpacity testID={`ban-${u.id}`} style={[styles.actionBtn, { backgroundColor: u.banned ? colors.success : "#F59E0B" }]} onPress={() => banUser(u)}>
                    <MaterialCommunityIcons name={u.banned ? "check-circle" : "block-helper"} size={16} color="#fff" />
                    <Text style={styles.actionText}>{u.banned ? "إلغاء الحظر" : "حظر"}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID={`del-user-${u.id}`} style={[styles.actionBtn, { backgroundColor: colors.error }]} onPress={() => deleteUser(u)}>
                    <MaterialCommunityIcons name="trash-can-outline" size={16} color="#fff" />
                    <Text style={styles.actionText}>حذف نهائي</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  header: { flexDirection: "row-reverse", padding: 14, alignItems: "center", gap: 10 },
  back: { padding: 4 },
  title: { color: "#fff", fontSize: 22, fontWeight: "900", textAlign: "right" },
  sub: { color: colors.silver, fontSize: 12, textAlign: "right", marginTop: 2 },
  searchWrap: {
    flexDirection: "row-reverse", alignItems: "center", gap: 8,
    marginHorizontal: 16, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  search: { flex: 1, color: "#fff", textAlign: "right", fontSize: 14 },
  filters: { flexDirection: "row-reverse", gap: 6, paddingHorizontal: 16, marginTop: 10 },
  filterBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center", backgroundColor: "rgba(255,255,255,0.08)" },
  filterActive: { backgroundColor: colors.action },
  filterText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  empty: { color: colors.silverMuted, textAlign: "center", marginTop: 40 },
  card: {
    backgroundColor: "#fff", borderRadius: 14, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: colors.border,
  },
  cardBanned: { borderColor: colors.error, borderWidth: 2, opacity: 0.85 },
  cardHead: { flexDirection: "row-reverse", gap: 10, alignItems: "flex-start" },
  avatar: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  avatarAdmin: { backgroundColor: "#7C3AED" },
  avatarMech: { backgroundColor: colors.action },
  avatarCust: { backgroundColor: "#10B981" },
  nameRow: { flexDirection: "row-reverse", gap: 6, alignItems: "center", flexWrap: "wrap" },
  name: { color: colors.primary, fontWeight: "900", fontSize: 15 },
  roleChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  roleAdmin: { backgroundColor: "#7C3AED" },
  roleMech: { backgroundColor: colors.action },
  roleCust: { backgroundColor: "#10B981" },
  roleChipText: { color: "#fff", fontSize: 10, fontWeight: "900" },
  banChip: { backgroundColor: colors.error, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  banChipText: { color: "#fff", fontSize: 10, fontWeight: "900" },
  email: { color: colors.textSecondary, fontSize: 13, textAlign: "right", marginTop: 4 },
  meta: { color: colors.textSecondary, fontSize: 12, textAlign: "right", marginTop: 2 },
  date: { color: colors.silverMuted, fontSize: 11, textAlign: "right", marginTop: 4 },
  actions: { flexDirection: "row-reverse", gap: 8, marginTop: 10 },
  actionBtn: { flexDirection: "row-reverse", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  actionText: { color: "#fff", fontWeight: "800", fontSize: 12 },
});
