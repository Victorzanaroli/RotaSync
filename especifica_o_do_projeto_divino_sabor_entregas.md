# Especificação do Projeto: Divino Sabor Entregas

## 1. Visão Geral e Contexto

O **Divino Sabor Entregas** é um aplicativo mobile desenvolvido para otimizar a rotina de entregas (motoboys) da empresa **Divino Sabor**, localizada em **Varginha - MG**.

### Problema Resolvido (Dor do Usuário)

Em dias de chuva ou de alta demanda, manusear as notinhas de papel para digitar endereços manualmente no GPS e conferir pedidos molha e danifica os comprovantes (que precisam ser preservados para a conferência de entregas na loja), além de atrasar o retorno para buscar novos pedidos.

### Objetivo

Permitir que qualquer entregador da loja crie sua conta, tire fotos de múltiplas notinhas antes de sair, extraia automaticamente os dados essenciais, **calcule e ordene automaticamente a rota mais rápida** (independente da ordem em que as fotos foram tiradas) passando por todos os clientes e **retornando ao endereço fixo da loja**, integrando com o **Google Maps ou Waze em 1 toque** (sem precisar digitar nada) e mantendo os detalhes do pedido acessíveis de forma compacta no topo — tudo **100% gratuito (sem cadastro de cartão de crédito ou custos adicionais)**.

## 2. Stack Tecnológica e Diretrizes de Agentes

* **Uso obrigatório da pasta de agentes:** Antes de iniciar qualquer código, analisar rigorosamente a pasta de agentes existente no projeto (foco nos **Agentes Mobile**) e seguir toda a estrutura de pastas, arquitetura, padrões de código, testes e fluxo de trabalho definidos por eles.

* **Framework Principal:** **React Native com Expo (TypeScript)**.

* **Compatibilidade com Expo Go e Build Instalável:**

  * O projeto deve ser **100% compatível com o Expo Go** para facilitar testes rápidos no celular durante o desenvolvimento (evitando bibliotecas que exijam código nativo customizado ou *eject*).

  * Deve incluir configuração pronta para **EAS Build** (perfil `preview` gerando `.apk` para Android), permitindo gerar um **link baixável** para instalar e usar o aplicativo diretamente no celular na rua sem depender do computador ligado.

* **Regra de Custo Zero (100% Gratuito):**

  * Não utilizar serviços que exijam cadastro de cartão de crédito ou faturamento (como Google Maps Platform / Navigation SDK pago).

  * **Cérebro de Otimização de Rota (Ordem A -> B -> C -> Loja):** **Nominatim (OpenStreetMap)** para geocodificar os endereços (priorizando Varginha - MG) e **OSRM** (servidor público, endpoint `/trip` com origem e destino fixos na loja) para reordenar automaticamente as notinhas na sequência mais rápida.

  * **Mapa interno de visualização (Tema Escuro e Claro):** **Leaflet** renderizado via `react-native-webview` com troca dinâmica de tiles gratuitos conforme o tema escolhido pelo usuário:
    * **Tema Escuro:** **CartoDB Dark Matter**.
    * **Tema Claro:** **CartoDB Positron** ou **OpenStreetMap padrão**.

  * **Navegação GPS Principal (Google Maps e Waze Gratuitos):** Integração por *deep linking* nativo (`Linking.openURL`) permitindo abrir a navegação passo a passo tanto no **Google Maps (padrão)** quanto no **Waze**, já com o endereço/destino preenchido (sem precisar vincular conta paga nem digitar nada). A escolha do GPS preferido fica salva no perfil do usuário, além de permitir alternar rapidamente na própria tela de rota.

  * **Autenticação, Biometria e Preparação para Supabase:**
    * Camada de autenticação desacoplada (padrão *Repository/Service*) funcionando localmente no início e **pronta para plugar o Supabase Auth** posteriormente (via `@supabase/supabase-js` e variáveis no `.env`).
    * **Biometria (Digital):** `expo-local-authentication` (restrito à autenticação por impressão digital) + `expo-secure-store` para armazenar com segurança as credenciais/sessão do usuário após ele ativar a biometria no perfil.

  * **Resumo Fixo no Topo durante o GPS:** Uso de `expo-notifications` para disparar uma notificação de resumo do pedido ativo (status de pagamento + itens) sempre que o entregador abrir o GPS externo, permitindo conferir os dados no topo da tela mesmo fora do app.

  * **Câmera / Fotos:** `expo-image-picker` ou `expo-camera`.

  * **Localização / GPS:** `expo-location` (acompanhamento em tempo real da posição do motoboy).

  * **Persistência Local:** `expo-sqlite` ou armazenamento local conforme o padrão dos agentes, garantindo que a fila de entregas, o tema e a preferência de GPS não se percam se o app fechar ou o sinal oscilar na chuva.

