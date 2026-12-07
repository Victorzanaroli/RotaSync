import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DIVINO_SABOR_STORE } from "../../domain/constants/store";
import { BigButton } from "../../ui/BigButton";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { profileStyles as styles } from "./ProfileScreen.styles";

export function ProfileScreen() {
  const { colors, themeMode } = useAppTheme();
  const {
    courier,
    fingerprintSupport,
    updateTheme,
    updatePreferredGps,
    toggleFingerprint,
    signOut,
    deleteAccount,
  } = useAuth();

  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isBioBusy, setIsBioBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  if (!courier) return null;

  const canEnableFingerprint =
    fingerprintSupport.isSupported && fingerprintSupport.isEnrolled;

  const handleToggleSwitch = async (nextValue: boolean) => {
    setFeedback(null);
    if (!nextValue) {
      setIsBioBusy(true);
      try {
        await toggleFingerprint(false);
        setShowPasswordPrompt(false);
        setFeedback({ type: "ok", msg: "Login por impressão digital desativado." });
      } catch (err) {
        setFeedback({
          type: "err",
          msg: err instanceof Error ? err.message : "Erro ao desativar digital.",
        });
      } finally {
        setIsBioBusy(false);
      }
      return;
    }

    if (!canEnableFingerprint) {
      setFeedback({
        type: "err",
        msg:
          fingerprintSupport.reason ??
          "Cadastre uma impressão digital nas configurações do aparelho primeiro.",
      });
      return;
    }

    setShowPasswordPrompt(true);
  };

  const handleConfirmEnableFingerprint = async () => {
    setFeedback(null);
    setIsBioBusy(true);
    try {
      await toggleFingerprint(true, confirmPassword);
      setConfirmPassword("");
      setShowPasswordPrompt(false);
      setFeedback({
        type: "ok",
        msg: "Impressão digital ativada! Na próxima vez, entre com 1 toque.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Falha ao ativar impressão digital.",
      });
    } finally {
      setIsBioBusy(false);
    }
  };

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Card do Entregador */}
        <View
          style={[
            styles.userCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Image
            source={require("../../../assets/images/logo.png")}
            style={styles.logoAvatar}
            contentFit="contain"
          />
          <View style={styles.userInfo}>
            <Text style={[styles.username, { color: colors.textPrimary }]}>
              {courier.username}
            </Text>
            <Text style={[styles.email, { color: colors.textSecondary }]}>
              {courier.email.value}
            </Text>
            <Text style={[styles.storeTag, { color: colors.primary }]}>
              📍 Base: {DIVINO_SABOR_STORE.addressRaw}
            </Text>
          </View>
        </View>

        {feedback ? (
          <View
            style={[
              styles.feedbackBox,
              {
                backgroundColor: feedback.type === "ok" ? colors.paidBg : colors.chargeBg,
                borderColor:
                  feedback.type === "ok" ? colors.paidBorder : colors.chargeBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.feedbackText,
                {
                  color: feedback.type === "ok" ? colors.paidText : colors.chargeText,
                },
              ]}
            >
              {feedback.msg}
            </Text>
          </View>
        ) : null}

        {/* 1. Aparência (Tema Escuro / Tema Claro) */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionTitleRow}>
            <Ionicons name="contrast-outline" size={22} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Aparência do Aplicativo e Mapa
            </Text>
          </View>
          <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
            Altera instantaneamente todas as telas e os mapas (CartoDB Dark / Light).
          </Text>

          <View style={styles.optionGrid}>
            <Pressable
              testID="btn-theme-dark"
              onPress={() => updateTheme("dark")}
              style={[
                styles.optionCard,
                {
                  backgroundColor:
                    themeMode === "dark" ? colors.primarySoft : colors.surfaceElevated,
                  borderColor: themeMode === "dark" ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons
                name="moon"
                size={24}
                color={themeMode === "dark" ? colors.primary : colors.textSecondary}
              />
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                Modo Escuro
              </Text>
              <Text style={[styles.optionSub, { color: colors.textMuted }]}>
                Padrão • Noite
              </Text>
            </Pressable>

            <Pressable
              testID="btn-theme-light"
              onPress={() => updateTheme("light")}
              style={[
                styles.optionCard,
                {
                  backgroundColor:
                    themeMode === "light" ? colors.primarySoft : colors.surfaceElevated,
                  borderColor: themeMode === "light" ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons
                name="sunny"
                size={24}
                color={themeMode === "light" ? colors.primary : colors.textSecondary}
              />
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                Modo Claro
              </Text>
              <Text style={[styles.optionSub, { color: colors.textMuted }]}>
                Alto brilho • Sol
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 2. GPS Padrão (Google Maps vs Waze) */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionTitleRow}>
            <Ionicons name="navigate-circle-outline" size={22} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Navegador GPS Padrão (1 Toque)
            </Text>
          </View>
          <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
            Define o botão principal da tela de rota (você ainda pode alternar na hora).
          </Text>

          <View style={styles.optionGrid}>
            <Pressable
              testID="btn-gps-google"
              onPress={() => updatePreferredGps("google_maps")}
              style={[
                styles.optionCard,
                {
                  backgroundColor:
                    courier.preferredGps === "google_maps"
                      ? colors.primarySoft
                      : colors.surfaceElevated,
                  borderColor:
                    courier.preferredGps === "google_maps"
                      ? colors.primary
                      : colors.border,
                },
              ]}
            >
              <Ionicons
                name="map"
                size={24}
                color={
                  courier.preferredGps === "google_maps"
                    ? colors.primary
                    : colors.textSecondary
                }
              />
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                Google Maps
              </Text>
              <Text style={[styles.optionSub, { color: colors.textMuted }]}>
                Recomendado
              </Text>
            </Pressable>

            <Pressable
              testID="btn-gps-waze"
              onPress={() => updatePreferredGps("waze")}
              style={[
                styles.optionCard,
                {
                  backgroundColor:
                    courier.preferredGps === "waze"
                      ? colors.primarySoft
                      : colors.surfaceElevated,
                  borderColor:
                    courier.preferredGps === "waze" ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons
                name="car-sport"
                size={24}
                color={
                  courier.preferredGps === "waze" ? colors.primary : colors.textSecondary
                }
              />
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                Waze
              </Text>
              <Text style={[styles.optionSub, { color: colors.textMuted }]}>
                Trânsito ao vivo
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 3. Biometria exclusiva por Impressão Digital */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Ionicons name="finger-print" size={22} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Entrar com Impressão Digital
              </Text>
            </View>
            <Switch
              testID="switch-biometric"
              value={courier.biometricEnabled}
              onValueChange={handleToggleSwitch}
              disabled={isBioBusy}
              trackColor={{ false: colors.borderStrong, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
            {canEnableFingerprint
              ? "Sensor de digital disponível neste aparelho. Ative para entrar rápido sem digitar senha."
              : fingerprintSupport.reason ??
                "Leitor de impressão digital indisponível neste dispositivo."}
          </Text>

          {showPasswordPrompt ? (
            <View
              style={[
                styles.passwordConfirmBox,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text style={[styles.sectionDesc, { color: colors.textPrimary }]}>
                Digite sua senha atual para vincular com segurança à sua digital:
              </Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Sua senha atual"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoCapitalize="none"
                style={[
                  styles.passwordInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderStrong,
                    color: colors.textPrimary,
                  },
                ]}
              />
              <View style={styles.confirmButtonsRow}>
                <BigButton
                  label="Cancelar"
                  compact
                  variant="secondary"
                  colors={colors}
                  style={{ flex: 1 }}
                  onPress={() => {
                    setShowPasswordPrompt(false);
                    setConfirmPassword("");
                  }}
                />
                <BigButton
                  label="Validar Digital"
                  compact
                  variant="primary"
                  iconName="finger-print"
                  colors={colors}
                  loading={isBioBusy}
                  disabled={!confirmPassword}
                  style={{ flex: 1 }}
                  onPress={handleConfirmEnableFingerprint}
                />
              </View>
            </View>
          ) : null}
        </View>

        <BigButton
          testID="btn-logout"
          label="Sair da Conta (Logout)"
          iconName="log-out-outline"
          variant="secondary"
          colors={colors}
          onPress={signOut}
        />

        <BigButton
          testID="btn-delete-account"
          label="Excluir Conta do Aparelho"
          sublabel="Remove conta e fila local de testes"
          iconName="trash-outline"
          variant="danger"
          colors={colors}
          onPress={() => {
            Alert.alert(
              "Excluir esta conta?",
              "Isso apagará o perfil, a digital vinculada e a fila de entregas deste aparelho.",
              [
                { text: "Cancelar", style: "cancel" },
                {
                  text: "Excluir Conta",
                  style: "destructive",
                  onPress: () => {
                    deleteAccount().catch(() => undefined);
                  },
                },
              ]
            );
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
