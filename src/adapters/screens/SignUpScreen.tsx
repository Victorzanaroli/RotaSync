import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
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
import { Password } from "../../domain/value-objects/Password";
import { BigButton } from "../../ui/BigButton";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { signInStyles as styles } from "./SignInScreen.styles";

export function SignUpScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { signUp } = useAuth();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passwordRules = useMemo(() => Password.evaluate(password), [password]);
  const isPasswordStrong = passwordRules.every((rule) => rule.met);

  const handleRegister = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signUp(username, email, password);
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
            <Image
              source={require("../../../assets/images/logo.png")}
              style={[styles.logoImage, { width: 96, height: 96 }]}
              contentFit="contain"
            />
            <Text style={[styles.appTitle, { color: colors.textPrimary }]}>
              Cadastro de Entregador
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
              Crie seu acesso no RotaSync para escanear notinhas e otimizar entregas da Divino Sabor.
            </Text>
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
                Nome de Usuário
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
                <Ionicons name="bicycle-outline" size={20} color={colors.textMuted} />
                <TextInput
                  testID="input-signup-username"
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Ex.: lucas_moto"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>E-mail</Text>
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
                  placeholder="seuemail@exemplo.com"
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
                Senha forte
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
                  placeholder="Crie uma senha segura"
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

            <BigButton
              testID="btn-submit-signup"
              label="Criar Conta e Entrar"
              iconName="checkmark-circle-outline"
              colors={colors}
              variant="primary"
              loading={isSubmitting}
              disabled={username.trim().length < 2 || !email.trim() || !isPasswordStrong}
              onPress={handleRegister}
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
    </SafeAreaView>
  );
}
