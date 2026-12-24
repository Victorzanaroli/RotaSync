import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/adapters/context/AuthContext";
import { DeliveryProvider } from "@/adapters/context/DeliveryContext";
import { ThemeProvider, useAppTheme } from "@/adapters/context/ThemeContext";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const router = useRouter();
  const { courier, isLoadingSession } = useAuth();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (!isLoadingSession) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [isLoadingSession]);

  // Ao tocar na notificação fixa no topo ("Voltar ao RotaSync"), leva direto à Entrega Ativa
  useEffect(() => {
    if (Platform.OS === "web" || !courier || courier.isAdmin || !courier.isApproved) {
      return;
    }
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const targetRoute = response.notification.request.content.data?.route;
      if (targetRoute === "/active-delivery") {
        router.navigate("/active-delivery");
      }
    });
    return () => {
      sub.remove();
    };
  }, [courier, router]);

  if (isLoadingSession) {
    return null;
  }

  const isAdmin = Boolean(courier && courier.isAdmin);
  const isApprovedCourier = Boolean(courier && !courier.isAdmin && courier.isApproved);
  const isPendingOrBlockedCourier = Boolean(
    courier && !courier.isAdmin && !courier.isApproved
  );

  return (
    <>
      <StatusBar style={colors.statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={isAdmin}>
          <Stack.Screen name="(admin)" />
        </Stack.Protected>

        <Stack.Protected guard={isApprovedCourier}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>

        <Stack.Protected guard={isPendingOrBlockedCourier}>
          <Stack.Screen name="pending-approval" />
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
