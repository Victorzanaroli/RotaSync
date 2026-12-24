import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { useAppTheme } from "@/adapters/context/ThemeContext";

export default function AdminTabsLayout() {
  const { colors } = useAppTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "800",
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.borderStrong,
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Ao Vivo",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="radio" size={size} color={String(color ?? colors.textMuted)} />
          ),
        }}
      />
      <Tabs.Screen
        name="team"
        options={{
          title: "Equipe & Metas",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="people-outline"
              size={size}
              color={String(color ?? colors.textMuted)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="company"
        options={{
          title: "Empresa",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="business-outline"
              size={size}
              color={String(color ?? colors.textMuted)}
            />
          ),
        }}
      />
    </Tabs>
  );
}
