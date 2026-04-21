import React, { useState } from "react";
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

export default function AddGear() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState("1");
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("إذن مرفوض"); return; }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.6,
      base64: true,
      allowsEditing: true,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      setImage(`data:image/jpeg;base64,${res.assets[0].base64}`);
    }
  };

  const save = async () => {
    if (!title || !price || !category || !image) {
      Alert.alert("تنبيه", "أكمل الحقول المطلوبة والصورة"); return;
    }
    setLoading(true);
    try {
      await api.post("/gears", {
        title, description, price: parseFloat(price) || 0,
        category, image_base64: image, stock: parseInt(stock, 10) || 1,
      });
      Alert.alert("تم", "تمت إضافة القطعة", [{ text: "موافق", onPress: () => router.back() }]);
    } catch (e: any) {
      Alert.alert("خطأ", e?.response?.data?.detail || "تعذر الحفظ");
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <TouchableOpacity testID="add-gear-back" onPress={() => router.back()} style={{ alignSelf: "flex-end" }}>
            <MaterialCommunityIcons name="chevron-right" size={28} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.title}>إضافة كير جديد</Text>

          <TouchableOpacity testID="gear-pick-image" style={styles.imgPick} onPress={pickImage}>
            {image ? (
              <Image source={{ uri: image }} style={styles.img} />
            ) : (
              <View style={styles.imgPlaceholder}>
                <MaterialCommunityIcons name="image-plus" size={36} color={colors.silver} />
                <Text style={{ color: colors.silverMuted, marginTop: 8 }}>صورة المنتج *</Text>
              </View>
            )}
          </TouchableOpacity>

          <Text style={styles.label}>اسم الكير *</Text>
          <TextInput testID="gear-title-input" style={styles.input} value={title} onChangeText={setTitle} />
          <Text style={styles.label}>الفئة *</Text>
          <TextInput testID="gear-category-input" style={styles.input} value={category} onChangeText={setCategory} placeholder="فلاتر، زيوت، فرامل..." placeholderTextColor={colors.placeholder} />
          <Text style={styles.label}>السعر (ر.س) *</Text>
          <TextInput testID="gear-price-input" style={styles.input} value={price} onChangeText={setPrice} keyboardType="numeric" />
          <Text style={styles.label}>المخزون</Text>
          <TextInput testID="gear-stock-input" style={styles.input} value={stock} onChangeText={setStock} keyboardType="numeric" />
          <Text style={styles.label}>الوصف</Text>
          <TextInput testID="gear-description-input" style={[styles.input, { minHeight: 100, textAlignVertical: "top" }]} value={description} onChangeText={setDescription} multiline />

          <TouchableOpacity testID="gear-save-btn" style={styles.save} onPress={save} disabled={loading}>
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
  imgPick: { marginBottom: 12, alignItems: "center" },
  img: { width: "100%", height: 200, borderRadius: 16 },
  imgPlaceholder: { width: "100%", height: 200, borderRadius: 16, backgroundColor: colors.input, alignItems: "center", justifyContent: "center" },
  label: { color: colors.primary, fontWeight: "700", textAlign: "right", marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: colors.input, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, textAlign: "right", color: colors.primary },
  save: { backgroundColor: colors.action, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 20 },
  saveText: { color: "#fff", fontWeight: "900", fontSize: 16 },
});
