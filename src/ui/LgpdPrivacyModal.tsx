import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BigButton } from "./BigButton";
import { AppThemeColors } from "./theme/colors";

export interface LgpdPrivacyModalProps {
  visible: boolean;
  onClose: () => void;
  colors: AppThemeColors;
}

export function LgpdPrivacyModal({ visible, onClose, colors }: LgpdPrivacyModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerTitleRow}>
              <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                Privacidade & LGPD — RotaSync
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Text style={[styles.sectionTitle, { color: colors.primary }]}>
              1. Finalidade e Minimização de Dados (Art. 6º LGPD)
            </Text>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              O RotaSync coleta apenas os dados estritamente necessários para a operação de
              entregas: nome de usuário, e-mail corporativo/pessoal, vínculo com a empresa
              selecionada e métricas de expedição (quantidade de entregas, distância e horários).
            </Text>

            <Text style={[styles.sectionTitle, { color: colors.primary }]}>
              2. Uso Transparente da Localização (GPS)
            </Text>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              A localização em tempo real do entregador é compartilhada com o painel do
              Administrador da sua empresa{" "}
              <Text style={{ fontWeight: "900", color: colors.textPrimary }}>
                exclusivamente enquanto há uma rota ativa em andamento
              </Text>
              , com a finalidade de acompanhar o andamento das entregas e apoiar a expedição.
              Assim que a rota é finalizada (retorno à base) ou o entregador sai do app, o
              compartilhamento de localização é encerrado e limpo automaticamente.
            </Text>

            <Text style={[styles.sectionTitle, { color: colors.primary }]}>
              3. Proteção de Notinhas e Dados de Clientes
            </Text>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              Fotos de notinhas não são armazenadas como arquivos públicos nem vendidas a
              terceiros. Os dados de entrega (endereço, itens e pagamento) ficam restritos ao
              entregador e ao administrador da respectiva empresa por meio de isolamento
              multiempresa (Row Level Security).
            </Text>

            <Text style={[styles.sectionTitle, { color: colors.primary }]}>
              4. Segurança e Direitos do Titular (Art. 18 LGPD)
            </Text>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              Sessões e credenciais biométricas (exclusivamente impressão digital) são cifradas
              em cofre seguro do dispositivo (AES-256 / Keychain / Keystore). Você pode a
              qualquer momento consultar, exportar um resumo dos seus dados ou excluir sua
              conta diretamente na tela de Perfil.
            </Text>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <BigButton
              label="Entendi e Fechar"
              iconName="checkmark-circle-outline"
              colors={colors}
              onPress={onClose}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "86%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: "900",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 18,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    marginTop: 4,
  },
  paragraph: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 21,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
});
