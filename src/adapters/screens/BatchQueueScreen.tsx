import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DIVINO_SABOR_STORE } from "../../domain/constants/store";
import { BigButton } from "../../ui/BigButton";
import { PaymentBadge } from "../../ui/PaymentBadge";
import { useAuth } from "../context/AuthContext";
import { useDeliveryBatch } from "../context/DeliveryContext";
import { useAppTheme } from "../context/ThemeContext";
import { batchQueueStyles as styles } from "./BatchQueueScreen.styles";

export function BatchQueueScreen() {
  const router = useRouter();
  const { colors, themeMode } = useAppTheme();
  const { courier, updateTheme } = useAuth();
  const {
    batch,
    isProcessingOcr,
    ocrProgressText,
    isOptimizingRoute,
    captureSingleReceiptFromCamera,
    importMultipleReceiptsFromGallery,
    removeStop,
    optimizeAndStartRoute,
    resetBatch,
    setPendingDraft,
  } = useDeliveryBatch();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const customerStops = batch?.customerStops ?? [];
  const isRouteInProgress = batch?.status === "IN_PROGRESS" && Boolean(batch?.activeStop);

  const handleCameraScan = async () => {
    setErrorMsg(null);
    try {
      const draft = await captureSingleReceiptFromCamera();
      if (draft) {
        router.push("/order-editor");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Falha ao abrir a câmera.");
    }
  };

  const handleGalleryMultiScan = async () => {
    setErrorMsg(null);
    try {
      const result = await importMultipleReceiptsFromGallery();
      if (result.needsManualReviewDraft) {
        router.push("/order-editor");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Falha ao ler fotos da galeria.");
    }
  };

  const handleManualEntry = () => {
    setErrorMsg(null);
    setPendingDraft(null);
    router.push("/order-editor");
  };

  const handleOptimizeAndGo = async () => {
    setErrorMsg(null);
    try {
      await optimizeAndStartRoute();
      router.push("/active-delivery");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao otimizar a rota.");
    }
  };

  const handleConfirmClearBatch = () => {
    Alert.alert(
      "Limpar fila de pedidos?",
      "Isso removerá as notinhas atuais para iniciar um novo carregamento.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Limpar Fila",
          style: "destructive",
          onPress: () => {
            resetBatch().catch(() => undefined);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {/* Cabeçalho com Logo da Loja + Troca Instantânea de Tema */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.headerLeft}>
          <Image
            source={require("../../../assets/images/logo.png")}
            style={styles.headerLogo}
            contentFit="contain"
          />
          <View style={{ flexShrink: 1 }}>
            <Text
              style={[styles.headerTitle, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              RoatSync
            </Text>
            <Text
              style={[styles.headerSub, { color: colors.primary }]}
              numberOfLines={1}
            >
              Divino Sabor • {courier?.username ?? "Entregador"} •{" "}
              {courier?.preferredGps === "waze" ? "Waze" : "Maps"}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Alternar tema escuro ou claro"
          onPress={() => updateTheme(themeMode === "dark" ? "light" : "dark")}
          style={[
            styles.themeIconBtn,
            {
              backgroundColor: colors.surfaceElevated,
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

      <ScrollView contentContainerStyle={styles.listContent}>
        {/* Banner de Retomada Rápida se já houver rota ativa em andamento */}
        {isRouteInProgress ? (
          <View
            style={[
              styles.activeRouteBanner,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
          >
            <Text style={[styles.activeBannerTitle, { color: colors.textPrimary }]}>
              🛵 Rota em Andamento ({batch?.activeProgressLabel})
            </Text>
            <Text style={[styles.activeBannerDesc, { color: colors.textSecondary }]}>
              Próxima parada: {batch?.activeStop?.address.raw}
            </Text>
            <BigButton
              testID="btn-resume-active-delivery"
              label="Abrir Tela de Entrega Ativa"
              iconName="navigate"
              colors={colors}
              variant="primary"
              onPress={() => router.push("/active-delivery")}
            />
          </View>
        ) : null}

        {/* Ações de Captura de Notinhas */}
        <View
          style={[
            styles.captureCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.captureSectionTitle, { color: colors.textSecondary }]}>
            ADICIONAR NOTINHAS (EM QUALQUER ORDEM)
          </Text>

          <BigButton
            testID="btn-camera-receipt"
            label="Fotografar Notinha"
            sublabel="Extrai endereço, itens e pagamento"
            iconName="camera"
            colors={colors}
            variant="primary"
            disabled={isProcessingOcr || isOptimizingRoute}
            onPress={handleCameraScan}
          />

          <View style={styles.secondaryRow}>
            <BigButton
              testID="btn-gallery-receipts"
              label="Várias Fotos"
              iconName="images-outline"
              colors={colors}
              variant="secondary"
              compact
              disabled={isProcessingOcr || isOptimizingRoute}
              style={{ flex: 1 }}
              onPress={handleGalleryMultiScan}
            />
            <BigButton
              testID="btn-manual-order"
              label="+ Manual"
              iconName="create-outline"
              colors={colors}
              variant="secondary"
              compact
              disabled={isProcessingOcr || isOptimizingRoute}
              style={{ flex: 1 }}
              onPress={handleManualEntry}
            />
          </View>
        </View>

        {/* Estado Loading OCR */}
        {isProcessingOcr ? (
          <View
            style={[
              styles.ocrLoadingBox,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
          >
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.ocrLoadingText, { color: colors.textPrimary }]}>
              {ocrProgressText ?? "Processando imagem da notinha..."}
            </Text>
          </View>
        ) : null}

        {/* Estado Erro */}
        {errorMsg ? (
          <View
            style={[
              styles.errorAlert,
              {
                backgroundColor: colors.chargeBg,
                borderColor: colors.chargeBorder,
              },
            ]}
          >
            <Ionicons name="alert-circle" size={20} color={colors.chargeText} />
            <Text style={[styles.errorAlertText, { color: colors.chargeText }]}>
              {errorMsg}
            </Text>
          </View>
        ) : null}

        {/* Cabeçalho da Lista */}
        <View style={styles.queueHeaderRow}>
          <Text style={[styles.queueTitle, { color: colors.textPrimary }]}>
            Pedidos na Bag ({customerStops.length})
          </Text>
          {customerStops.length > 0 ? (
            <Pressable onPress={handleConfirmClearBatch} hitSlop={8}>
              <Text style={[styles.clearText, { color: colors.danger }]}>
                Limpar Fila
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Empty State orientativo (agent-design.md Passo 6) */}
        {customerStops.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderStrong,
              },
            ]}
          >
            <Ionicons name="receipt-outline" size={42} color={colors.primary} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              Nenhuma notinha escaneada ainda
            </Text>
            <Text style={[styles.emptySteps, { color: colors.textSecondary }]}>
              1. Tire foto das notinhas na bancada sem se preocupar com a ordem.{"\n"}
              2. O app calcula a sequência mais rápida em Varginha e o retorno à loja.{"\n"}
              3. Guarde as notinhas secas e navegue em 1 toque!
            </Text>
          </View>
        ) : (
          <>
            {customerStops.map((stop, idx) => (
              <View
                key={stop.id}
                style={[
                  styles.stopCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      stop.status === "ACTIVE" ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={styles.stopTopRow}>
                  <View style={styles.stopBadgeGroup}>
                    <View
                      style={[
                        styles.seqCircle,
                        { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text style={[styles.seqText, { color: colors.onPrimary }]}>
                        {idx + 1}
                      </Text>
                    </View>
                    <Text
                      style={[styles.stopOrderLabel, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {stop.orderNumber ? `Pedido #${stop.orderNumber}` : "Entrega"}
                      {stop.customerName ? ` • ${stop.customerName}` : ""}
                    </Text>
                  </View>

                  <View style={styles.stopActions}>
                    <Pressable
                      accessibilityLabel="Editar pedido"
                      onPress={() => {
                        setPendingDraft(null);
                        router.push({
                          pathname: "/order-editor",
                          params: { stopId: stop.id },
                        });
                      }}
                      style={[
                        styles.smallActionBtn,
                        { backgroundColor: colors.surfaceElevated },
                      ]}
                    >
                      <Ionicons
                        name="create-outline"
                        size={18}
                        color={colors.textPrimary}
                      />
                    </Pressable>

                    <Pressable
                      accessibilityLabel="Remover pedido"
                      onPress={() => removeStop(stop.id)}
                      style={[
                        styles.smallActionBtn,
                        { backgroundColor: colors.dangerSoft },
                      ]}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>

                <Text style={[styles.stopAddress, { color: colors.textPrimary }]}>
                  {stop.address.fullDisplay}
                </Text>

                <Text
                  style={[styles.stopItemsPreview, { color: colors.textSecondary }]}
                  numberOfLines={2}
                >
                  {stop.itemsSummary.join(" • ")}
                </Text>

                <View style={styles.stopFooterRow}>
                  <PaymentBadge payment={stop.payment} colors={colors} />
                  <Text
                    style={[
                      styles.geoTag,
                      {
                        color: stop.coordinates ? colors.paidText : colors.textMuted,
                      },
                    ]}
                  >
                    {stop.coordinates ? "📍 Mapa OK" : "🔎 Busca direta no GPS"}
                  </Text>
                </View>
              </View>
            ))}

            {/* Parada Final Automática: Retorno à Loja Divino Sabor */}
            <View
              style={[
                styles.storeReturnPreview,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.borderStrong,
                },
              ]}
            >
              <Ionicons name="storefront" size={24} color={colors.primary} />
              <View style={styles.storeReturnTextWrap}>
                <Text style={[styles.storeReturnTitle, { color: colors.textPrimary }]}>
                  Destino Final Automático: Retorno à Loja
                </Text>
                <Text style={[styles.storeReturnAddr, { color: colors.textSecondary }]}>
                  {DIVINO_SABOR_STORE.addressRaw}
                </Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Rodapé Fixo: Otimizar Ordem via OSRM e Iniciar Entregas */}
      {customerStops.length > 0 ? (
        <View
          style={[
            styles.bottomDock,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.borderStrong,
            },
          ]}
        >
          <BigButton
            testID="btn-optimize-start-route"
            label={
              isRouteInProgress
                ? `Recalcular Melhor Ordem (${customerStops.length})`
                : `Calcular Melhor Rota e Sair (${customerStops.length})`
            }
            sublabel="Ordena via OSRM + inclui retorno à Divino Sabor"
            iconName="flash"
            colors={colors}
            variant="primary"
            loading={isOptimizingRoute}
            onPress={handleOptimizeAndGo}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
