import { Stack } from "expo-router";
import React from "react";
import { useAppTheme } from "@/adapters/context/ThemeContext";

export const unstable_settings = {
  initialRouteName: "(tabs)",
};

export default function ProtectedAppLayout() {
  const { colors } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="active-delivery"
        options={{
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="order-editor"
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
    </Stack>
  );
}
