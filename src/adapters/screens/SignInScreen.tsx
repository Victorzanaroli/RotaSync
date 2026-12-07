import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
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
            <Image
              source={require("../../../assets/images/logo.png")}
              style={styles.logoImage}
              contentFit="contain"
            />
            <Text style={[styles.appTitle, { color: colors.textPrimary }]}>
              RoatSync
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
              Entregas Inteligentes • Divino Sabor (Varginha - MG)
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
                sublabel="Toque para autenticar pelo sensor de digital"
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
                    backgroundColor: colors.chargeBg,
                    borderColor: colors.chargeBorder,
                  },
                ]}
              >
                <Ionicons name="warning" size={20} color={colors.chargeText} />
                <Text style={[styles.errorText, { color: colors.chargeText }]}>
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
                  placeholder="Ex.: lucas ou lucas@email.com"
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
              label="Entrar na Conta"
              iconName="log-in-outline"
              colors={colors}
              variant={canUseFingerprintQuickLogin ? "secondary" : "primary"}
              loading={isSubmitting}
              disabled={!identifier.trim() || !password}
              onPress={handlePasswordLogin}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Novo entregador na loja?
            </Text>
            <Pressable
              testID="btn-go-signup"
              onPress={() => router.push("/sign-up")}
              hitSlop={8}
            >
              <Text style={[styles.footerLink, { color: colors.primary }]}>
                Criar Conta
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
