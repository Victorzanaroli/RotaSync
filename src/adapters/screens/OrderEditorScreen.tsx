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
import { useAuth } from "../context/AuthContext";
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

/**
 * Editor / Revisão de Notinha Escaneada ou Cadastro Manual.
 * Sem geradores aleatórios/fictícios: foco 100% operacional em dados reais da notinha.
 */
export function OrderEditorScreen() {
  const router = useRouter();
  const { stopId } = useLocalSearchParams<{ stopId?: string }>();
  const { colors } = useAppTheme();
  const { company } = useAuth();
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
    const parsed = ThermalReceiptParser.parse(
      rawPasteText,
      company?.baseAddress.raw
    );
    applyParsedData(parsed);
    setShowPasteParser(false);
    setRawPasteText("");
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
                : "Adicionar Pedido"}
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
                  📸 NOTINHA CAPTURADA
                </Text>
                <Text style={[styles.photoSub, { color: colors.textSecondary }]}>
                  {pendingDraft?.extraction?.provider === "manual_fallback"
                    ? "Confira os dados olhando a foto (sem conexão OCR no momento)."
                    : "Dados extraídos automaticamente pela IA. Confira rapidamente e salve."}
                </Text>
              </View>
            </View>
          ) : null}

          {!existingStop ? (
            <BigButton
              label={
                showPasteParser
                  ? "Fechar Leitor de Texto"
                  : "Colar Texto da Comanda / WhatsApp"
              }
              iconName="clipboard-outline"
              compact
              variant="secondary"
              colors={colors}
              onPress={() => setShowPasteParser((s) => !s)}
            />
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
                Cole o texto completo do pedido:
              </Text>
              <TextInput
                value={rawPasteText}
                onChangeText={setRawPasteText}
                multiline
                placeholder="Cole aqui o texto da comanda para preencher cliente, endereço, itens e pagamento..."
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
                label="Extrair Dados da Comanda"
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
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.danger,
                },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {/* 1. Cliente & Nº Pedido */}
          <View style={styles.twoCols}>
            <View style={[styles.fieldGroup, { flex: 0.65 }]}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                Nome do Cliente
              </Text>
              <TextInput
                testID="input-order-customer"
                value={customerName}
                onChangeText={setCustomerName}
                placeholder="Ex.: Mariana Costa"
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

            <View style={[styles.fieldGroup, { flex: 0.35 }]}>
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
          </View>

          {/* 2. Endereço */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Endereço de Entrega *
            </Text>
            {company?.defaultCity ? (
              <Text style={[styles.helper, { color: colors.primary }]}>
                {company.defaultCity} - {company.defaultState} priorizada automaticamente no GPS
              </Text>
            ) : null}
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

          {/* 3. Status de Pagamento */}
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

          {/* 4. Descrição do Pedido */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Descrição do Pedido (1 item por linha)
            </Text>
            <TextInput
              testID="input-order-items"
              value={itemsText}
              onChangeText={setItemsText}
              multiline
              placeholder={"Ex.:\n1x Pizza GG Calabresa c/ Catupiry\n1x Refrigerante 2L"}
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

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Observações de Entrega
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
