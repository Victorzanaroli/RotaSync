import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DeliveryStop } from "../domain/entities/DeliveryStop";
import { PaymentBadge } from "./PaymentBadge";
import { AppThemeColors } from "./theme/colors";

export interface CompactTopOrderBarProps {
  stop: DeliveryStop;
  progressLabel: string;
  colors: AppThemeColors;
  onBackPress: () => void;
}

/**
 * Barra Superior Compacta e Expansível (SPEC 4.4.1):
 * - Estado recolhido (padrão): Ocupa mínimo espaço vertical no topo para priorizar o mapa,
 *   exibindo parada ("Entrega 1 de 3" ou "Retorno à Loja"), endereço, badge de pagamento
 *   e botão compacto para expandir os detalhes.
 * - Estado expandido (1 toque): Abre rapidamente a lista completa de pizzas, sabores,
 *   bebidas, troco e observações sem sair da tela de entrega.
 */
export function CompactTopOrderBar({
  stop,
  progressLabel,
  colors,
  onBackPress,
}: CompactTopOrderBarProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.borderStrong,
        },
      ]}
    >
      {/* Linha 1: Voltar + Indicador da Parada + Botão Expandir */}
      <View style={styles.topRow}>
        <View style={styles.leftTopGroup}>
          <Pressable
            onPress={onBackPress}
            accessibilityRole="button"
            accessibilityLabel="Voltar para a fila de entregas"
            style={[styles.backBtn, { backgroundColor: colors.surfaceElevated }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
          </Pressable>

          <View style={[styles.progressPill, { backgroundColor: colors.primary }]}>
            <Text style={[styles.progressText, { color: colors.onPrimary }]}>
              {progressLabel}
            </Text>
          </View>

          {stop.orderNumber && !stop.isStoreReturn ? (
            <Text style={[styles.orderNum, { color: colors.textMuted }]}>
              #{stop.orderNumber}
            </Text>
          ) : null}
        </View>

        <Pressable
          testID="toggle-order-details-btn"
          accessibilityRole="button"
          accessibilityLabel={expanded ? "Recolher detalhes do pedido" : "Expandir itens do pedido"}
          onPress={() => setExpanded((prev) => !prev)}
          style={[
            styles.expandBtn,
            {
              backgroundColor: expanded ? colors.primarySoft : colors.surfaceElevated,
              borderColor: expanded ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.expandBtnText,
              { color: expanded ? colors.primary : colors.textPrimary },
            ]}
          >
            {expanded ? "Fechar" : `Itens (${stop.itemsSummary.length})`}
          </Text>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={expanded ? colors.primary : colors.textPrimary}
          />
        </Pressable>
      </View>

      {/* Linha 2: Nome do cliente + Endereço em destaque */}
      {!stop.isStoreReturn ? (
        <View style={styles.customerRow}>
          <Ionicons name="person" size={15} color={colors.primary} />
          <Text
            style={[styles.customerNameHighlight, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {stop.customerName || "Cliente não informado"}
          </Text>
        </View>
      ) : null}

      <View style={styles.addressRow}>
        <Ionicons
          name={stop.isStoreReturn ? "storefront" : "location"}
          size={16}
          color={colors.primary}
          style={{ marginTop: 2 }}
        />
        <Text
          style={[styles.addressText, { color: colors.textPrimary }]}
          numberOfLines={expanded ? 3 : 2}
        >
          {stop.address.fullDisplay}
        </Text>
      </View>

      {/* Linha 3: Badge de Pagamento + Prévia rápida do que é o pedido */}
      <View style={styles.badgeRow}>
        <PaymentBadge
          payment={stop.payment}
          colors={colors}
          isStoreReturn={stop.isStoreReturn}
        />
      </View>

      {!expanded && !stop.isStoreReturn ? (
        <Text
          testID="collapsed-items-preview"
          style={[styles.collapsedItemsPreview, { color: colors.textSecondary }]}
          numberOfLines={1}
        >
          🍕 {stop.itemsSummary.join(" • ")}
        </Text>
      ) : null}

      {/* Painel Expandido (1 toque): Itens completos + Troco + Observações */}
      {expanded ? (
        <View
          style={[
            styles.expandedPanel,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
          ]}
        >
          {!stop.isStoreReturn && !stop.payment.isPaid ? (
            <View
              style={[
                styles.chargeDetailBox,
                {
                  backgroundColor: colors.chargeBg,
                  borderColor: colors.chargeBorder,
                },
              ]}
            >
              <Ionicons name="cash-outline" size={18} color={colors.chargeText} />
              <Text style={[styles.chargeDetailText, { color: colors.chargeText }]}>
                {stop.payment.detailLabel}
              </Text>
            </View>
          ) : null}

          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            {stop.isStoreReturn ? "INSTRUÇÃO DE RETORNO" : "ITENS DA NOTINHA"}
          </Text>

          <ScrollView style={styles.itemsScroll} nestedScrollEnabled>
            {stop.itemsSummary.map((item, idx) => (
              <View key={`${idx}-${item}`} style={styles.itemRow}>
                <View style={[styles.bullet, { backgroundColor: colors.primary }]} />
                <Text style={[styles.itemText, { color: colors.textPrimary }]}>{item}</Text>
              </View>
            ))}

            {stop.notes ? (
              <View style={[styles.notesBox, { borderColor: colors.borderStrong }]}>
                <Text style={[styles.notesLabel, { color: colors.primary }]}>
                  Observações:
                </Text>
                <Text style={[styles.notesText, { color: colors.textPrimary }]}>
                  {stop.notes}
                </Text>
              </View>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    gap: 7,
    zIndex: 20,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  leftTopGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  progressPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 9,
  },
  progressText: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  orderNum: {
    fontSize: 13,
    fontWeight: "700",
  },
  expandBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    minHeight: 38,
  },
  expandBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  customerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  customerNameHighlight: {
    fontSize: 15,
    fontWeight: "900",
    flexShrink: 1,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  addressText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 21,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  collapsedItemsPreview: {
    fontSize: 13,
    fontWeight: "700",
  },
  expandedPanel: {
    marginTop: 6,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    gap: 8,
  },
  chargeDetailBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  chargeDetailText: {
    fontSize: 14,
    fontWeight: "800",
    flexShrink: 1,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  itemsScroll: {
    maxHeight: 165,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingVertical: 4,
  },
  bullet: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginTop: 6,
  },
  itemText: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
    flexShrink: 1,
  },
  notesBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 2,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: "800",
  },
  notesText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
