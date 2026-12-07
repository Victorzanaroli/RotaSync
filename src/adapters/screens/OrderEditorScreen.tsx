import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThermalReceiptParser } from "../../domain/services/ThermalReceiptParser";
import { PaymentInfo, PaymentMethodType } from "../../domain/value-objects/PaymentInfo";
import { BigButton } from "../../ui/BigButton";
import { useDeliveryBatch } from "../context/DeliveryContext";
import { useAppTheme } from "../context/ThemeContext";
import { orderEditorStyles as styles } from "./OrderEditorScreen.styles";

function centsToInputReais(cents: number | null | undefined): string {
  if (!cents || cents <= 0) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

function inputReaisToCents(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.,]/g, "").trim();
  if (!cleaned) return null;
  const normalized = cleaned.replace(",", ".");
  const val = Number.parseFloat(normalized);
  return Number.isFinite(val) && val > 0 ? Math.round(val * 100) : null;
}

const SAMPLE_VARGINHA_RECEIPTS = [
  `DIVINO SABOR PIZZARIA
PEDIDO #812
Cliente: Fernanda Lima
End: Rua Delfim Moreira, 412 - Centro
1x Pizza Grande Frango c/ Catupiry (Borda Requeijão)
1x Coca-Cola 2L
PAGAMENTO: PAGO ONLINE (PIX)`,
  `DIVINO SABOR LANCHONETE
PEDIDO #815
Cliente: Rafael Souza
End: Av. Princesa do Sul, 650 - Jardim Andere
2x X-Bacon Especial (Obs: Bem passado)
1x Porção Batata c/ Cheddar
1x Suco Laranja 500ml
Forma Pagto: DINHEIRO - COBRAR NA ENTREGA
Total: R$ 72,50
Troco para: R$ 100,00`,
  `DIVINO SABOR
PEDIDO #819
Cliente: Camila Martins
End: Rua Santa Cruz, 910 - Centro
1x Pizza Média Calabresa Acebolada
1x Guaraná 1,5L
PAGAMENTO NA ENTREGA: CARTÃO
Total: R$ 58,00`,
];

