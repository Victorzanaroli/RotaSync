# 🛵⚡ RotaSync v2 — Plataforma Multiempresa de Logística para Entregas

Aplicativo mobile (**React Native + Expo SDK 58 + TypeScript**) desenvolvido sob **Clean Architecture, DDD, TDD, Design Centrado no Usuário (DCU)** e conformidade com a **LGPD (Lei nº 13.709/2018)** para pizzarias, lanchonetes, restaurantes e operações de delivery.

---

## ✨ Principais Recursos da v2

### 🏢 1. Arquitetura Multiempresa & Endereço Base Configurável
- Sem endereço fixo chumbado no código: no cadastro da empresa (ou em **Empresa & Configurações**), o administrador define o **Nome da Empresa**, o **Segmento** e o **Endereço Base de Saída e Retorno** (por digitação ou **GPS Atual** via geocodificação reversa).
- Cada empresa recebe um **Código de Convite exclusivo** (ex.: `DIVINO-4821`) para vincular sua equipe de entregadores.

### 📊 2. Painel Administrativo (`ADMIN`)
- **Acompanhamento Ao Vivo (Mapa + Expedição):** Visualize em tempo real no mapa Leaflet os motoboys que estão **em rota ativa**, o que está saindo da empresa, progresso das entregas e valores a cobrar na rua.
- **Gestão de Equipe & Aprovações:** Aprove ou recuse solicitações de novos entregadores em 1 toque, cadastre novos entregadores já aprovados e suspenda/reative acessos.
- **Contabilizadores por Entregador:** Entregas de hoje, total acumulado, saídas concluídas e quilometragem percorrida por cada entregador.

### 🛵 3. App do Entregador (`COURIER`)
- **Captura Inteligente de Notinhas (100% Real, sem gerador aleatório):** Fotografe uma ou várias notinhas (câmera ou galeria) para extração automática via IA/OCR de **cliente, endereço, status de pagamento (`PAGO` vs `COBRAR` + troco) e descrição dos itens**, ou cadastre manualmente.
- **Otimização Automática de Rota (OSRM):** Calcula a ordem mais rápida saindo e **retornando ao Endereço Base configurado da empresa**.
- **Google Maps em Modo Moto (1 Toque) + Waze:** Abre direto no modo duas rodas (`mode=l` / `two-wheeler`) e fixa uma **notificação interativa no topo** com os dados do pedido e botão **"↩️ Voltar ao RotaSync"**.
- **Confirmação Protegida contra Chuva (*Slide-to-Confirm*):** Previne toques acidentais na moto.

### 🔒 4. Segurança & LGPD
- **Consentimento Explícito LGPD** no cadastro + Modal de Política de Privacidade + **Exportação de Dados** e **Exclusão de Conta (Art. 18 LGPD)**.
- **Localização Transparente e Efêmera:** GPS do motoboy só é compartilhado com o ADM durante rota ativa e é **limpo automaticamente** ao concluir a entrega ou sair da conta.
- **Senhas Fortes Obrigatórias** (8+ caracteres, maiúscula, minúscula, número e especial), **Biometria exclusiva por Impressão Digital**, `LargeSecureStore` (AES-256) e **RLS Multiempresa** no Supabase (`supabase/schema.sql`).

---

## 🔗 Atualização do Banco Supabase (`mcnbkpvxqpsrfkozfyjg`)

Execute o script atualizado [supabase/schema.sql](./supabase/schema.sql) no SQL Editor do seu projeto Supabase:
`https://supabase.com/dashboard/project/mcnbkpvxqpsrfkozfyjg/sql/new`

---

## 🚀 Rodando Localmente e Gerando `.APK`

```bash
# Validar tipagem e suíte de testes TDD
npm run typecheck
npm test

# Rodar no Expo Go
npx expo start

# Gerar APK instalável (EAS Build)
eas build -p android --profile preview
```
