import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { PaymentInfo } from "../domain/value-objects/PaymentInfo";
import { AppThemeColors } from "./theme/colors";

export interface PaymentBadgeProps {
  payment: PaymentInfo;
  colors: AppThemeColors;
  isStoreReturn?: boolean;
}

export function PaymentBadge({ payment, colors, isStoreReturn = false }: PaymentBadgeProps) {
  if (isStoreReturn) {
    return (
      <View
        style={[
          styles.badge,
          {
            backgroundColor: colors.primarySoft,
            borderColor: colors.primary,
          },
        ]}
      >
        <Ionicons name="storefront" size={15} color={colors.primary} />
        <Text style={[styles.text, { color: colors.primary }]}>BASE DIVINO SABOR</Text>
      </View>
    );
  }

  const isPaid = payment.isPaid;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: isPaid ? colors.paidBg : colors.chargeBg,
          borderColor: isPaid ? colors.paidBorder : colors.chargeBorder,
        },
      ]}
    >
      <Ionicons
        name={isPaid ? "checkmark-circle" : "alert-circle"}
        size={16}
        color={isPaid ? colors.paidText : colors.chargeText}
      />
      <Text
        style={[
          styles.text,
          { color: isPaid ? colors.paidText : colors.chargeText },
        ]}
        numberOfLines={1}
      >
        {payment.badgeLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  text: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
});
