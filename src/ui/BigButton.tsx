import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { AppThemeColors } from "./theme/colors";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "googleMaps"
  | "waze"
  | "danger"
  | "ghost";

export interface BigButtonProps {
  label: string;
  sublabel?: string;
  onPress: () => void;
  colors: AppThemeColors;
  variant?: ButtonVariant;
  iconName?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function BigButton({
  label,
  sublabel,
  onPress,
  colors,
  variant = "primary",
  iconName,
  loading = false,
  disabled = false,
  compact = false,
  style,
  testID,
}: BigButtonProps) {
  const palette = getVariantColors(variant, colors);
  const isDisabled = disabled || loading;

  const handlePress = () => {
    if (isDisabled) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    }
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={handlePress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compactHeight : styles.gloveHeight,
        {
          backgroundColor: pressed ? palette.pressedBg : palette.bg,
          borderColor: palette.border,
          borderWidth: palette.borderWidth,
          opacity: isDisabled ? 0.52 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <View style={styles.row}>
          {iconName ? (
            <Ionicons name={iconName} size={compact ? 20 : 24} color={palette.text} />
          ) : null}
          <View style={styles.textWrap}>
            <Text
              style={[
                styles.label,
                compact && styles.labelCompact,
                { color: palette.text },
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
            {sublabel ? (
              <Text
                style={[styles.sublabel, { color: palette.text, opacity: 0.86 }]}
                numberOfLines={1}
              >
                {sublabel}
              </Text>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

function getVariantColors(variant: ButtonVariant, colors: AppThemeColors) {
  switch (variant) {
    case "primary":
      return {
        bg: colors.primary,
        pressedBg: colors.primaryPressed,
        text: colors.onPrimary,
        border: colors.primary,
        borderWidth: 0,
      };
    case "googleMaps":
      return {
        bg: colors.googleMapsBg,
        pressedBg: "#1E40AF",
        text: colors.googleMapsText,
        border: colors.googleMapsBg,
        borderWidth: 0,
      };
    case "waze":
      return {
        bg: colors.wazeBg,
        pressedBg: "#0E7490",
        text: colors.wazeText,
        border: colors.wazeBg,
        borderWidth: 0,
      };
    case "danger":
      return {
        bg: colors.dangerSoft,
        pressedBg: colors.chargeBg,
        text: colors.danger,
        border: colors.danger,
        borderWidth: 1.5,
      };
    case "ghost":
      return {
        bg: "transparent",
        pressedBg: colors.surfaceElevated,
        text: colors.textSecondary,
        border: "transparent",
        borderWidth: 0,
      };
    case "secondary":
    default:
      return {
        bg: colors.surfaceElevated,
        pressedBg: colors.border,
        text: colors.textPrimary,
        border: colors.borderStrong,
        borderWidth: 1.5,
      };
  }
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 16,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  gloveHeight: {
    minHeight: 58,
    paddingVertical: 12,
  },
  compactHeight: {
    minHeight: 46,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  textWrap: {
    alignItems: "center",
    flexShrink: 1,
  },
  label: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  labelCompact: {
    fontSize: 15,
    fontWeight: "700",
  },
  sublabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 1,
  },
});