* **Identidade Visual:** Utilizar o arquivo de **logo** já presente na pasta raiz do projeto (`Divino Sabor Entregas`) para o ícone do app (`app.json`), splash screen, tela de login e cabeçalho.

* **Temas (Escuro e Claro):**
  * **Modo Escuro (Dark Mode)** como padrão inicial, com paleta derivada da logo da loja.
  * **Modo Claro (Light Mode)** selecionável pelo usuário para maior conforto visual/acessibilidade (especialmente sob sol forte ou para quem prefere fundo claro).
  * A troca de tema deve atualizar **toda a interface do aplicativo e o estilo do mapa (Leaflet)** instantaneamente, mantendo alto contraste e botões grandes pensados para uso em suporte de moto com luvas ou chuva.

## 3. Endereço Base (Ponto de Partida e Retorno Obrigatório)

* **Loja:** Divino Sabor

* **Endereço Fixo:** Rua Noruega, 310 - Jardim Andere, Varginha - MG

* *Regra:* Toda rota otimizada deve considerar este endereço como o **ponto de partida e destino final obrigatório** após a última entrega.

## 4. Funcionalidades Principais

### 4.1. Autenticação, Biometria (Digital) e Perfil

* **Tela de Login e Cadastro:**
  * Cadastro de novos entregadores com **E-mail**, **Nome de Usuário** e **Senha**.
  * Login utilizando **E-mail (ou Nome de Usuário)** e **Senha**.
  * **Login rápido por Digital (Biometria):** Se o usuário já tiver ativado a biometria no perfil, a tela de login exibe o botão/prompt de **Entrar com Digital**, validando a impressão digital salva no aparelho (`expo-local-authentication`) e recuperando o acesso automaticamente via `expo-secure-store` (sem suporte a reconhecimento facial — foco exclusivo em digital).
  * Arquitetura preparada para integração futura com o **Supabase** (autenticação e sincronização de perfil/histórico).

* **Tela de Perfil e Configurações:**
  * Exibição dos dados básicos do entregador (Nome de Usuário e E-mail) e botão de **Sair (Logout)**.
  * **Ativar/Desativar Biometria (Digital):** Chave (*switch*) para o usuário habilitar o login por impressão digital após entrar na conta (verificando automaticamente se o celular possui leitor de digital cadastrado).
  * **Aparência (Tema Escuro / Tema Claro):** Seletor que altera imediatamente o tema de todo o aplicativo e dos tiles do mapa.
  * **GPS Padrão:** Seletor para definir **Google Maps** ou **Waze** como navegador principal.

### 4.2. Captura de Pedidos (Foto / Leitura Inteligente + Entrada Manual)

* **Leitura por Foto (Principal):** Permitir tirar foto (ou selecionar da galeria) de uma ou várias notinhas em sequência, em qualquer ordem.

* **Estratégia de Leitura (Compatível com Expo Go e Sem Cobrança):** Utilizar uma camada de serviço desacoplada para leitura das notinhas via HTTP, preparada para usar uma API gratuita sem necessidade de cartão de crédito (como **OCR.space Free** ou **Gemini API Free Tier** via Google AI Studio, configurável no `.env`), com parser resiliente para diferentes layouts de notinhas térmicas.

* **Dados Extraídos por Notinha:**

  1. **Endereço completo:** Priorizar automaticamente **Varginha - MG** na geocodificação quando a cidade não estiver explícita na notinha.

  2. **Itens do pedido:** Descrição detalhada (quantidade de pizzas, sabores, bordas, refrigerantes, observações).

  3. **Status de Pagamento:**

     * Se **JÁ ESTIVER PAGO** (ex.: pago online/Pix/app): exibir apenas o status **"PAGO"** (sem necessidade de mostrar o valor).

     * Se **NÃO ESTIVER PAGO**: destacar que precisa cobrar, exibindo a **forma de pagamento** (Dinheiro, Cartão de Crédito/Débito, Pix na entrega) e o **valor / troco**, se constar na notinha.

* **Cadastro e Edição Manual (Alternativo):** Permitir adicionar um pedido manualmente ou corrigir rapidamente qualquer dado extraído antes de iniciar a rota.

