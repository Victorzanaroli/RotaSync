import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";

export interface RotaSyncLogoProps {
  size?: number;
}

/**
 * Marca vetorial própria e escalável do RotaSync (independente de segmento/loja):
 * Combina o pino de roteirização + anel de sincronização em Obsidian Navy, Esmeralda e Ciano.
 */
export function RotaSyncLogo({ size = 64 }: RotaSyncLogoProps) {
  const radius = Math.round(size * 0.25);
  const ringSize = Math.round(size * 0.72);
  const iconSize = Math.round(size * 0.42);
  const dotSize = Math.max(8, Math.round(size * 0.16));

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: radius,
        },
      ]}
    >
      <View
        style={[
          styles.syncRing,
          {
            width: ringSize,
            height: ringSize,
            borderRadius: ringSize / 2,
            borderWidth: Math.max(2, Math.round(size * 0.045)),
          },
        ]}
      >
        <Ionicons name="navigate" size={iconSize} color="#F8FAFC" />
      </View>
      <View
        style={[
          styles.syncDot,
          {
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            right: Math.round(size * 0.13),
            bottom: Math.round(size * 0.13),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#0B1324",
    borderWidth: 2,
    borderColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    shadowColor: "#10B981",
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  syncRing: {
    borderTopColor: "#38BDF8",
    borderRightColor: "#10B981",
    borderBottomColor: "#10B981",
    borderLeftColor: "#38BDF8",
    alignItems: "center",
    justifyContent: "center",
  },
  syncDot: {
    position: "absolute",
    backgroundColor: "#38BDF8",
    borderWidth: 2,
    borderColor: "#0B1324",
  },
});
