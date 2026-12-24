import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Password } from "../../../domain/value-objects/Password";
import { BigButton } from "../../../ui/BigButton";
import { useAppTheme } from "../../context/ThemeContext";
import { useAdminDashboard } from "../../hooks/useAdminDashboard";

export function AdminTeamScreen() {
  const { colors } = useAppTheme();
  const { snapshot, isLoading, reload, setCourierStatus, createCourier } =
    useAdminDashboard();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const pendingCouriers = snapshot?.pendingCouriers ?? [];
  const courierMetrics = snapshot?.courierMetrics ?? [];

  const passwordRules = useMemo(() => Password.evaluate(newPassword), [newPassword]);
  const isPasswordStrong = passwordRules.every((r) => r.met);

  const handleCreateCourier = async () => {
    setModalError(null);
    setCreating(true);
    try {
      await createCourier({
        username: newUsername,
        email: newEmail,
        password: newPassword,
      });
      setNewUsername("");
      setNewEmail("");
      setNewPassword("");
      setShowCreateModal(false);
      setBannerMsg("Entregador cadastrado e aprovado com sucesso!");
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Erro ao cadastrar entregador."
      );
    } finally {
      setCreating(false);
    }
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
        <View>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            Equipe & Contabilizadores
          </Text>
          <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
            Aprove cadastros, adicione motoboys e acompanhe entregas
          </Text>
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
        <BigButton
          testID="btn-admin-add-courier"
          label="Cadastrar Novo Entregador"
          sublabel="Já entra aprovado na equipe da empresa"
          iconName="person-add-outline"
          colors={colors}
          variant="primary"
          onPress={() => {
            setModalError(null);
            setShowCreateModal(true);
          }}
        />

        {bannerMsg ? (
          <View
            style={[
              styles.banner,
              { backgroundColor: colors.paidBg, borderColor: colors.paidBorder },
            ]}
          >
            <Text style={[styles.bannerText, { color: colors.paidText }]}>
              {bannerMsg}
            </Text>
          </View>
        ) : null}

        {/* 1. Solicitações Pendentes de Aprovação */}
        {pendingCouriers.length > 0 ? (
          <View style={{ gap: 10 }}>
            <Text style={[styles.sectionTitle, { color: colors.warningText }]}>
              ⏳ Aguardando Sua Aprovação ({pendingCouriers.length})
            </Text>

            {pendingCouriers.map((u) => (
              <View
                key={u.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.warningBorder,
                  },
                ]}
              >
                <Text style={[styles.name, { color: colors.textPrimary }]}>
                  {u.username}
                </Text>
                <Text style={[styles.email, { color: colors.textSecondary }]}>
                  {u.email.value}
                </Text>

                <View style={styles.actionRow}>
                  <BigButton
                    label="Aprovar"
                    iconName="checkmark-circle"
                    compact
                    colors={colors}
                    variant="primary"
                    style={{ flex: 1 }}
                    onPress={async () => {
                      await setCourierStatus(u.id, "APPROVED");
                      setBannerMsg(`${u.username} aprovado para realizar entregas!`);
                    }}
                  />
                  <BigButton
                    label="Recusar"
                    iconName="close-circle"
                    compact
                    colors={colors}
                    variant="danger"
                    style={{ flex: 1 }}
                    onPress={async () => {
                      await setCourierStatus(u.id, "REJECTED");
                      setBannerMsg(`Solicitação de ${u.username} recusada.`);
                    }}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* 2. Contabilizadores de Todos os Entregadores */}
        <View style={{ gap: 10 }}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            📊 Contabilizadores da Equipe ({courierMetrics.length})
          </Text>

          {courierMetrics.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: colors.borderStrong },
              ]}
            >
              <Ionicons name="people-outline" size={38} color={colors.primary} />
              <Text style={[styles.name, { color: colors.textPrimary }]}>
                Nenhum entregador vinculado ainda
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                Toque no botão acima para cadastrar seu primeiro entregador ou compartilhe
                o código da empresa na aba Empresa.
              </Text>
            </View>
          ) : (
            courierMetrics.map((m) => (
              <View
                key={m.courierId}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: m.isCurrentlyOnRoute ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={styles.metricTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.textPrimary }]}>
                      {m.username}
                    </Text>
                    <Text style={[styles.email, { color: colors.textMuted }]}>
                      {m.email}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor: m.isCurrentlyOnRoute
                          ? colors.primarySoft
                          : m.status === "APPROVED"
                            ? colors.surfaceElevated
                            : colors.dangerSoft,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color: m.isCurrentlyOnRoute
                            ? colors.primary
                            : m.status === "APPROVED"
                              ? colors.textSecondary
                              : colors.danger,
                        },
                      ]}
                    >
                      {m.isCurrentlyOnRoute
                        ? "🛵 EM ROTA"
                        : m.status === "APPROVED"
                          ? "APROVADO"
                          : m.status === "PENDING_APPROVAL"
                            ? "PENDENTE"
                            : "SUSPENSO"}
                    </Text>
                  </View>
                </View>

                {/* Linha de Contabilizadores */}
                <View
                  style={[
                    styles.countersBar,
                    { backgroundColor: colors.surfaceElevated },
                  ]}
                >
                  <View style={styles.counterItem}>
                    <Text style={[styles.counterNum, { color: colors.primary }]}>
                      {m.deliveriesToday}
                    </Text>
                    <Text style={[styles.counterLbl, { color: colors.textMuted }]}>
                      Hoje
                    </Text>
                  </View>

                  <View style={styles.counterItem}>
                    <Text style={[styles.counterNum, { color: colors.textPrimary }]}>
                      {m.deliveriesTotal}
                    </Text>
                    <Text style={[styles.counterLbl, { color: colors.textMuted }]}>
                      Total
                    </Text>
                  </View>

                  <View style={styles.counterItem}>
                    <Text style={[styles.counterNum, { color: colors.accent }]}>
                      {m.completedBatchesTotal}
                    </Text>
                    <Text style={[styles.counterLbl, { color: colors.textMuted }]}>
                      Saídas
                    </Text>
                  </View>

                  <View style={styles.counterItem}>
                    <Text style={[styles.counterNum, { color: colors.textPrimary }]}>
                      {m.totalDistanceKm.toFixed(1).replace(".", ",")}
                    </Text>
                    <Text style={[styles.counterLbl, { color: colors.textMuted }]}>
                      km
                    </Text>
                  </View>
                </View>

                {m.status === "APPROVED" ? (
                  <Pressable
                    onPress={() => setCourierStatus(m.courierId, "SUSPENDED")}
                    style={{ alignSelf: "flex-end", paddingVertical: 4 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "800", color: colors.danger }}>
                      Suspender Acesso
                    </Text>
                  </Pressable>
                ) : m.status === "SUSPENDED" || m.status === "REJECTED" ? (
                  <Pressable
                    onPress={() => setCourierStatus(m.courierId, "APPROVED")}
                    style={{ alignSelf: "flex-end", paddingVertical: 4 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "800", color: colors.primary }}>
                      Reativar Entregador
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Modal: ADM Cadastra Novo Entregador */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.borderStrong },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                Novo Entregador
              </Text>
              <Pressable onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </Pressable>
            </View>

            {modalError ? (
              <Text style={{ color: colors.danger, fontSize: 13, fontWeight: "700" }}>
                {modalError}
              </Text>
            ) : null}

            <TextInput
              value={newUsername}
              onChangeText={setNewUsername}
              placeholder="Nome de usuário (ex.: joao_moto)"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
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
              value={newEmail}
              onChangeText={setNewEmail}
              placeholder="E-mail do entregador"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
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
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Senha forte inicial (ex.: Moto@2026)"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              style={[
                styles.input,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.borderStrong,
                  color: colors.textPrimary,
                },
              ]}
            />

            <View style={{ gap: 3 }}>
              {passwordRules.map((r) => (
                <Text
                  key={r.key}
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: r.met ? colors.paidText : colors.textMuted,
                  }}
                >
                  {r.met ? "✓" : "•"} {r.label}
                </Text>
              ))}
            </View>

            <BigButton
              label="Cadastrar e Liberar Acesso"
              iconName="checkmark-circle"
              colors={colors}
              loading={creating}
              disabled={
                newUsername.trim().length < 2 ||
                !newEmail.includes("@") ||
                !isPasswordStrong
              }
              onPress={handleCreateCourier}
            />
          </View>
        </View>
      </Modal>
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
  banner: { padding: 12, borderRadius: 12, borderWidth: 1 },
  bannerText: { fontSize: 13, fontWeight: "800" },
  sectionTitle: { fontSize: 16, fontWeight: "900" },
  card: { borderRadius: 16, borderWidth: 1.5, padding: 14, gap: 10 },
  name: { fontSize: 16, fontWeight: "900" },
  email: { fontSize: 13, fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 10 },
  metricTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  pillText: { fontSize: 11, fontWeight: "900" },
  countersBar: {
    flexDirection: "row",
    borderRadius: 12,
    paddingVertical: 10,
    justifyContent: "space-around",
  },
  counterItem: { alignItems: "center", gap: 2 },
  counterNum: { fontSize: 18, fontWeight: "900" },
  counterLbl: { fontSize: 11, fontWeight: "700" },
  emptyBox: {
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyDesc: { fontSize: 13, fontWeight: "600", textAlign: "center", lineHeight: 19 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 12 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  input: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    minHeight: 50,
    fontSize: 15,
    fontWeight: "600",
  },
});