export function OrderEditorScreen() {
  const router = useRouter();
  const { stopId } = useLocalSearchParams<{ stopId?: string }>();
  const { colors } = useAppTheme();
  const { batch, pendingDraft, setPendingDraft, saveStop } = useDeliveryBatch();

  const existingStop = useMemo(
    () => (stopId ? batch?.customerStops.find((s) => s.id === stopId) ?? null : null),
    [batch, stopId]
  );

  const [orderNumber, setOrderNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [addressRaw, setAddressRaw] = useState("");
  const [complement, setComplement] = useState("");
  const [itemsText, setItemsText] = useState("");
  const [notes, setNotes] = useState("");
  const [isPaid, setIsPaid] = useState(true);
  const [chargeMethod, setChargeMethod] =
    useState<Exclude<PaymentMethodType, "ONLINE">>("CARD");
  const [amountInput, setAmountInput] = useState("");
  const [changeForInput, setChangeForInput] = useState("");
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);

  const [showPasteParser, setShowPasteParser] = useState(false);
  const [rawPasteText, setRawPasteText] = useState("");
  const [sampleIdx, setSampleIdx] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const applyParsedData = (parsed: ReturnType<typeof ThermalReceiptParser.parse>) => {
    if (parsed.orderNumber) setOrderNumber(parsed.orderNumber);
    if (parsed.customerName) setCustomerName(parsed.customerName);
    if (parsed.addressRaw) setAddressRaw(parsed.addressRaw);
    if (parsed.complement) setComplement(parsed.complement);
    if (parsed.items.length > 0) setItemsText(parsed.items.join("\n"));
    if (parsed.notes) setNotes(parsed.notes);
    setIsPaid(parsed.payment.isPaid);
    if (!parsed.payment.isPaid) {
      setChargeMethod(
        parsed.payment.method === "ONLINE" ? "CARD" : parsed.payment.method
      );
      setAmountInput(centsToInputReais(parsed.payment.amountCents));
      setChangeForInput(centsToInputReais(parsed.payment.changeForCents));
    }
  };

  useEffect(() => {
    if (existingStop) {
      setOrderNumber(existingStop.orderNumber);
      setCustomerName(existingStop.customerName);
      setAddressRaw(existingStop.address.raw);
      setComplement(existingStop.address.complement);
      setItemsText(existingStop.itemsSummary.join("\n"));
      setNotes(existingStop.notes);
      setIsPaid(existingStop.payment.isPaid);
      if (!existingStop.payment.isPaid) {
        setChargeMethod(
          existingStop.payment.method === "ONLINE"
            ? "CARD"
            : existingStop.payment.method
        );
        setAmountInput(centsToInputReais(existingStop.payment.amountCents));
        setChangeForInput(centsToInputReais(existingStop.payment.changeForCents));
      }
      setPhotoUri(existingStop.photoUri ?? undefined);
      return;
    }

    if (pendingDraft) {
      setPhotoUri(pendingDraft.photoUri);
      if (pendingDraft.extraction) {
        applyParsedData(pendingDraft.extraction.parsed);
      }
    }
  }, [existingStop, pendingDraft]);

  const handleParsePastedReceipt = () => {
    if (!rawPasteText.trim()) return;
    const parsed = ThermalReceiptParser.parse(rawPasteText);
    applyParsedData(parsed);
    setShowPasteParser(false);
    setRawPasteText("");
  };

  const handleFillSampleReceipt = () => {
    const sample = SAMPLE_VARGINHA_RECEIPTS[sampleIdx % SAMPLE_VARGINHA_RECEIPTS.length];
    setSampleIdx((i) => i + 1);
    const parsed = ThermalReceiptParser.parse(sample);
    applyParsedData(parsed);
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const itemsList = itemsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const payment = isPaid
        ? PaymentInfo.paid()
        : PaymentInfo.chargeOnDelivery({
            method: chargeMethod,
            amountCents: inputReaisToCents(amountInput),
            changeForCents:
              chargeMethod === "CASH" ? inputReaisToCents(changeForInput) : null,
          });

      await saveStop({
        stopId: existingStop?.id,
        orderNumber,
        customerName,
        addressRaw,
        complement,
        itemsSummary: itemsList.length > 0 ? itemsList : ["Itens conforme notinha"],
        notes,
        payment,
        photoUri,
      });

      setPendingDraft(null);
      router.back();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao salvar pedido.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.safeArea}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[
            styles.header,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            {existingStop
              ? "Editar Pedido"
              : photoUri
                ? "Conferir Notinha Escaneada"
                : "Novo Pedido"}
          </Text>
          <Pressable
            onPress={() => {
              setPendingDraft(null);
              router.back();
            }}
            style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
          >
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {photoUri ? (
            <View
              style={[
                styles.photoPreviewCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Image
                source={{ uri: photoUri }}
                style={styles.photoThumb}
                contentFit="cover"
              />
              <View style={styles.photoInfo}>
                <Text style={[styles.photoBadge, { color: colors.primary }]}>
                  📸 FOTO DA NOTINHA ANEXADA
                </Text>
                <Text style={[styles.photoSub, { color: colors.textSecondary }]}>
                  {pendingDraft?.extraction?.provider === "manual_fallback"
                    ? "Preencha ou ajuste abaixo olhando a foto (sem internet/chave OCR)."
                    : "Dados extraídos automaticamente. Confira antes de adicionar à bag."}
                </Text>
              </View>
            </View>
          ) : null}

          {!existingStop ? (
            <View style={styles.quickToolsRow}>
              <BigButton
                label="Colar Texto Cupom"
                iconName="clipboard-outline"
                compact
                variant="secondary"
                colors={colors}
                style={{ flex: 1 }}
                onPress={() => setShowPasteParser((s) => !s)}
              />
              <BigButton
                testID="btn-fill-sample-receipt"
                label="Exemplo Varginha"
                iconName="sparkles-outline"
                compact
                variant="secondary"
                colors={colors}
                style={{ flex: 1 }}
                onPress={handleFillSampleReceipt}
              />
            </View>
          ) : null}

          {showPasteParser ? (
            <View
              style={[
                styles.pasteBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                Cole o texto da comanda / WhatsApp:
              </Text>
              <TextInput
                value={rawPasteText}
                onChangeText={setRawPasteText}
                multiline
                placeholder="Cole aqui o texto completo do pedido..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  styles.multilineInput,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderStrong,
                    color: colors.textPrimary,
                  },
                ]}
              />
              <BigButton
                label="Extrair Dados Automaticamente"
                iconName="flash-outline"
                compact
                colors={colors}
                onPress={handleParsePastedReceipt}
              />
            </View>
          ) : null}

          {errorMsg ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: colors.chargeBg,
                  borderColor: colors.chargeBorder,
                },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.chargeText }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {/* 1. Endereço */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Endereço de Entrega *
            </Text>
            <Text style={[styles.helper, { color: colors.primary }]}>
              Varginha - MG é priorizada automaticamente no GPS
            </Text>
            <TextInput
              testID="input-order-address"
              value={addressRaw}
              onChangeText={setAddressRaw}
              placeholder="Ex.: Rua Santa Cruz, 845 - Centro"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderStrong,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Complemento / Referência
            </Text>
            <TextInput
              value={complement}
              onChangeText={setComplement}
              placeholder="Ex.: Apto 202, portão branco"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          {/* 2. Status de Pagamento (Regra SPEC 4.2.3) */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Status de Pagamento *
            </Text>
            <View style={styles.paymentToggleRow}>
              <Pressable
                testID="btn-payment-paid"
                onPress={() => setIsPaid(true)}
                style={[
                  styles.payStatusCard,
                  {
                    backgroundColor: isPaid ? colors.paidBg : colors.surface,
                    borderColor: isPaid ? colors.paidBorder : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={24}
                  color={isPaid ? colors.paidText : colors.textMuted}
                />
                <Text
                  style={[
                    styles.payStatusTitle,
                    { color: isPaid ? colors.paidText : colors.textSecondary },
                  ]}
                >
                  JÁ ESTÁ PAGO
                </Text>
              </Pressable>

              <Pressable
                testID="btn-payment-charge"
                onPress={() => setIsPaid(false)}
                style={[
                  styles.payStatusCard,
                  {
                    backgroundColor: !isPaid ? colors.chargeBg : colors.surface,
                    borderColor: !isPaid ? colors.chargeBorder : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="cash"
                  size={24}
                  color={!isPaid ? colors.chargeText : colors.textMuted}
                />
                <Text
                  style={[
                    styles.payStatusTitle,
                    { color: !isPaid ? colors.chargeText : colors.textSecondary },
                  ]}
                >
                  COBRAR CLIENTE
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Campos extras exibidos APENAS quando NÃO estiver pago */}
          {!isPaid ? (
            <View style={{ gap: 12 }}>
              <View style={styles.methodRow}>
                {(
                  [
                    { key: "CASH", label: "Dinheiro" },
                    { key: "CARD", label: "Cartão" },
                    { key: "PIX_ON_DELIVERY", label: "Pix Entrega" },
                  ] as const
                ).map((m) => {
                  const selected = chargeMethod === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setChargeMethod(m.key)}
                      style={[
                        styles.methodChip,
                        {
                          backgroundColor: selected
                            ? colors.primarySoft
                            : colors.surface,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.methodChipText,
                          { color: selected ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.twoCols}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={[styles.label, { color: colors.textPrimary }]}>
                    Valor a Cobrar (R$)
                  </Text>
                  <TextInput
                    value={amountInput}
                    onChangeText={setAmountInput}
                    keyboardType="decimal-pad"
                    placeholder="Ex.: 64,50"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.borderStrong,
                        color: colors.textPrimary,
                      },
                    ]}
                  />
                </View>

                {chargeMethod === "CASH" ? (
                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={[styles.label, { color: colors.textPrimary }]}>
                      Troco para (R$)
                    </Text>
                    <TextInput
                      value={changeForInput}
                      onChangeText={setChangeForInput}
                      keyboardType="decimal-pad"
                      placeholder="Ex.: 100,00"
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.borderStrong,
                          color: colors.textPrimary,
                        },
                      ]}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* 3. Itens do Pedido */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Itens do Pedido (1 por linha)
            </Text>
            <TextInput
              testID="input-order-items"
              value={itemsText}
              onChangeText={setItemsText}
              multiline
              placeholder={"Ex.:\n1x Pizza GG Calabresa c/ Catupiry\n1x Coca-Cola 2L"}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                styles.multilineInput,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderStrong,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          {/* 4. Nº Pedido, Cliente e Observações */}
          <View style={styles.twoCols}>
            <View style={[styles.fieldGroup, { flex: 0.42 }]}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                Nº Pedido
              </Text>
              <TextInput
                value={orderNumber}
                onChangeText={setOrderNumber}
                placeholder="#482"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />
            </View>

            <View style={[styles.fieldGroup, { flex: 0.58 }]}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                Cliente
              </Text>
              <TextInput
                value={customerName}
                onChangeText={setCustomerName}
                placeholder="Nome (opcional)"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Observações
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Ex.: Interfone quebrado, ligar ao chegar"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          <BigButton
            testID="btn-save-order"
            label={existingStop ? "Salvar Alterações" : "Adicionar à Fila de Entregas"}
            iconName="checkmark-circle"
            colors={colors}
            variant="primary"
            loading={isSaving}
            disabled={addressRaw.trim().length < 4}
            onPress={handleSave}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
