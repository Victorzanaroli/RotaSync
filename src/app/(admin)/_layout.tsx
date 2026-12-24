import { Stack } from "expo-router";
import React from "react";
import { useAppTheme } from "@/adapters/context/ThemeContext";

export const unstable_settings = {
  initialRouteName: "(tabs)",
};

export default function AdminRootLayout() {
  const { colors } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
