# 🛵⚡ RoatSync

Aplicativo mobile (**React Native + Expo SDK 58 + TypeScript**) desenvolvido com **Clean Architecture, DDD, TDD e Design Centrado no Usuário (DCU)** para otimização inteligente de rotas de entregas — configurado com base operacional na **Divino Sabor — Lanchonete & Pizzaria** (**Rua Noruega, 310 - Jardim Andere, Varginha - MG**).

---

## ✨ Funcionalidades Principais

1. **Autenticação + Login Rápido por Digital (Exclusivo Impressão Digital):**
   - Cadastro e login por **E-mail ou Nome de Usuário** + **Senha**.
   - Ativação de **Entrar com Digital** no Perfil (`expo-local-authentication` restrito a `FINGERPRINT` + cofre criptografado `expo-secure-store`).
   - Persistência local em **SQLite (WAL)** integrada ao **Supabase Auth & RLS** (`mcnbkpvxqpsrfkozfyjg`).
2. **Captura Inteligente de Múltiplas Notinhas (Custo Zero):**
   - Fotografe uma ou várias notinhas em qualquer ordem (câmera ou galeria) ou adicione/edite manualmente.
   - Suporte gratuito a **Gemini Flash Free Tier** e **OCR.space Free API**, combinados ao `ThermalReceiptParser` para extrair **endereço**, **itens detalhados** e **status de pagamento** (`PAGO` vs. `COBRAR` destacando forma, valor e troco).
3. **Otimização Automática da Rota (A → B → C → Retorno à Loja):**
   - Geocodificação automática via **Nominatim (OpenStreetMap)** priorizando **Varginha - MG**.
   - Reordenação da rota mais rápida via **OSRM (`/trip`)** com saída e **retorno obrigatório à loja (`Rua Noruega, 310 - Jardim Andere`)** + otimizador TSP `2-Opt` offline de contingência.
4. **Tela de Entrega Ativa para Uso na Moto:**
   - **Barra Superior Compacta e Expansível:** Exibe parada (*Entrega 1 de N* ou *Retorno à Loja*), endereço e badge de pagamento, expandindo os itens em 1 toque.
   - **Mapa Leaflet Dinâmico (Escuro e Claro):** Alterna instantaneamente entre **CartoDB Dark Matter** (padrão) e **CartoDB Positron** (alto contraste para sol forte).
   - **GPS em 1 Toque + Resumo no Topo:** Abre **Google Maps** ou **Waze** sem digitar nada e fixa uma notificação no topo do celular com o pagamento e os itens do pedido ativo.
   - **Confirmação Protegida contra Chuva (*Slide-to-Confirm*):** Evita toques acidentais de gotas d'água na tela e avança automaticamente para a próxima entrega até o retorno à loja.

---

## 🔗 Configuração do Supabase (`mcnbkpvxqpsrfkozfyjg`)

O projeto já está vinculado ao ID **`mcnbkpvxqpsrfkozfyjg`** em `.env`, `.mcp.json` e `supabase/config.toml`:

1. Acesse suas chaves públicas em: `https://supabase.com/dashboard/project/mcnbkpvxqpsrfkozfyjg/settings/api-keys` e cole a **Publishable Key** (ou `anon` key) em `EXPO_PUBLIC_SUPABASE_KEY` no arquivo `.env`.
2. Execute o script `supabase/schema.sql` no **SQL Editor** do painel Supabase (`https://supabase.com/dashboard/project/mcnbkpvxqpsrfkozfyjg/sql/new`) — ou rode via CLI `npx supabase db push`.

---

## 🚀 Como Rodar no Expo Go e Subir para o Git

```bash
# Iniciar servidor Expo (escaneie o QR Code no app Expo Go)
npx expo start

# Executar testes automatizados e validação TypeScript
npm test
npm run typecheck
```

### Repositório GitHub
```bash
git remote add origin https://github.com/Victorzanaroli/RotaSync.git
git push -u origin main
```

---

## 📦 Como Gerar o `.APK` Instalável (EAS Build)

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
