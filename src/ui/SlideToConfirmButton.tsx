import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppThemeColors } from "./theme/colors";

export interface SlideToConfirmButtonProps {
  label: string;
  onConfirm: () => void;
  colors: AppThemeColors;
  disabled?: boolean;
  testID?: string;
}

const THUMB_SIZE = 54;
const TRACK_PADDING = 5;

/**
 * Ação de Confirmação no Rodapé protegida contra gotas de chuva (SPEC 4.4.3):
 * Exige deslizar o polegar até o fim da trilha (ou manter pressionado em modo de acessibilidade)
 * para evitar confirmações acidentais com tela molhada no suporte da moto.
 */
export function SlideToConfirmButton({
  label,
  onConfirm,
  colors,
  disabled = false,
  testID = "slide-to-confirm-delivery",
}: SlideToConfirmButtonProps) {
  const [trackWidth, setTrackWidth] = useState(320);
  const translateX = useRef(new Animated.Value(0)).current;
  const maxSlide = Math.max(60, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);

  const triggerConfirm = () => {
    if (disabled) return;
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
    Animated.timing(translateX, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
    onConfirm();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onMoveShouldSetPanResponder: (_, g) => !disabled && Math.abs(g.dx) > 5,
      onPanResponderMove: (_, gestureState) => {
        const clamped = Math.max(0, Math.min(gestureState.dx, maxSlide));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx >= maxSlide * 0.75) {
          triggerConfirm();
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 6,
          }).start();
        }
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.track,
        {
          backgroundColor: colors.paidBg,
          borderColor: colors.paidBorder,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      {/* Fallback acessível por toque longo (leitores de tela / testes automatizados) */}
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}. Deslize para a direita ou segure por 1 segundo para confirmar.`}
        delayLongPress={700}
        onLongPress={triggerConfirm}
        disabled={disabled}
        style={styles.centerLabelWrap}
      >
        <Text style={[styles.trackLabel, { color: colors.paidText }]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.trackHint, { color: colors.paidText }]}>
          Deslize → (ou segure 1s)
        </Text>
      </Pressable>

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.thumb,
          {
            backgroundColor: colors.paidBorder,
            transform: [{ translateX }],
          },
        ]}
      >
        <Ionicons name="checkmark-done" size={26} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: THUMB_SIZE + TRACK_PADDING * 2,
    borderRadius: 18,
    borderWidth: 2,
    justifyContent: "center",
    padding: TRACK_PADDING,
    position: "relative",
    overflow: "hidden",
  },
  centerLabelWrap: {
    position: "absolute",
    left: THUMB_SIZE + 14,
    right: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  trackLabel: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  trackHint: {
    fontSize: 11,
    fontWeight: "700",
    opacity: 0.85,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
});
