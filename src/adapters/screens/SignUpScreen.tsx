import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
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
import { makeAppContainer } from "../../application/factories/makeAppUseCases";
import { BusinessSegment } from "../../domain/entities/Company";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { Password } from "../../domain/value-objects/Password";
import { BigButton } from "../../ui/BigButton";
import { LgpdPrivacyModal } from "../../ui/LgpdPrivacyModal";
import { RotaSyncLogo } from "../../ui/RotaSyncLogo";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { signInStyles as styles } from "./SignInScreen.styles";

const SEGMENTS: BusinessSegment[] = [
  "Pizzaria",
  "Lanchonete",
  "Pizzaria & Lanchonete",
  "Restaurante",
  "Delivery Geral",
];

export function SignUpScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { colors } = useAppTheme();
  const { registerCompanyAdmin, registerCourierRequest } = useAuth();
  const container = useMemo(() => makeAppContainer(), []);

  const [accountMode, setAccountMode] = useState<"admin" | "courier">(
    mode === "courier" ? "courier" : "admin"
  );

  // Campos de Empresa (Modo ADM — Endereço base selecionável no início!)
  const [companyName, setCompanyName] = useState("");
  const [businessType, setBusinessType] = useState<BusinessSegment>("Pizzaria");
  const [baseAddressRaw, setBaseAddressRaw] = useState("");
  const [defaultCity, setDefaultCity] = useState("");
  const [defaultState, setDefaultState] = useState("");
  const [baseCoordinates, setBaseCoordinates] = useState<Coordinates | null>(null);
  const [isLocatingBase, setIsLocatingBase] = useState(false);

  // Campo de Convite (Modo Motoboy)
  const [companyInviteCode, setCompanyInviteCode] = useState("");

  // Campos de Usuário
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Consentimento explícito LGPD
  const [lgpdAccepted, setLgpdAccepted] = useState(false);
  const [showLgpdModal, setShowLgpdModal] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passwordRules = useMemo(() => Password.evaluate(password), [password]);
  const isPasswordStrong = passwordRules.every((rule) => rule.met);

  const handleUseCurrentGpsForBase = async () => {
    setErrorMessage(null);
    setIsLocatingBase(true);
    try {
      const coords = await container.gateways.locationGateway.getCurrentPosition();
      if (!coords) {
        setErrorMessage(
          "Não foi possível obter o GPS atual. Ative a localização ou digite o endereço base manualmente."
        );
        return;
      }
      setBaseCoordinates(coords);
      if (container.gateways.geocodingGateway.reverseGeocode) {
        const rev = await container.gateways.geocodingGateway.reverseGeocode(coords);
        if (rev) {
          if (rev.addressRaw) setBaseAddressRaw(rev.addressRaw);
          if (rev.city) setDefaultCity(rev.city);
          if (rev.state) setDefaultState(rev.state);
        }
      }
    } catch {
      setErrorMessage("Falha ao localizar endereço pelo GPS.");
    } finally {
      setIsLocatingBase(false);
    }
  };

  const canSubmit =
    lgpdAccepted &&
    username.trim().length >= 2 &&
    email.trim().includes("@") &&
    isPasswordStrong &&
    (accountMode === "admin"
      ? companyName.trim().length >= 2 &&
        baseAddressRaw.trim().length >= 4 &&
        defaultCity.trim().length >= 2 &&
        defaultState.trim().length >= 2
      : companyInviteCode.trim().length >= 4);

  const handleSubmit = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      if (accountMode === "admin") {
        await registerCompanyAdmin({
          companyName,
          businessType,
          baseAddressRaw,
          baseCoordinates,
          defaultCity,
          defaultState,
          username,
          email,
          password,
          lgpdAccepted,
        });
      } else {
        await registerCourierRequest({
          companyInviteCode,
          username,
          email,
          password,
          lgpdAccepted,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Não foi possível concluir o cadastro."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.safeArea}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandHeader}>
            <RotaSyncLogo size={68} />
            <Text style={[styles.appTitle, { color: colors.textPrimary }]}>
              {accountMode === "admin"
                ? "Cadastrar Empresa no RotaSync"
                : "Cadastro de Entregador"}
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
              {accountMode === "admin"
                ? "Defina o endereço base da sua loja (ponto fixo de saída e retorno) e gerencie sua equipe."
                : "Vincule-se à sua empresa usando o Código de Convite. O administrador aprovará seu acesso."}
            </Text>
          </View>

          {/* Seletor de Tipo de Conta */}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              testID="tab-signup-admin"
              onPress={() => {
                setAccountMode("admin");
                setErrorMessage(null);
              }}
              style={{
                flex: 1,
                borderRadius: 14,
                borderWidth: 2,
                paddingVertical: 12,
                alignItems: "center",
                gap: 4,
                backgroundColor:
                  accountMode === "admin" ? colors.primarySoft : colors.surface,
                borderColor:
                  accountMode === "admin" ? colors.primary : colors.borderStrong,
              }}
            >
              <Ionicons
                name="business"
                size={20}
                color={accountMode === "admin" ? colors.primary : colors.textMuted}
              />
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "900",
                  color:
                    accountMode === "admin" ? colors.textPrimary : colors.textSecondary,
                }}
              >
                Empresa (ADM)
              </Text>
            </Pressable>

            <Pressable
              testID="tab-signup-courier"
              onPress={() => {
                setAccountMode("courier");
                setErrorMessage(null);
              }}
              style={{
                flex: 1,
                borderRadius: 14,
                borderWidth: 2,
                paddingVertical: 12,
                alignItems: "center",
                gap: 4,
                backgroundColor:
                  accountMode === "courier" ? colors.primarySoft : colors.surface,
                borderColor:
                  accountMode === "courier" ? colors.primary : colors.borderStrong,
              }}
            >
              <Ionicons
                name="bicycle"
                size={20}
                color={accountMode === "courier" ? colors.primary : colors.textMuted}
              />
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "900",
                  color:
                    accountMode === "courier" ? colors.textPrimary : colors.textSecondary,
                }}
              >
                Entregador
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.formCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {errorMessage ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.danger,
                  },
                ]}
              >
                <Ionicons name="warning" size={20} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {accountMode === "admin" ? (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textPrimary }]}>
                    Nome da Empresa / Loja *
                  </Text>
                  <View
                    style={[
                      styles.inputRow,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderStrong,
                      },
                    ]}
                  >
                    <Ionicons name="storefront-outline" size={20} color={colors.textMuted} />
                    <TextInput
                      testID="input-company-name"
                      value={companyName}
                      onChangeText={setCompanyName}
                      placeholder="Ex.: Divino Sabor Pizzaria"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.textPrimary }]}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textPrimary }]}>
                    Segmento
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {SEGMENTS.map((seg) => {
                      const active = businessType === seg;
                      return (
                        <Pressable
                          key={seg}
                          onPress={() => setBusinessType(seg)}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 10,
                            borderWidth: 1.5,
                            backgroundColor: active
                              ? colors.primarySoft
                              : colors.surfaceElevated,
                            borderColor: active ? colors.primary : colors.border,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: "800",
                              color: active ? colors.primary : colors.textSecondary,
                            }}
                          >
                            {seg}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={styles.fieldGroup}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text style={[styles.label, { color: colors.textPrimary }]}>
                      Endereço Base (Saída e Retorno) *
                    </Text>
                    <Pressable
                      onPress={handleUseCurrentGpsForBase}
                      disabled={isLocatingBase}
                      style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                    >
                      <Ionicons name="locate" size={16} color={colors.primary} />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "800",
                          color: colors.primary,
                        }}
                      >
                        {isLocatingBase ? "Localizando..." : "Usar GPS Atual"}
                      </Text>
                    </Pressable>
                  </View>

                  <View
                    style={[
                      styles.inputRow,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderStrong,
                      },
                    ]}
                  >
                    <Ionicons name="location-outline" size={20} color={colors.textMuted} />
                    <TextInput
                      testID="input-company-base-address"
                      value={baseAddressRaw}
                      onChangeText={(t) => {
                        setBaseAddressRaw(t);
                        setBaseCoordinates(null);
                      }}
                      placeholder="Ex.: Rua Noruega, 310 - Jardim Andere"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.textPrimary }]}
                    />
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={[styles.fieldGroup, { flex: 0.7 }]}>
                    <Text style={[styles.label, { color: colors.textPrimary }]}>
                      Cidade *
                    </Text>
                    <View
                      style={[
                        styles.inputRow,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderStrong,
                        },
                      ]}
                    >
                      <TextInput
                        testID="input-company-city"
                        value={defaultCity}
                        onChangeText={setDefaultCity}
                        placeholder="Ex.: Varginha"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.input, { color: colors.textPrimary }]}
                      />
                    </View>
                  </View>

                  <View style={[styles.fieldGroup, { flex: 0.3 }]}>
                    <Text style={[styles.label, { color: colors.textPrimary }]}>
                      UF *
                    </Text>
                    <View
                      style={[
                        styles.inputRow,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderStrong,
                        },
                      ]}
                    >
                      <TextInput
                        testID="input-company-state"
                        value={defaultState}
                        onChangeText={(t) => setDefaultState(t.toUpperCase().slice(0, 2))}
                        placeholder="MG"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="characters"
                        maxLength={2}
                        style={[styles.input, { color: colors.textPrimary }]}
                      />
                    </View>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>
                  Código de Convite da Empresa *
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Ionicons name="key-outline" size={20} color={colors.primary} />
                  <TextInput
                    testID="input-company-invite-code"
                    value={companyInviteCode}
                    onChangeText={(t) => setCompanyInviteCode(t.toUpperCase())}
                    placeholder="Ex.: DIVINO-4821"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    style={[styles.input, { color: colors.textPrimary }]}
                  />
                </View>
              </View>
            )}

            {/* Dados do Usuário */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                {accountMode === "admin" ? "Nome do Administrador *" : "Nome do Entregador *"}
              </Text>
              <View
                style={[
                  styles.inputRow,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderStrong,
                  },
                ]}
              >
                <Ionicons name="person-outline" size={20} color={colors.textMuted} />
                <TextInput
                  testID="input-signup-username"
                  value={username}
                  onChangeText={setUsername}
                  placeholder={accountMode === "admin" ? "Ex.: victor_adm" : "Ex.: lucas_moto"}
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>E-mail *</Text>
              <View
                style={[
                  styles.inputRow,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderStrong,
                  },
                ]}
              >
                <Ionicons name="mail-outline" size={20} color={colors.textMuted} />
                <TextInput
                  testID="input-signup-email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="seuemail@empresa.com"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                Senha forte *
              </Text>
              <View
                style={[
                  styles.inputRow,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderStrong,
                  },
                ]}
              >
                <Ionicons name="lock-closed-outline" size={20} color={colors.textMuted} />
                <TextInput
                  testID="input-signup-password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Crie uma senha forte"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  style={[styles.input, { color: colors.textPrimary }]}
                />
                <Pressable onPress={() => setShowPassword((p) => !p)} hitSlop={10}>
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={22}
                    color={colors.textSecondary}
                  />
                </Pressable>
              </View>

              <View testID="password-strength-checklist" style={{ gap: 4, marginTop: 4 }}>
                {passwordRules.map((rule) => (
                  <View
                    key={rule.key}
                    style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                  >
                    <Ionicons
                      name={rule.met ? "checkmark-circle" : "ellipse-outline"}
                      size={16}
                      color={rule.met ? colors.paidBorder : colors.textMuted}
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: rule.met ? colors.paidText : colors.textSecondary,
                      }}
                    >
                      {rule.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Consentimento LGPD obrigatório */}
            <Pressable
              testID="checkbox-lgpd-consent"
              onPress={() => setLgpdAccepted((prev) => !prev)}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
                padding: 12,
                borderRadius: 14,
                borderWidth: 1.5,
                backgroundColor: lgpdAccepted ? colors.primarySoft : colors.surfaceElevated,
                borderColor: lgpdAccepted ? colors.primary : colors.borderStrong,
              }}
            >
              <Ionicons
                name={lgpdAccepted ? "checkbox" : "square-outline"}
                size={22}
                color={lgpdAccepted ? colors.primary : colors.textMuted}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: colors.textPrimary,
                    lineHeight: 18,
                  }}
                >
                  Li e concordo com a Política de Privacidade (LGPD), ciente de que a
                  localização GPS só é compartilhada com a empresa durante rotas ativas.
                </Text>
                <Pressable onPress={() => setShowLgpdModal(true)} hitSlop={6}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "900",
                      color: colors.primary,
                      textDecorationLine: "underline",
                    }}
                  >
                    Ler Termo Completo de Privacidade & LGPD
                  </Text>
                </Pressable>
              </View>
            </Pressable>

            <BigButton
              testID="btn-submit-signup"
              label={
                accountMode === "admin"
                  ? "Criar Empresa e Acessar Painel"
                  : "Enviar Solicitação de Cadastro"
              }
              iconName="checkmark-circle-outline"
              colors={colors}
              variant="primary"
              loading={isSubmitting}
              disabled={!canSubmit}
              onPress={handleSubmit}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Já possui cadastro?
            </Text>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={[styles.footerLink, { color: colors.primary }]}>
                Fazer Login
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LgpdPrivacyModal
        visible={showLgpdModal}
        onClose={() => setShowLgpdModal(false)}
        colors={colors}
      />
    </SafeAreaView>
  );
}
