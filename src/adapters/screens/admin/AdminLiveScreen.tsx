import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatBrlCents } from "../../../domain/value-objects/PaymentInfo";
import { AdminLiveMap } from "../../../ui/AdminLiveMap";
import { RotaSyncLogo } from "../../../ui/RotaSyncLogo";
import { useAuth } from "../../context/AuthContext";
import { useAppTheme } from "../../context/ThemeContext";
import { useAdminDashboard } from "../../hooks/useAdminDashboard";

export function AdminLiveScreen() {
  const router = useRouter();
  const { colors, themeMode } = useAppTheme();
  const { updateTheme } = useAuth();
  const { snapshot, isLoading, error, reload } = useAdminDashboard();

  const overview = snapshot?.overview;
  const company = snapshot?.company;
  const liveCouriers = snapshot?.liveCouriers ?? [];
  const recentBatches = snapshot?.recentBatches ?? [];

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {/* Cabeçalho Administrativo */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.headerLeft}>
          <RotaSyncLogo size={40} />
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {company?.name ?? "RotaSync ADM"}
            </Text>
            <Text style={[styles.headerSub, { color: colors.primary }]} numberOfLines={1}>
              Painel Administrativo • Cód: {company?.inviteCode ?? "---"}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            onPress={reload}
            style={[
              styles.iconBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.borderStrong },
            ]}
          >
            <Ionicons name="refresh" size={19} color={colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => updateTheme(themeMode === "dark" ? "light" : "dark")}
            style={[
              styles.iconBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.borderStrong },
            ]}
          >
            <Ionicons
              name={themeMode === "dark" ? "sunny" : "moon"}
              size={19}
              color={colors.primary}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={reload}
            tintColor={colors.primary}
          />
        }
      >
        {isLoading && !snapshot ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              Carregando operação ao vivo...
            </Text>
          </View>
        ) : null}

        {error ? (
          <View
            style={[
              styles.alertCard,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
            ]}
          >
            <Ionicons name="alert-circle" size={20} color={colors.danger} />
            <Text style={[styles.alertText, { color: colors.danger }]}>{error}</Text>
          </View>
        ) : null}

        {/* Alerta de Entregadores Aguardando Aprovação */}
        {(overview?.pendingApprovalsCount ?? 0) > 0 ? (
          <Pressable
            onPress={() => router.navigate("/team")}
            style={[
              styles.pendingBanner,
              {
                backgroundColor: colors.warningBg,
                borderColor: colors.warningBorder,
              },
            ]}
          >
            <Ionicons name="person-add" size={22} color={colors.warningText} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.pendingTitle, { color: colors.warningText }]}>
                {overview!.pendingApprovalsCount} entregador(es) aguardando aprovação
              </Text>
              <Text style={[styles.pendingSub, { color: colors.warningText }]}>
                Toque aqui para revisar e liberar acesso na aba Equipe
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.warningText} />
          </Pressable>
        ) : null}

        {/* Grid de Contabilizadores Rápidos */}
        <View style={styles.kpiGrid}>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.kpiValue, { color: colors.primary }]}>
              {overview?.activeRoutesCount ?? 0}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              Motoboys em Rota
            </Text>
          </View>

          <View
            style={[
              styles.kpiCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.kpiValue, { color: colors.accent }]}>
              {overview?.activeOrdersOutCount ?? 0}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              Pedidos Saindo
            </Text>
          </View>

          <View
            style={[
              styles.kpiCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.kpiValue, { color: colors.paidText }]}>
              {overview?.deliveriesToday ?? 0}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              Entregas Hoje
            </Text>
          </View>

          <View
            style={[
              styles.kpiCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text
              style={[styles.kpiValueSmall, { color: colors.chargeText }]}
              numberOfLines={1}
            >
              {formatBrlCents(overview?.activeAmountToChargeCents ?? 0)}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              A Cobrar na Rua
            </Text>
          </View>
        </View>

        {/* Mapa Ao Vivo dos Motoboys em Rota */}
        {company ? (
          <View
            style={[
              styles.mapCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <View style={styles.titleIconRow}>
                <Ionicons name="radio" size={18} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Acompanhamento Ao Vivo
                </Text>
              </View>
              <Text style={[styles.liveCountTag, { color: colors.primary }]}>
                {liveCouriers.length} ativo(s)
              </Text>
            </View>

            <View style={styles.mapHeightBox}>
              <AdminLiveMap
                themeMode={themeMode}
                colors={colors}
                companyBase={company.baseInfo}
                liveCouriers={liveCouriers}
              />
            </View>

            <Text style={[styles.lgpdFoot, { color: colors.textMuted }]}>
              🔒 LGPD: Exibe localização operacional apenas de motoboys com rota ativa.
            </Text>

            {liveCouriers.length > 0 ? (
              <View style={{ gap: 8, marginTop: 4 }}>
                {liveCouriers.map((lc) => (
                  <View
                    key={lc.courierId}
                    style={[
                      styles.liveCourierRow,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderStrong,
                      },
                    ]}
                  >
                    <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.liveCourierName, { color: colors.textPrimary }]}>
                        {lc.username} • {lc.activeProgressLabel}
                      </Text>
                      <Text
                        style={[styles.liveCourierAddr, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        📍 {lc.currentDestinationAddress}
                      </Text>
                    </View>
                    <Text style={[styles.liveRatio, { color: colors.primary }]}>
                      {lc.completedStopsInBatch}/{lc.totalStopsInBatch}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Expedições — O que está saindo da empresa */}
        <View style={{ gap: 10 }}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Expedições da Empresa (Saídas Recentes)
          </Text>

          {recentBatches.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: colors.borderStrong },
              ]}
            >
              <Ionicons name="cube-outline" size={38} color={colors.primary} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Nenhuma saída registrada ainda
              </Text>
              <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                Compartilhe o código{" "}
                <Text style={{ fontWeight: "900", color: colors.primary }}>
                  {company?.inviteCode}
                </Text>{" "}
                com seus entregadores ou cadastre-os na aba Equipe. Assim que saírem com
                pedidos, tudo aparecerá aqui em tempo real.
              </Text>
            </View>
          ) : (
            recentBatches.map((batch) => {
              const isInProgress = batch.status === "IN_PROGRESS";
              const isCompleted = batch.status === "COMPLETED";
              const chargeTotal = batch.customerStops.reduce(
                (acc, s) => acc + (!s.payment.isPaid ? (s.payment.amountCents ?? 0) : 0),
                0
              );

              return (
                <View
                  key={batch.id}
                  style={[
                    styles.batchCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: isInProgress ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <View style={styles.batchHeader}>
                    <Text style={[styles.batchCourier, { color: colors.textPrimary }]}>
                      🛵 {batch.courierName || "Entregador"}
                    </Text>
                    <View
                      style={[
                        styles.statusChip,
                        {
                          backgroundColor: isInProgress
                            ? colors.primarySoft
                            : isCompleted
                              ? colors.paidBg
                              : colors.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusChipText,
                          {
                            color: isInProgress
                              ? colors.primary
                              : isCompleted
                                ? colors.paidText
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        {isInProgress
                          ? batch.activeProgressLabel
                          : isCompleted
                            ? "CONCLUÍDA"
                            : "MONTANDO BAG"}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.batchStats, { color: colors.textSecondary }]}>
                    {batch.completedCustomerStopsCount} de {batch.customerStops.length}{" "}
                    entregas concluídas
                    {batch.totalDistanceKm > 0
                      ? ` • ${batch.totalDistanceKm.toFixed(1).replace(".", ",")} km`
                      : ""}
                    {chargeTotal > 0 ? ` • Cobrar: ${formatBrlCents(chargeTotal)}` : ""}
                  </Text>

                  {batch.customerStops.slice(0, 3).map((stop, idx) => (
                    <Text
                      key={stop.id}
                      style={[styles.batchStopLine, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {stop.status === "COMPLETED" ? "✅" : "⏳"} {idx + 1}.{" "}
                      {stop.customerName ? `${stop.customerName} — ` : ""}
                      {stop.address.raw} ({stop.payment.isPaid ? "PAGO" : "COBRAR"})
                    </Text>
                  ))}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  headerTitle: { fontSize: 17, fontWeight: "900" },
  headerSub: { fontSize: 12, fontWeight: "800" },
  headerRight: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { padding: 16, gap: 16, paddingBottom: 36 },
  loadingWrap: { paddingVertical: 24, alignItems: "center", gap: 8 },
  mutedText: { fontSize: 13, fontWeight: "600", textAlign: "center", lineHeight: 19 },
  alertCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  alertText: { flex: 1, fontSize: 13, fontWeight: "700" },
  pendingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  pendingTitle: { fontSize: 15, fontWeight: "900" },
  pendingSub: { fontSize: 12, fontWeight: "700", opacity: 0.9 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: {
    width: "48%",
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  kpiValue: { fontSize: 28, fontWeight: "900" },
  kpiValueSmall: { fontSize: 21, fontWeight: "900", paddingTop: 4 },
  kpiLabel: { fontSize: 12, fontWeight: "800" },
  mapCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleIconRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionTitle: { fontSize: 16, fontWeight: "900" },
  liveCountTag: { fontSize: 13, fontWeight: "900" },
  mapHeightBox: { height: 240, borderRadius: 16, overflow: "hidden" },
  lgpdFoot: { fontSize: 11, fontWeight: "700" },
  liveCourierRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  liveCourierName: { fontSize: 14, fontWeight: "800" },
  liveCourierAddr: { fontSize: 12, fontWeight: "600" },
  liveRatio: { fontSize: 14, fontWeight: "900" },
  emptyBox: {
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: "900", textAlign: "center" },
  batchCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 6,
  },
  batchHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  batchCourier: { fontSize: 16, fontWeight: "900" },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusChipText: { fontSize: 11, fontWeight: "900" },
  batchStats: { fontSize: 13, fontWeight: "700" },
  batchStopLine: { fontSize: 12, fontWeight: "600" },
});
