import { Link, Stack } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/adapters/context/ThemeContext";

export default function NotFoundRoute() {
  const { colors } = useAppTheme();

  return (
    <>
      <Stack.Screen options={{ title: "Página não encontrada" }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          Tela não encontrada
        </Text>
        <Link href="/" style={[styles.link, { color: colors.primary }]}>
          Voltar para as Entregas
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
  },
  link: {
    fontSize: 16,
    fontWeight: "800",
  },
});