### 4.3. Otimização Automática da Ordem das Entregas

* O entregador tira fotos de N notinhas (ex.: 3 pedidos) sem se preocupar com a ordem.

* O aplicativo geocodifica todos os endereços e calcula automaticamente via **OSRM** qual é a **sequência mais rápida** saindo da loja, passando por todos os clientes e **voltando para a loja** (`Rua Noruega, 310 - Jardim Andere, Varginha - MG`).

* A rota final sempre contém uma etapa extra automática no fim da fila: **Retorno à Loja**.

### 4.4. Tela de Entrega Ativa (Prioridade para o GPS + Topo Compacto)

Projetada para máxima agilidade na moto, dando destaque ao mapa/navegação sem poluir a tela:

1. **Barra Superior Compacta e Expansível (Detalhes do Pedido):**

   * Fixada no topo da tela ocupando pouco espaço vertical (para priorizar o mapa abaixo).

   * **Estado recolhido (padrão):** Mostra de forma direta o indicador da parada (*Entrega 1 de 3* ou *Retorno à Loja*), o **endereço**, a **badge de pagamento** (verde para *PAGO*; destaque de alerta para *COBRAR + forma/valor*) e um **botão compacto para expandir os detalhes**.

   * **Estado expandido (1 toque):** Abre rapidamente a lista completa do pedido (pizzas, sabores, bebidas e observações) sem sair da tela.

2. **Área Principal (Mapa + Navegação Google Maps / Waze):**

   * Ocupa a maior parte da tela com o mapa (Leaflet/OSRM, acompanhando o tema escuro ou claro escolhido) mostrando a posição atual do motoboy e a visão geral da rota otimizada.

   * **Ação de Navegação (Google Maps e Waze):** Botão principal de destaque para iniciar a navegação no GPS escolhido (**Google Maps** como padrão) acompanhado de um seletor rápido ou botão secundário para abrir no **Waze** (memorizando a preferência do motoboy). Com 1 toque, envia o destino da entrega atual direto para o app escolhido (zero digitação) e dispara a **notificação fixa no topo do celular** com o resumo do pedido e pagamento.

3. **Ação de Confirmação (Rodapé):**

   * Botão grande e acessível (ou *slide-to-confirm* para evitar toques acidentais com gotas de chuva): **"Confirmar Entrega"**.

### 4.5. Fluxo Sequencial de Entregas

1. O entregador faz login (por senha ou digital), escaneia as notinhas na loja (em qualquer ordem), confere rapidamente a lista otimizada e inicia a rota.

2. O app exibe o **Pedido 1** (definido automaticamente como o mais eficiente) com a barra compacta no topo e as opções de navegação (**Google Maps** ou **Waze**).

3. O entregador toca para navegar no GPS de sua preferência, vai guiado por voz/mapa até a porta do cliente (com o resumo do pedido disponível na notificação no topo).

4. Ao chegar, toca no botão *Voltar* do celular para retornar ao app, confere os detalhes do pedido se precisar e aciona **"Confirmar Entrega"**.

5. O app marca o pedido como concluído, avança automaticamente para o **Pedido 2** (já recalculado a partir da posição atual) e deixa o botão pronto para iniciar a próxima navegação com 1 toque.

6. Ao confirmar a **última entrega** da fila, o app carrega automaticamente a rota de retorno mais rápida para a **Divino Sabor (Rua Noruega, 310 - Jd. Andere)** pronta para abrir no Google Maps ou Waze.

## 5. Requisitos Não Funcionais e UX

* **Simplicidade e Agilidade:** Sem telas burocráticas ou excesso de menus. Foco total em: *Entrar (Digital/Senha) -> Escanear -> Otimizar -> Navegar (Google Maps ou Waze) -> Confirmar -> Voltar para a loja*.

* **Resiliência:** Tratamento adequado de erros de permissão de GPS/câmera/notificações, verificação de disponibilidade de leitor biométrico no dispositivo, falha de leitura de imagem, endereço não encontrado no Nominatim (mantendo ainda assim o botão funcional de envio de texto para o Google Maps/Waze), verificação caso o Waze/Maps não esteja instalado no aparelho, e queda momentânea de internet (mantendo os dados dos pedidos e preferências salvos localmente no aparelho).

* **Qualidade:** Código limpo, modular, testável e livre de falhas, seguindo estritamente as definições dos agentes mobile do repositório.