import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BigButton } from "../../ui/BigButton";
import { RotaSyncLogo } from "../../ui/RotaSyncLogo";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";

export function PendingApprovalScreen() {
  const { colors } = useAppTheme();
  const { courier, company, refreshSessionAndCompany, signOut } = useAuth();
  const [checking, setChecking] = useState(false);

  const isRejected = courier?.status === "REJECTED";
  const isSuspended = courier?.status === "SUSPENDED";

  const handleCheckAgain = async () => {
    setChecking(true);
    try {
      await refreshSessionAndCompany();
    } finally {
      setChecking(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.container}>
        <RotaSyncLogo size={76} />

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderStrong },
          ]}
        >
          <Ionicons
            name={
              isRejected || isSuspended
                ? "close-circle-outline"
                : "hourglass-outline"
            }
            size={48}
            color={isRejected || isSuspended ? colors.danger : colors.primary}
          />

          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {isRejected
              ? "Solicitação Recusada"
              : isSuspended
                ? "Acesso Temporariamente Suspenso"
                : "Aguardando Aprovação da Empresa"}
          </Text>

          <Text style={[styles.desc, { color: colors.textSecondary }]}>
            {isRejected
              ? `O administrador da empresa ${company?.name ?? ""} não aprovou esta solicitação. Fale diretamente com o gerente da loja.`
              : isSuspended
                ? `Seu acesso na empresa ${company?.name ?? ""} está suspenso no momento. Entre em contato com o administrador.`
                : `Olá, ${courier?.username ?? ""}! Seu cadastro foi enviado para o administrador de ${company?.name ?? "sua empresa"}. Assim que aprovado, você terá acesso imediato às entregas.`}
          </Text>

          {!isRejected ? (
            <BigButton
              label="Verificar Aprovação Agora"
              iconName="refresh-outline"
              colors={colors}
              variant="primary"
              loading={checking}
              style={{ alignSelf: "stretch" }}
              onPress={handleCheckAgain}
            />
          ) : null}

          <BigButton
            label="Sair da Conta"
            iconName="log-out-outline"
            colors={colors}
            variant="secondary"
            compact
            style={{ alignSelf: "stretch" }}
            onPress={signOut}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  card: {
    width: "100%",
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 22,
    alignItems: "center",
    gap: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  desc: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 21,
  },
});
