import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/adapters/context/AuthContext";
import { DeliveryProvider } from "@/adapters/context/DeliveryContext";
import { ThemeProvider, useAppTheme } from "@/adapters/context/ThemeContext";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const { courier, isLoadingSession } = useAuth();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (!isLoadingSession) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [isLoadingSession]);

  if (isLoadingSession) {
    return null;
  }

  return (
    <>
      <StatusBar style={colors.statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={Boolean(courier)}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>

        <Stack.Protected guard={!courier}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <DeliveryProvider>
              <RootNavigator />
            </DeliveryProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
