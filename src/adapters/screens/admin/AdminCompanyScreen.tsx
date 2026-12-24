import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { makeAppContainer } from "../../../application/factories/makeAppUseCases";
import { BusinessSegment } from "../../../domain/entities/Company";
import { Coordinates } from "../../../domain/value-objects/Coordinates";
import { BigButton } from "../../../ui/BigButton";
import { LgpdPrivacyModal } from "../../../ui/LgpdPrivacyModal";
import { useAuth } from "../../context/AuthContext";
import { useAppTheme } from "../../context/ThemeContext";
import { useAdminDashboard } from "../../hooks/useAdminDashboard";

export function AdminCompanyScreen() {
  const { colors, themeMode } = useAppTheme();
  const { courier, company, updateTheme, exportPersonalData, signOut, deleteAccount } =
    useAuth();
  const { updateCompanyBase } = useAdminDashboard();
  const container = useMemo(() => makeAppContainer(), []);

  const [name, setName] = useState(company?.name ?? "");
  const [businessType, setBusinessType] = useState<BusinessSegment>(
    company?.businessType ?? "Pizzaria"
  );
  const [baseAddressRaw, setBaseAddressRaw] = useState(company?.baseAddress.raw ?? "");
  const [defaultCity, setDefaultCity] = useState(company?.defaultCity ?? "");
  const [defaultState, setDefaultState] = useState(company?.defaultState ?? "");
  const [baseCoordinates, setBaseCoordinates] = useState<Coordinates | null>(
    company?.baseCoordinates ?? null
  );

  const [isLocating, setIsLocating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showLgpd, setShowLgpd] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!company) return;
    setName(company.name);
    setBusinessType(company.businessType);
    setBaseAddressRaw(company.baseAddress.raw);
    setDefaultCity(company.defaultCity);
    setDefaultState(company.defaultState);
    setBaseCoordinates(company.baseCoordinates);
  }, [company]);

  const handleShareInviteCode = async () => {
    if (!company) return;
    await Share.share({
      message: `Olá! Baixe o RotaSync e solicite acesso à equipe de entregas de ${company.name} usando o Código da Empresa: ${company.inviteCode}`,
    }).catch(() => undefined);
  };

  const handleUseCurrentGps = async () => {
    setFeedback(null);
    setIsLocating(true);
    try {
      const coords = await container.gateways.locationGateway.getCurrentPosition();
      if (!coords) {
        setFeedback({
          ok: false,
          msg: "GPS indisponível. Digite o endereço manualmente.",
        });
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
    } finally {
      setIsLocating(false);
    }
  };

  const handleSaveCompany = async () => {
    setFeedback(null);
    setIsSaving(true);
    try {
      await updateCompanyBase({
        name,
        businessType,
        baseAddressRaw,
        baseCoordinates,
        defaultCity,
        defaultState,
      });
      setFeedback({
        ok: true,
        msg: "Endereço base e dados da empresa atualizados! Todas as próximas rotas usarão este ponto de saída e retorno.",
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : "Erro ao salvar configurações.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportLgpd = async () => {
    const report = await exportPersonalData();
    Alert.alert(
      "Dados Pessoais (LGPD Art. 18)",
      `Admin: ${report.user.username}\nE-mail: ${report.user.email}\nEmpresa: ${report.company?.name ?? "-"}\nBase: ${report.company?.baseAddress ?? "-"}\nAceite LGPD: ${report.user.lgpdAcceptedAt ?? "Registrado"}`
    );
  };

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Empresa & Configurações
        </Text>
        <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
          {courier?.username} ({courier?.email.value})
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Código de Convite da Empresa */}
        {company ? (
          <View
            style={[
              styles.inviteCard,
              { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
          >
            <Text style={[styles.inviteLabel, { color: colors.primary }]}>
              CÓDIGO DE CONVITE PARA ENTREGADORES
            </Text>
            <Text style={[styles.inviteCode, { color: colors.textPrimary }]}>
              {company.inviteCode}
            </Text>
            <BigButton
              label="Compartilhar Código da Empresa"
              iconName="share-social-outline"
              compact
              colors={colors}
              onPress={handleShareInviteCode}
            />
          </View>
        ) : null}

        {feedback ? (
          <View
            style={[
              styles.feedback,
              {
                backgroundColor: feedback.ok ? colors.paidBg : colors.dangerSoft,
                borderColor: feedback.ok ? colors.paidBorder : colors.danger,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "800",
                color: feedback.ok ? colors.paidText : colors.danger,
              }}
            >
              {feedback.msg}
            </Text>
          </View>
        ) : null}

        {/* Endereço Base Configurável */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              📍 Endereço Base (Saída e Retorno)
            </Text>
            <Pressable
              onPress={handleUseCurrentGps}
              disabled={isLocating}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Ionicons name="locate" size={16} color={colors.primary} />
              <Text style={{ fontSize: 12, fontWeight: "800", color: colors.primary }}>
                {isLocating ? "GPS..." : "Usar GPS"}
              </Text>
            </Pressable>
          </View>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Nome da Empresa"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderStrong,
                color: colors.textPrimary,
              },
            ]}
          />

          <TextInput
            value={baseAddressRaw}
            onChangeText={(t) => {
              setBaseAddressRaw(t);
              setBaseCoordinates(null);
            }}
            placeholder="Rua, número e bairro da loja"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderStrong,
                color: colors.textPrimary,
              },
            ]}
          />

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TextInput
              value={defaultCity}
              onChangeText={setDefaultCity}
              placeholder="Cidade"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  flex: 0.72,
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.borderStrong,
                  color: colors.textPrimary,
                },
              ]}
            />
            <TextInput
              value={defaultState}
              onChangeText={(t) => setDefaultState(t.toUpperCase().slice(0, 2))}
              placeholder="UF"
              maxLength={2}
              autoCapitalize="characters"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  flex: 0.28,
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.borderStrong,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          <BigButton
            label="Salvar Endereço Base da Empresa"
            iconName="save-outline"
            colors={colors}
            loading={isSaving}
            onPress={handleSaveCompany}
          />
        </View>

        {/* Aparência + LGPD */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Aparência & Privacidade (LGPD)
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <BigButton
              label={themeMode === "dark" ? "Modo Claro" : "Modo Escuro"}
              iconName={themeMode === "dark" ? "sunny" : "moon"}
              compact
              variant="secondary"
              colors={colors}
              style={{ flex: 1 }}
              onPress={() => updateTheme(themeMode === "dark" ? "light" : "dark")}
            />
            <BigButton
              label="Política LGPD"
              iconName="shield-checkmark-outline"
              compact
              variant="secondary"
              colors={colors}
              style={{ flex: 1 }}
              onPress={() => setShowLgpd(true)}
            />
          </View>
          <BigButton
            label="Exportar Meus Dados (Art. 18 LGPD)"
            iconName="download-outline"
            compact
            variant="ghost"
            colors={colors}
            onPress={handleExportLgpd}
          />
        </View>

        <BigButton
          label="Sair da Conta (Logout)"
          iconName="log-out-outline"
          variant="secondary"
          colors={colors}
          onPress={signOut}
        />

        <BigButton
          label="Excluir Minha Conta (LGPD)"
          iconName="trash-outline"
          variant="danger"
          colors={colors}
          onPress={() => {
            Alert.alert(
              "Excluir conta administrativa?",
              "Seus dados pessoais serão removidos conforme a LGPD.",
              [
                { text: "Cancelar", style: "cancel" },
                {
                  text: "Excluir",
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

      <LgpdPrivacyModal
        visible={showLgpd}
        onClose={() => setShowLgpd(false)}
        colors={colors}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 2,
  },
  headerTitle: { fontSize: 19, fontWeight: "900" },
  headerSub: { fontSize: 13, fontWeight: "600" },
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  inviteCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    alignItems: "center",
    gap: 8,
  },
  inviteLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 0.6 },
  inviteCode: { fontSize: 28, fontWeight: "900", letterSpacing: 2 },
  feedback: { padding: 12, borderRadius: 12, borderWidth: 1 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: "900" },
  input: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    minHeight: 50,
    fontSize: 15,
    fontWeight: "600",
  },
});
