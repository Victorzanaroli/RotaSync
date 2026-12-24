import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { BackHandler, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GpsAppPreference } from "../../domain/entities/Courier";
import { BigButton } from "../../ui/BigButton";
import { CompactTopOrderBar } from "../../ui/CompactTopOrderBar";
import { LeafletRouteMap } from "../../ui/LeafletRouteMap";
import { SlideToConfirmButton } from "../../ui/SlideToConfirmButton";
import { useAuth } from "../context/AuthContext";
import { useDeliveryBatch } from "../context/DeliveryContext";
import { useAppTheme } from "../context/ThemeContext";
import { useCourierLocation } from "../hooks/useCourierLocation";
import { activeDeliveryStyles as styles } from "./ActiveDeliveryScreen.styles";

export function ActiveDeliveryScreen() {
  const router = useRouter();
  const { colors, themeMode } = useAppTheme();
  const { courier, company, updateTheme } = useAuth();
  const {
    batch,
    launchExternalNavigation,
    confirmCurrentStop,
    publishLiveLocation,
  } = useDeliveryBatch();

  const activeStop = batch?.activeStop ?? null;
  const courierLocation = useCourierLocation(Boolean(activeStop));

  const [isConfirming, setIsConfirming] = useState(false);
  const [routeCompletedBanner, setRouteCompletedBanner] = useState(false);

  const preferredGps: GpsAppPreference = courier?.preferredGps ?? "google_maps";
  const alternateGps: GpsAppPreference =
    preferredGps === "google_maps" ? "waze" : "google_maps";

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleGoBack();
      return true;
    });
    return () => sub.remove();
  }, [handleGoBack]);

  // Telemetria transparente LGPD: envia posição ao painel ADM SOMENTE enquanto em rota ativa
  useEffect(() => {
    if (!courierLocation || !activeStop) return;
    publishLiveLocation(courierLocation).catch(() => undefined);
  }, [courierLocation, activeStop, publishLiveLocation]);

  const handleOpenGps = async (gps: GpsAppPreference) => {
    await launchExternalNavigation(gps);
  };

  const handleConfirmStop = async () => {
    if (isConfirming || !activeStop) return;
    const wasStoreReturn = activeStop.isStoreReturn;
    setIsConfirming(true);
    try {
      await confirmCurrentStop(courierLocation);
      if (wasStoreReturn) {
        setRouteCompletedBanner(true);
      }
    } finally {
      setIsConfirming(false);
    }
  };

  if (routeCompletedBanner || !batch || !activeStop) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.completedContainer}>
          <Ionicons name="checkmark-done-circle" size={82} color={colors.paidBorder} />
          <Text style={[styles.completedTitle, { color: colors.textPrimary }]}>
            Rota Concluída na Base!
          </Text>
          <Text style={[styles.completedDesc, { color: colors.textSecondary }]}>
            Todas as entregas foram finalizadas e você retornou a{" "}
            {company?.name ?? "sua base"}. O compartilhamento de localização operacional
            foi encerrado automaticamente (LGPD).
          </Text>
          <BigButton
            testID="btn-back-to-new-batch"
            label="Iniciar Nova Fila de Entregas"
            iconName="receipt-outline"
            colors={colors}
            variant="primary"
            style={{ alignSelf: "stretch" }}
            onPress={() => router.replace("/")}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {/* 1. Barra Superior Compacta e Expansível (Cliente, Endereço, Status Pagamento, Itens) */}
      <CompactTopOrderBar
        stop={activeStop}
        progressLabel={batch.activeProgressLabel}
        colors={colors}
        onBackPress={handleGoBack}
      />

      {/* 2. Área Principal: Mapa Leaflet + Indicadores */}
      <View style={styles.mapArea}>
        <LeafletRouteMap
          themeMode={themeMode}
          colors={colors}
          companyBase={company?.baseInfo}
          stops={batch.stops}
          activeStopId={activeStop.id}
          polyline={batch.routePolyline}
          courierLocation={courierLocation}
        />

        {batch.totalDistanceKm > 0 ? (
          <View
            style={[
              styles.floatingMetricsPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderStrong,
              },
            ]}
          >
            <Ionicons name="speedometer-outline" size={15} color={colors.primary} />
            <Text style={[styles.metricsText, { color: colors.textPrimary }]}>
              {batch.totalDistanceKm.toFixed(1).replace(".", ",")} km • ~
              {batch.totalDurationMinutes} min
            </Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Alternar modo claro ou escuro do mapa"
          onPress={() => updateTheme(themeMode === "dark" ? "light" : "dark")}
          style={[
            styles.floatingThemeBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <Ionicons
            name={themeMode === "dark" ? "sunny" : "moon"}
            size={20}
            color={colors.primary}
          />
        </Pressable>
      </View>

      {/* 3. Rodapé: Aviso Transparente LGPD + Navegação Moto 1-Toque + Slide-to-Confirm */}
      <View
        style={[
          styles.bottomPanel,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.borderStrong,
          },
        ]}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Ionicons name="radio" size={13} color={colors.primary} />
          <Text style={{ fontSize: 11, fontWeight: "700", color: colors.textMuted }}>
            Rota ativa compartilhada com {company?.name ?? "a empresa"} (encerra ao finalizar)
          </Text>
        </View>

        <View style={styles.gpsRow}>
          <BigButton
            testID="btn-launch-preferred-gps"
            label={
              preferredGps === "google_maps"
                ? "Google Maps (Moto)"
                : "Navegar • Waze"
            }
            sublabel="1 toque • Botão de retorno no topo"
            iconName="navigate"
            colors={colors}
            variant={preferredGps === "google_maps" ? "googleMaps" : "waze"}
            style={styles.primaryGpsBtn}
            onPress={() => handleOpenGps(preferredGps)}
          />

          <Pressable
            testID="btn-launch-alternate-gps"
            accessibilityRole="button"
            accessibilityLabel={
              alternateGps === "waze" ? "Abrir no Waze" : "Abrir no Google Maps"
            }
            onPress={() => handleOpenGps(alternateGps)}
            style={[
              styles.altGpsBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderStrong,
              },
            ]}
          >
            <Ionicons
              name={alternateGps === "waze" ? "car-sport" : "map"}
              size={20}
              color={colors.primary}
            />
            <Text style={[styles.altGpsTitle, { color: colors.textPrimary }]}>
              {alternateGps === "waze" ? "Waze" : "Maps"}
            </Text>
            <Text style={[styles.altGpsSub, { color: colors.textMuted }]}>
              Alternar
            </Text>
          </Pressable>
        </View>

        <SlideToConfirmButton
          label={
            activeStop.isStoreReturn
              ? `Confirmar Retorno (${company?.name ?? "Base"})`
              : "Confirmar Entrega"
          }
          colors={colors}
          disabled={isConfirming}
          onConfirm={handleConfirmStop}
        />
      </View>
    </SafeAreaView>
  );
}
