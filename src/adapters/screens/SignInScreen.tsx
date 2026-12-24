import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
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
import { BigButton } from "../../ui/BigButton";
import { LgpdPrivacyModal } from "../../ui/LgpdPrivacyModal";
import { RotaSyncLogo } from "../../ui/RotaSyncLogo";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { signInStyles as styles } from "./SignInScreen.styles";

export function SignInScreen() {
  const router = useRouter();
  const { colors, themeMode, toggleThemeMode } = useAppTheme();
  const {
    signIn,
    signInWithFingerprint,
    fingerprintSupport,
    hasSavedFingerprintVault,
    savedFingerprintUsername,
  } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBioLoading, setIsBioLoading] = useState(false);
  const [showLgpdModal, setShowLgpdModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canUseFingerprintQuickLogin =
    fingerprintSupport.isSupported &&
    fingerprintSupport.isEnrolled &&
    hasSavedFingerprintVault;

  const handlePasswordLogin = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signIn(identifier, password);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Erro ao entrar na conta.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFingerprintLogin = async () => {
    setErrorMessage(null);
    setIsBioLoading(true);
    try {
      await signInWithFingerprint();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Não foi possível validar sua digital."
      );
    } finally {
      setIsBioLoading(false);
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
          <View style={styles.topActionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Alternar tema claro ou escuro"
              onPress={toggleThemeMode}
              style={[
                styles.themePill,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderStrong,
                },
              ]}
            >
              <Ionicons
                name={themeMode === "dark" ? "sunny-outline" : "moon-outline"}
                size={18}
                color={colors.primary}
              />
              <Text style={[styles.themePillText, { color: colors.textPrimary }]}>
                {themeMode === "dark" ? "Modo Claro" : "Modo Escuro"}
              </Text>
            </Pressable>
          </View>

          <View style={styles.brandHeader}>
            <RotaSyncLogo size={96} />
            <Text style={[styles.appTitle, { color: colors.textPrimary }]}>
              RotaSync
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
              Plataforma inteligente de logística e expedição para entregas
            </Text>
          </View>

          {canUseFingerprintQuickLogin ? (
            <View
              style={[
                styles.biometricCard,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                },
              ]}
            >
              <BigButton
                testID="btn-fingerprint-login"
                label={
                  savedFingerprintUsername
                    ? `Entrar com Digital (${savedFingerprintUsername})`
                    : "Entrar com Digital"
                }
                sublabel="Acesso rápido pelo sensor biométrico"
                iconName="finger-print"
                colors={colors}
                variant="primary"
                loading={isBioLoading}
                onPress={handleFingerprintLogin}
              />
            </View>
          ) : null}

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

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                E-mail ou Nome de Usuário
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
                  testID="input-login-identifier"
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="seu@email.com ou usuário"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Senha</Text>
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
                  testID="input-login-password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Sua senha"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  style={[styles.input, { color: colors.textPrimary }]}
                />
                <Pressable
                  onPress={() => setShowPassword((p) => !p)}
                  hitSlop={10}
                  accessibilityLabel="Mostrar ou ocultar senha"
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={22}
                    color={colors.textSecondary}
                  />
                </Pressable>
              </View>
            </View>

            <BigButton
              testID="btn-submit-login"
              label="Entrar na Plataforma"
              iconName="log-in-outline"
              colors={colors}
              variant={canUseFingerprintQuickLogin ? "secondary" : "primary"}
              loading={isSubmitting}
              disabled={!identifier.trim() || !password}
              onPress={handlePasswordLogin}
            />
          </View>

          <View style={{ gap: 10 }}>
            <BigButton
              testID="btn-go-signup-company"
              label="Cadastrar Minha Empresa (ADM)"
              sublabel="Configure o endereço base e gerencie entregadores"
              iconName="business-outline"
              colors={colors}
              variant="secondary"
              compact
              onPress={() =>
                router.push({ pathname: "/sign-up", params: { mode: "admin" } })
              }
            />

            <BigButton
              testID="btn-go-signup-courier"
              label="Sou Entregador — Solicitar Acesso"
              sublabel="Entre com o código da empresa parceira"
              iconName="bicycle-outline"
              colors={colors}
              variant="ghost"
              compact
              onPress={() =>
                router.push({ pathname: "/sign-up", params: { mode: "courier" } })
              }
            />
          </View>

          <Pressable
            onPress={() => setShowLgpdModal(true)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 6,
            }}
          >
            <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textMuted }}>
              Política de Privacidade & Conformidade LGPD
            </Text>
          </Pressable>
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
