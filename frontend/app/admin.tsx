import React, { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";
import { useAuth } from "../src/AuthContext";

export default function AdminDashboard() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [subs, setSubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, m, sb] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/admin/support"),
        api.get("/admin/subscriptions"),
      ]);
      setStats(s.data);
      setMessages(m.data);
      setSubs(sb.data);
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر التحميل");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    if (user?.role !== "admin") {
      router.replace("/");
      return;
    }
    setLoading(true);
    load();
  }, [user, load, router]));

  const onRefresh = () => { setRefreshing(true); load(); };

  const markRead = async (id: string) => {
    try {
      await api.patch(`/admin/support/${id}/read`);
      await load();
    } catch {}
  };

  const del = (id: string) => {
    Alert.alert("حذف", "تأكيد حذف الرسالة؟", [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: async () => {
          try { await api.delete(`/admin/support/${id}`); await load(); } catch {}
      }},
    ]);
  };

  const approveSub = async (mid: string) => {
    try { await api.patch(`/admin/subscriptions/${mid}/approve`); await load();
      Alert.alert("تم ✅", "تم تفعيل العلامة الزرقاء للفيتر");
    } catch {}
  };
  const rejectSub = async (mid: string) => {
    Alert.alert("رفض الطلب", "تأكيد رفض هذا الاشتراك؟", [
      { text: "إلغاء", style: "cancel" },
      { text: "رفض", style: "destructive", onPress: async () => {
        try { await api.patch(`/admin/subscriptions/${mid}/reject`); await load(); } catch {}
      }},
    ]);
  };
  const toggleCert = async (mid: string) => {
    try { await api.patch(`/admin/mechanics/${mid}/certified`); await load(); } catch {}
  };

  const doLogout = () => {
    Alert.alert("تسجيل الخروج", "هل تريد الخروج من لوحة الإدارة؟", [
      { text: "إلغاء", style: "cancel" },
      { text: "خروج", style: "destructive", onPress: async () => { await logout(); router.replace("/"); } },
    ]);
  };

  if (loading) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}><ActivityIndicator color="#fff" size="large" /></View>;
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.silver} />}
      >
        <View style={styles.header}>
          <TouchableOpacity testID="admin-logout" onPress={doLogout} style={styles.logoutBtn}>
            <MaterialCommunityIcons name="logout" size={20} color={colors.silver} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.brand}>GB عالم الثقة</Text>
            <Text style={styles.title}>لوحة تحكم المالك</Text>
            <Text style={styles.welcome}>أهلاً {user?.name}</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <StatCard icon="account-group" label="المستخدمين" value={stats?.users_total || 0} />
          <StatCard icon="wrench" label="الفيترية" value={stats?.mechanics || 0} />
          <StatCard icon="store" label="الورش" value={stats?.shops || 0} />
          <StatCard icon="cog" label="الكيرات" value={stats?.gears || 0} />
          <StatCard icon="package-variant" label="الطلبات" value={stats?.orders || 0} />
          <StatCard icon="bell" label="رسائل جديدة" value={stats?.support_unread || 0} highlight />
        </View>

        <Text style={styles.sectionTitle}>طلبات العلامة الزرقاء</Text>

        <TouchableOpacity
          testID="admin-open-payments"
          style={{
            marginHorizontal: 16, marginBottom: 8, backgroundColor: colors.action,
            paddingVertical: 14, borderRadius: 14, flexDirection: "row-reverse",
            alignItems: "center", justifyContent: "center", gap: 10,
          }}
          onPress={() => router.push("/admin-payments")}
        >
          <MaterialCommunityIcons name="history" size={20} color="#fff" />
          <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15 }}>سجل الدفعات الكامل</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: "row-reverse", gap: 8, marginHorizontal: 16, marginBottom: 12 }}>
          <TouchableOpacity
            testID="admin-open-users"
            style={{
              flex: 1, backgroundColor: "#7C3AED",
              paddingVertical: 14, borderRadius: 14, flexDirection: "row-reverse",
              alignItems: "center", justifyContent: "center", gap: 8,
            }}
            onPress={() => router.push("/admin-users")}
          >
            <MaterialCommunityIcons name="account-group" size={18} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 14 }}>المستخدمين</Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="admin-open-orders"
            style={{
              flex: 1, backgroundColor: "#10B981",
              paddingVertical: 14, borderRadius: 14, flexDirection: "row-reverse",
              alignItems: "center", justifyContent: "center", gap: 8,
            }}
            onPress={() => router.push("/admin-orders")}
          >
            <MaterialCommunityIcons name="package-variant-closed" size={18} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 14 }}>الطلبات</Text>
          </TouchableOpacity>
        </View>

        {subs.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="check-decagram-outline" size={44} color={colors.silverMuted} />
            <Text style={styles.emptyText}>لا توجد طلبات اشتراك</Text>
          </View>
        ) : (
          subs.map((s) => (
            <View key={s.id} style={styles.subCard} testID={`sub-${s.id}`}>
              <View style={styles.subHead}>
                <View style={[
                  styles.planBadge,
                  s.subscription_plan === "semi" ? { backgroundColor: colors.rating } : { backgroundColor: colors.action },
                ]}>
                  <Text style={styles.planBadgeText}>
                    {s.subscription_plan === "semi" ? "$10 / 6 أشهر" : "$2 / شهري"}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 4 }}>
                    <Text style={styles.subShopName}>{s.shop_name}</Text>
                    {s.blue_verified && <MaterialCommunityIcons name="check-decagram" size={16} color={colors.action} />}
                    {s.certified && (
                      <View style={{ flexDirection: "row-reverse" }}>
                        <MaterialCommunityIcons name="star" size={12} color={colors.rating} />
                        <MaterialCommunityIcons name="star" size={12} color={colors.rating} />
                      </View>
                    )}
                  </View>
                  <Text style={styles.subOwner}>{s.owner_name} · {s.phone}</Text>
                  <Text style={styles.subStatus}>
                    الحالة: {s.subscription_status === "approved" ? "مفعّل ✓" : s.subscription_status === "pending" ? "بانتظار التأكيد" : s.subscription_status === "rejected" ? "مرفوض" : "-"}
                  </Text>
                </View>
              </View>
              <View style={styles.actions}>
                {!s.blue_verified && (
                  <TouchableOpacity testID={`approve-${s.id}`} onPress={() => approveSub(s.id)} style={[styles.actionBtn, { backgroundColor: colors.success }]}>
                    <MaterialCommunityIcons name="check" size={16} color="#fff" />
                    <Text style={styles.actionText}>تفعيل الدفع</Text>
                  </TouchableOpacity>
                )}
                {s.blue_verified ? (
                  <TouchableOpacity testID={`reject-${s.id}`} onPress={() => rejectSub(s.id)} style={[styles.actionBtn, { backgroundColor: colors.error }]}>
                    <MaterialCommunityIcons name="cancel" size={16} color="#fff" />
                    <Text style={styles.actionText}>إلغاء التوثيق</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity testID={`rej-${s.id}`} onPress={() => rejectSub(s.id)} style={[styles.actionBtn, { backgroundColor: colors.error }]}>
                    <MaterialCommunityIcons name="close" size={16} color="#fff" />
                    <Text style={styles.actionText}>رفض</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity testID={`cert-${s.id}`} onPress={() => toggleCert(s.id)} style={[styles.actionBtn, { backgroundColor: s.certified ? "#92400E" : colors.primary }]}>
                  <MaterialCommunityIcons name="star" size={16} color="#fff" />
                  <Text style={styles.actionText}>{s.certified ? "إلغاء الشهادة" : "إعطاء شهادة (★★)"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>رسائل الدعم الفني</Text>

        {messages.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="email-check-outline" size={48} color={colors.silverMuted} />
            <Text style={styles.emptyText}>لا يوجد رسائل الى الان</Text>
          </View>
        ) : (
          messages.map((m) => (
            <View key={m.id} style={[styles.msg, !m.is_read && styles.msgUnread]} testID={`msg-${m.id}`}>
              <View style={styles.msgHead}>
                <View style={styles.roleTag}>
                  <Text style={styles.roleTagText}>{m.user_role === "mechanic" ? "فيتر" : m.user_role === "admin" ? "مالك" : "زبون"}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.msgName}>{m.user_name}</Text>
                  <Text style={styles.msgEmail}>{m.user_email}</Text>
                </View>
                {!m.is_read && <View style={styles.dot} />}
              </View>
              <Text style={styles.msgSubject}>{m.subject}</Text>
              <Text style={styles.msgBody}>{m.message}</Text>
              <Text style={styles.msgDate}>{new Date(m.created_at).toLocaleString("ar-IQ")}</Text>
              <View style={styles.actions}>
                {!m.is_read && (
                  <TouchableOpacity testID={`read-${m.id}`} onPress={() => markRead(m.id)} style={[styles.actionBtn, { backgroundColor: colors.action }]}>
                    <MaterialCommunityIcons name="check-all" size={16} color="#fff" />
                    <Text style={styles.actionText}>تعليم كمقروءة</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity testID={`del-${m.id}`} onPress={() => del(m.id)} style={[styles.actionBtn, { backgroundColor: colors.error }]}>
                  <MaterialCommunityIcons name="trash-can-outline" size={16} color="#fff" />
                  <Text style={styles.actionText}>حذف</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ icon, label, value, highlight }: any) {
  return (
    <View style={[statStyles.card, highlight && statStyles.cardHi]}>
      <MaterialCommunityIcons name={icon} size={22} color={highlight ? "#fff" : colors.silver} />
      <Text style={[statStyles.value, highlight && { color: "#fff" }]}>{value}</Text>
      <Text style={[statStyles.label, highlight && { color: "rgba(255,255,255,0.9)" }]}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  card: {
    width: "31%", backgroundColor: "rgba(255,255,255,0.08)", padding: 12, borderRadius: 14,
    alignItems: "center", gap: 4, borderWidth: 1, borderColor: "rgba(192,192,192,0.2)",
  },
  cardHi: { backgroundColor: colors.action, borderColor: colors.action },
  value: { color: "#fff", fontWeight: "900", fontSize: 20 },
  label: { color: colors.silver, fontSize: 11, fontWeight: "700", textAlign: "center" },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  header: { flexDirection: "row-reverse", alignItems: "flex-start", padding: 20, gap: 12 },
  brand: { color: colors.silver, fontSize: 13, fontWeight: "800", textAlign: "right" },
  title: { color: "#fff", fontSize: 26, fontWeight: "900", textAlign: "right", marginTop: 2 },
  welcome: { color: colors.silver, fontSize: 13, textAlign: "right", marginTop: 4 },
  logoutBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center" },
  statsGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, paddingHorizontal: 20, marginBottom: 20 },
  sectionTitle: { color: "#fff", fontSize: 18, fontWeight: "900", paddingHorizontal: 20, marginVertical: 10, textAlign: "right" },
  empty: { alignItems: "center", padding: 30, gap: 10 },
  emptyText: { color: colors.silverMuted, fontSize: 14 },
  msg: {
    backgroundColor: "#fff", marginHorizontal: 16, marginBottom: 10, padding: 14,
    borderRadius: 14, borderWidth: 1, borderColor: colors.border,
  },
  msgUnread: { borderColor: colors.action, borderWidth: 2 },
  msgHead: { flexDirection: "row-reverse", gap: 10, alignItems: "center", marginBottom: 8 },
  roleTag: { backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  roleTagText: { color: colors.silver, fontSize: 11, fontWeight: "800" },
  msgName: { color: colors.primary, fontWeight: "900", textAlign: "right" },
  msgEmail: { color: colors.silverMuted, fontSize: 12, textAlign: "right" },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.action },
  msgSubject: { color: colors.primary, fontWeight: "800", fontSize: 15, textAlign: "right", marginTop: 4 },
  msgBody: { color: colors.textSecondary, textAlign: "right", marginTop: 6, lineHeight: 22 },
  msgDate: { color: colors.silverMuted, fontSize: 11, textAlign: "left", marginTop: 8 },
  actions: { flexDirection: "row-reverse", gap: 8, marginTop: 10, flexWrap: "wrap" },
  actionBtn: { flexDirection: "row-reverse", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  actionText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  subCard: {
    backgroundColor: "#fff", marginHorizontal: 16, marginBottom: 10, padding: 14,
    borderRadius: 14, borderWidth: 1, borderColor: colors.border,
  },
  subHead: { flexDirection: "row-reverse", gap: 10, alignItems: "flex-start" },
  planBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  planBadgeText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  subShopName: { color: colors.primary, fontWeight: "900", fontSize: 15, textAlign: "right" },
  subOwner: { color: colors.silverMuted, fontSize: 12, textAlign: "right", marginTop: 2 },
  subStatus: { color: colors.textSecondary, fontSize: 12, textAlign: "right", marginTop: 4, fontWeight: "700" },
});
