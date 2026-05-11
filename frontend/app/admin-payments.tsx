import React, { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Image, Modal, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../src/api";
import { colors } from "../src/theme";

type Filter = "all" | "pending" | "approved" | "rejected";

export default function AdminPayments() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<any | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.get("/admin/payments", { params: filter !== "all" ? { status: filter } : {} });
      setItems(r.data);
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر التحميل");
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const approve = async (mechId: string) => {
    try { await api.patch(`/admin/subscriptions/${mechId}/approve`); await load(); setSelected(null); Alert.alert("تم ✅", "تم تفعيل الاشتراك وإرسال إشعار للفيتر"); } catch {}
  };
  const reject = (mechId: string) => {
    Alert.alert("رفض", "تأكيد رفض الدفعة؟", [
      { text: "إلغاء", style: "cancel" },
      { text: "رفض", style: "destructive", onPress: async () => {
        try { await api.patch(`/admin/subscriptions/${mechId}/reject`); await load(); setSelected(null); } catch {}
      }},
    ]);
  };

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "الكل" },
    { id: "pending", label: "بانتظار" },
    { id: "approved", label: "مفعّل" },
    { id: "rejected", label: "مرفوض" },
  ];

  const totals = items.reduce((acc, p) => {
    if (p.status === "approved") acc.approved += p.amount;
    if (p.status === "pending") acc.pending += p.amount;
    return acc;
  }, { approved: 0, pending: 0 });

  if (loading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}><ActivityIndicator color="#fff" /></View>;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="pay-back" onPress={() => router.back()} style={styles.back}>
          <MaterialCommunityIcons name="chevron-right" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>سجل الدفعات</Text>
          <Text style={styles.sub}>كل الاشتراكات والإيصالات</Text>
        </View>
      </View>

      <View style={styles.totalsRow}>
        <View style={[styles.totalBox, { backgroundColor: colors.success + "22" }]}>
          <Text style={[styles.totalVal, { color: colors.success }]}>${totals.approved.toFixed(0)}</Text>
          <Text style={styles.totalLabel}>مقبوض</Text>
        </View>
        <View style={[styles.totalBox, { backgroundColor: "#FBBF2422" }]}>
          <Text style={[styles.totalVal, { color: "#FBBF24" }]}>${totals.pending.toFixed(0)}</Text>
          <Text style={styles.totalLabel}>بانتظار</Text>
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={"#fff"} />}
      >
        {items.length === 0 ? (
          <Text style={styles.empty}>ما كو سجل دفعات</Text>
        ) : (
          items.map((p) => (
            <TouchableOpacity key={p.id} testID={`pay-${p.id}`} style={styles.card} onPress={() => setSelected(p)}>
              <View style={[styles.statusBar, statusColor(p.status)]} />
              <View style={{ flex: 1 }}>
                <View style={styles.rowHead}>
                  <Text style={styles.name}>{p.mechanic_name}</Text>
                  <View style={[styles.planChip, p.plan === "semi" ? { backgroundColor: colors.rating } : { backgroundColor: colors.action }]}>
                    <Text style={styles.planChipText}>{p.plan === "semi" ? "6 أشهر" : "شهري"}</Text>
                  </View>
                </View>
                <Text style={styles.meta}>{p.mechanic_phone || "-"} · ${p.amount}</Text>
                <View style={styles.rowFoot}>
                  <Text style={styles.date}>{new Date(p.created_at).toLocaleString("ar-IQ")}</Text>
                  <Text style={[styles.badge, statusChip(p.status)]}>{statusLabel(p.status)}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <Modal visible={!!selected} animationType="slide" transparent>
        <View style={styles.modalWrap}>
          <View style={styles.modalBox}>
            <TouchableOpacity testID="pay-close" style={styles.modalClose} onPress={() => setSelected(null)}>
              <MaterialCommunityIcons name="close" size={22} color="#fff" />
            </TouchableOpacity>
            {selected && <PaymentDetail p={selected} onApprove={approve} onReject={reject} />}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function PaymentDetail({ p, onApprove, onReject }: any) {
  const [detail, setDetail] = useState<any>(null);
  const [busy, setBusy] = useState(true);
  React.useEffect(() => {
    (async () => {
      try {
        const r = await api.get(`/admin/payments/${p.id}`);
        setDetail(r.data);
      } finally { setBusy(false); }
    })();
  }, [p.id]);
  if (busy) return <ActivityIndicator color="#fff" style={{ marginTop: 40 }} />;
  if (!detail) return null;
  return (
    <ScrollView>
      <Text style={detStyles.title}>تفاصيل الدفعة</Text>
      <DetailRow label="الفيتر" value={detail.mechanic_name} />
      <DetailRow label="الهاتف" value={detail.mechanic_phone || "-"} />
      <DetailRow label="الباقة" value={detail.plan === "semi" ? "6 أشهر ($10)" : "شهري ($2)"} />
      <DetailRow label="الحالة" value={statusLabel(detail.status)} />
      <DetailRow label="التاريخ" value={new Date(detail.created_at).toLocaleString("ar-IQ")} />
      {detail.note ? <DetailRow label="ملاحظة" value={detail.note} /> : null}
      {detail.receipt_base64 ? (
        <View style={{ marginTop: 14 }}>
          <Text style={detStyles.label}>وصل التحويل</Text>
          <Image source={{ uri: detail.receipt_base64 }} style={detStyles.receipt} resizeMode="contain" />
        </View>
      ) : (
        <Text style={detStyles.noReceipt}>ما مرفق وصل تحويل</Text>
      )}
      {detail.status === "pending" && (
        <View style={detStyles.actions}>
          <TouchableOpacity testID="pay-approve" style={[detStyles.btn, { backgroundColor: colors.success }]} onPress={() => onApprove(detail.mechanic_id)}>
            <MaterialCommunityIcons name="check" size={18} color="#fff" />
            <Text style={detStyles.btnText}>قبول وتفعيل</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="pay-reject" style={[detStyles.btn, { backgroundColor: colors.error }]} onPress={() => onReject(detail.mechanic_id)}>
            <MaterialCommunityIcons name="close" size={18} color="#fff" />
            <Text style={detStyles.btnText}>رفض</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={detStyles.row}>
      <Text style={detStyles.val}>{value}</Text>
      <Text style={detStyles.lbl}>{label}</Text>
    </View>
  );
}

function statusLabel(s: string) {
  if (s === "approved") return "مفعّل";
  if (s === "rejected") return "مرفوض";
  return "بانتظار";
}
function statusColor(s: string) {
  if (s === "approved") return { backgroundColor: colors.success };
  if (s === "rejected") return { backgroundColor: colors.error };
  return { backgroundColor: "#F59E0B" };
}
function statusChip(s: string) {
  if (s === "approved") return { color: colors.success, backgroundColor: colors.success + "22" };
  if (s === "rejected") return { color: colors.error, backgroundColor: colors.error + "22" };
  return { color: "#92400E", backgroundColor: "#FDE68A" };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  header: { flexDirection: "row-reverse", padding: 14, alignItems: "center", gap: 10 },
  back: { padding: 4 },
  title: { color: "#fff", fontSize: 22, fontWeight: "900", textAlign: "right" },
  sub: { color: colors.silver, fontSize: 12, textAlign: "right", marginTop: 2 },
  totalsRow: { flexDirection: "row-reverse", gap: 10, paddingHorizontal: 16, marginBottom: 10 },
  totalBox: { flex: 1, padding: 14, borderRadius: 14, alignItems: "center" },
  totalVal: { fontSize: 22, fontWeight: "900" },
  totalLabel: { color: colors.silver, fontSize: 12, fontWeight: "700", marginTop: 4 },
  filters: { flexDirection: "row-reverse", gap: 6, paddingHorizontal: 16, marginBottom: 8 },
  filterBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center", backgroundColor: "rgba(255,255,255,0.08)" },
  filterActive: { backgroundColor: colors.action },
  filterText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  empty: { color: colors.silverMuted, textAlign: "center", marginTop: 40 },
  card: {
    flexDirection: "row-reverse", gap: 12, backgroundColor: "#fff",
    borderRadius: 14, padding: 14, marginBottom: 10, overflow: "hidden",
  },
  statusBar: { width: 5, borderRadius: 3 },
  rowHead: { flexDirection: "row-reverse", gap: 8, alignItems: "center" },
  name: { flex: 1, color: colors.primary, fontWeight: "900", fontSize: 15, textAlign: "right" },
  planChip: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  planChipText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  meta: { color: colors.textSecondary, textAlign: "right", marginTop: 4, fontSize: 13 },
  rowFoot: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  date: { color: colors.silverMuted, fontSize: 11 },
  badge: { fontSize: 11, fontWeight: "900", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, overflow: "hidden" },

  modalWrap: { flex: 1, backgroundColor: "rgba(2,12,27,0.95)", padding: 16, justifyContent: "center" },
  modalBox: { backgroundColor: colors.primary, borderRadius: 18, padding: 20, maxHeight: "88%", borderWidth: 1, borderColor: colors.silver },
  modalClose: { alignSelf: "flex-start", padding: 4 },
});

const detStyles = StyleSheet.create({
  title: { color: "#fff", fontSize: 20, fontWeight: "900", textAlign: "right", marginBottom: 12 },
  row: { flexDirection: "row-reverse", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)" },
  lbl: { color: colors.silver, fontWeight: "700", fontSize: 13 },
  val: { color: "#fff", fontSize: 13, fontWeight: "800", flex: 1, textAlign: "left", marginLeft: 10 },
  label: { color: colors.silver, fontWeight: "700", textAlign: "right", marginBottom: 6 },
  receipt: { width: "100%", height: 300, borderRadius: 12, backgroundColor: "#fff" },
  noReceipt: { color: colors.silverMuted, textAlign: "center", marginTop: 20, fontSize: 13 },
  actions: { flexDirection: "row-reverse", gap: 10, marginTop: 20 },
  btn: { flex: 1, flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 12 },
  btnText: { color: "#fff", fontWeight: "900", fontSize: 14 },
});
