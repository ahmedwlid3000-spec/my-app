import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "./theme";

export function BlueBadge({ size = 14 }: { size?: number }) {
  return (
    <MaterialCommunityIcons name="check-decagram" size={size} color={colors.action} />
  );
}

export function CertifiedStars({ size = 12 }: { size?: number }) {
  return (
    <View style={styles.starsRow}>
      <MaterialCommunityIcons name="star" size={size} color={colors.rating} />
      <MaterialCommunityIcons name="star" size={size} color={colors.rating} />
    </View>
  );
}

const styles = StyleSheet.create({
  starsRow: { flexDirection: "row-reverse", gap: 1 },
});
