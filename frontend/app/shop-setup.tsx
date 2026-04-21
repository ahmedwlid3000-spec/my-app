import React, { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator,
  Alert, KeyboardAvoidingView, Platform, Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api } from "../src/api";
import { colors } from "../src/theme";

export default function ShopSetup() {
  const router = useRouter();
  const [shopName, setShopName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState("");
  const [loading, setLoading] = useState(false);
  const [init, setInit] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.get("/mechanics/me/shop");
        if (r.data) {
          setShopName(r.data.shop_name);
          setSpecialty(r.data.specialty);
          setCity(r.data.city);
          setAddress(r.data.address || "");
          setBio(r.data.bio || "");
          setAvatar(r.data.avatar_base64 || "");
        }
      } finally { setInit(false); }
    })();
  }, []);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("إذن مرفوض", "يجب السماح بالوصول للصور"); return; }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.6,
      base64: true,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!res.canceled && res.assets[0]?.base64) {
      setAvatar(`data:image/jpeg;base64,${res.assets[0].base64}`);
    }
  };

  const save = async () => {
    if (!shopName || !specialty || !city) { Alert.alert("تنبيه", "أكمل الحقول المطلوبة"); return; }
    setLoading(true);
    try {
      await api.post("/mechanics/shop", {
        shop_name: shopName, specialty, city, address, bio, avatar_base64: avatar,
      });
      Alert.alert("تم", "تم حفظ بيانات المحل", [{ text: "موافق", onPress: () => router.back() }]);
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر الحفظ");
    } finally { setLoading(false); }
  };

  if (init) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.action} /></View>;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <TouchableOpacity testID="shop-back" onPress={() => router.back()} style={{ alignSelf: "flex-end" }}>
            <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.title}>بيانات المحل</Text>

          <TouchableOpacity testID="shop-pick-image" style={styles.avatarPick} onPress={pickImage}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <MaterialCommunityIcons name="camera-plus" size={28} color={colors.silver} />
                <Text style={{ color: colors.silverMuted, marginTop: 6, fontSize: 12 }}>صورة المحل</Text>
              </View>
            )}
          </TouchableOpacity>

          <Text style={styles.label}>اسم المحل *</Text>
          <TextInput testID="shop-name" style={styles.input} value={shopName} onChangeText={setShopName} />
          <Text style={styles.label}>التخصص *</Text>
          <TextInput testID="shop-specialty" style={styles.input} value={specialty} onChangeText={setSpecialty} placeholder="مثل: محركات، كهرباء..." placeholderTextColor={colors.placeholder} />
          <Text style={styles.label}>المدينة *</Text>
          <TextInput testID="shop-city" style={styles.input} value={city} onChangeText={setCity} />
          <Text style={styles.label}>العنوان</Text>
          <TextInput testID="shop-address" style={styles.input} value={address} onChangeText={setAddress} />
          <Text style={styles.label}>نبذة</Text>
          <TextInput testID="shop-bio" style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]} value={bio} onChangeText={setBio} multiline />

          <TouchableOpacity testID="shop-save" style={styles.save} onPress={save} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>حفظ</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 26, fontWeight: "900", color: colors.primary, textAlign: "right", marginVertical: 16 },
  avatarPick: { alignSelf: "center", marginBottom: 16 },
  avatar: { width: 120, height: 120, borderRadius: 24 },
  avatarPlaceholder: { width: 120, height: 120, borderRadius: 24, backgroundColor: colors.input, alignItems: "center", justifyContent: "center" },
  label: { color: colors.primary, fontWeight: "700", textAlign: "right", marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: colors.input, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, textAlign: "right", color: colors.primary },
  save: { backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 20 },
  saveText: { color: "#fff", fontWeight: "900", fontSize: 16 },
});
