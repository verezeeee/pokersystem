# Resumo Executivo  
Este documento apresenta uma especificação detalhada para implementação de um sistema B2B white-label de gestão de cash games de poker. A arquitetura sugerida é em microserviços hospedados na AWS (Kubernetes/EKS), com banco de dados PostgreSQL multi-tenant (schema por cliente)【67†L89-L97】【79†L90-L97】. O backend em Node.js (TypeScript) expõe APIs REST/GraphQL autenticadas via OAuth2/JWT, atendendo apps React Native (jogador/dealer) e portal web admin. O modelo de dados relaciona clubes, jogadores, mesas, sessões, fichas e transações (buy-in/cashout/rake), com exemplos de DDL SQL e JSON. A integração de pagamentos será feita com AbacatePay (PIX e cartão)【64†L58-L66】【65†L119-L124】: o fluxo inclui criação de cobranças, captura do usuário no checkout e processamento de webhooks `billing.paid` para confirmar pagamentos. Haverá tratamento de idempotência e reconciliação de falhas conforme recomendação do gateway. Para suporte offline, o app dealer armazenará dados localmente (SQLite/Realm), com sincronização eventual via filas (Kafka) e resolução de conflitos simples (por timestamp/idempotência). Em segurança, todas as comunicações usam TLS e os dados sensíveis (tokens, informações pessoais) são criptografados em repouso. O sistema implementa controle de acesso baseado em papéis (owner, manager, dealer, player) e auditoria de logs imutáveis. Estão previstas medidas PCI-DSS (dados de cartão apenas em AbacatePay)【74†L255-L263】 e conformidade LGPD (tratamento de CPFs, e-mails etc. segundo princípios de finalidade, adequação, segurança etc.【77†L418-L427】). A infraestrutura AWS recomendada inclui EKS, RDS (Postgres), ElastiCache Redis, filas (MSK/RabbitMQ) e CI/CD (GitHub Actions).  

Os requisitos não-funcionais contemplam SLA de alta disponibilidade (>99,9%), latências baixas (API <200ms) e escalabilidade automática (auto-scaling EC2/EKS). As etapas de integração e testes incluem testes unitários, integração e carga (via ferramentas AWS). Um runbook aborda onboarding de novos clubes, monitoramento de fraudes (limites de transações) e resposta a incidentes. Finalmente, há um roadmap de sprints (com backlog, pontos de história e critérios de aceite) para entrega do MVP e versões subsequentes. Em suma, esta especificação serve como guia completo para orientar um agente de IA na construção do sistema, incluindo diagramas mermaid, exemplos de código/configuração e referências oficiais (API AbacatePay【61†L59-L63】【65†L119-L124】, React Native【87†L99-L107】, PostgreSQL multi-tenant【67†L89-L97】, PCI-DSS【74†L255-L263】, LGPD【77†L418-L427】, AWS【79†L90-L97】, Kubernetes, OAuth2【93†L181-L189】, OWASP【82†L120-L128】 etc.).  

## 1. Arquitetura de Sistema (Multi-Tenant, Microsserviços)  
A arquitetura proposta é em **nuvem AWS**, usando microserviços containerizados (Docker) orquestrados por Kubernetes (EKS). O ambiente será composto por:  

- **Clientes Front-end:** Aplicativo React Native (jogador e dealer) e portal Web/Admin (React ou similar).  
- **API Gateway / Ingress:** Uma entrada (por ex. AWS API Gateway ou ingress no K8s) expõe APIs REST/GraphQL ao frontend. Toda requisição passa por um serviço de autorização (OAuth2/JWT).  
- **Serviços Backend:** Vários microserviços em Node.js/TypeScript, comunicando-se por HTTP/HTTPS internos e filas (Kafka/RabbitMQ). Principais:  
  - *Serviço de Autenticação/Autorização:* Emite tokens JWT (Bearer) via OAuth2 (ex: Authorization Code ou Password Grant) e valida permissões. Usa HTTPS (TLS obrigatório【93†L181-L189】) e OAuth2 para emissão de tokens de acesso. Armazena credenciais de usuários (hashes), papéis e clientes (clubs).  
  - *Serviço de Cash Game:* Gestão de jogos: mesas, sessões, jogadores, buy-ins, add-ons e cálculo de rake. Conecta-se ao banco PostgreSQL isolado por esquema (um schema por clube)【67†L89-L97】【79†L90-L97】, ao Redis (cache de sessões) e a filas (Kafka) para eventos assíncronos (ex: encerramento de sessão).  
  - *Serviço de Pagamentos:* Encapsula integrações com AbacatePay (API e webhooks)【64†L58-L66】【65†L119-L124】. Cria cobranças (PIX/cartão) e recebe webhooks `billing.paid`/`failed` para atualizar estados de transação. É responsável por idempotência (filtrar duplicatas) e reconciliação com o Cash Game Service.  
  - *Serviço Administrativo:* Gera relatórios fiscais, analytics e dashboards. Aciona consultas aos dados em RDS e talvez data warehouse (ex.: AWS Redshift) para análises históricas.  
  - *Serviço de Notificações:* Envia emails/Push/SMS (via SNS/SES ou serviços externos) para comunicações (convites, alerts de fila, promoções). Pode ser parte do Cash Game ou separado.  

- **Banco de Dados (PostgreSQL):** Amazon RDS ou Aurora PostgreSQL em multi-AZ. Um único cluster contém vários *schemas* – um schema para cada clube (isolamento de dados)【67†L89-L97】【79†L90-L97】. Cada schema replica a estrutura de tabelas do sistema. Esse modelo (schema por tenant) equilibra isolamento e gestão centralizada【67†L89-L97】. Backups são diários (RDS Snapshot) e logs de transação são armazenados para auditoria.  

- **Cache e Filas:** ElastiCache Redis para sessões e tokens curtos; Apache Kafka (MSK) ou RabbitMQ para filas de eventos (compras pendentes offline, notificações, logs agregados). Por exemplo, cada compra offline gravada localmente é enfileirada no broker até ser processada no servidor.  

- **Infraestrutura:** Tudo empacotado em containers Docker, orquestrado via Kubernetes no EKS. Load balancers públicos (NLB/ALB) direcionam tráfego HTTP/S para os pods. Uso de Auto Scaling Groups para instâncias, e de Horizontal Pod Autoscaler (HPA) para serviços Kubernetes. Exemplo de topologia:  

```mermaid
flowchart LR
    subgraph Frontend
      RN_App[Mobile App (React Native)] -->|HTTPS| API_GW[(API Gateway/Ingress)]
      Dealer_App[Dealer App (React Native)] -->|HTTPS| API_GW
      Admin_UI[Portal Admin (Web)] -->|HTTPS| API_GW
    end
    subgraph Backend
      API_GW --> AuthService[Auth/OAuth2 Service]
      API_GW --> CashGameSvc[Cash Game Service]
      API_GW --> PaymentSvc[Payment Service]
      API_GW --> NotificationSvc[Notification Service]
      CashGameSvc --> DB[(Postgres (Multi-Tenant))]
      CashGameSvc --> Redis[(Redis Cache)]
      CashGameSvc --> Kafka[(Kafka/RabbitMQ)]
      AuthService --> DB
      PaymentSvc --> AbacatePay[(AbacatePay Gateway)]
      AbacatePay --> WebhookEndpoint[Webhook Endpoint]
    end
```

Este diagrama mostra o fluxo geral: todos os clientes (jogador, dealer, admin) falam com o API Gateway. Os serviços backend se comunicam com banco, cache e filas, além de integrarem com AbacatePay para transações financeiras.

## 2. Modelo de Dados Relacional (PostgreSQL)  

A seguir estão as principais **entidades e tabelas** em um esquema de clube (nota: cada clube terá sua própria cópia destas tabelas):

| Entidade    | Colunas Principais                                                                                               |
|-------------|------------------------------------------------------------------------------------------------------------------|
| **clubs**   | `id UUID PK`, `name TEXT`, `address JSONB`, `config JSONB` (e.g. rake settings, timezone), `owner_id UUID`      |
| **users**   | `id UUID PK`, `club_id UUID FK`, `name TEXT`, `email TEXT UNIQUE`, `phone TEXT`, `password_hash TEXT`, `role TEXT` (owner/manager/dealer) |
| **players** | `id UUID PK`, `club_id UUID FK`, `name TEXT`, `email TEXT`, `phone TEXT`, `tax_id TEXT`, `deposit MONEY`         |
| **tables**  | `id UUID PK`, `club_id UUID FK`, `name TEXT`, `small_blind INT`, `big_blind INT`, `rake_percent NUMERIC`, `is_active BOOL` |
| **sessions**| `id UUID PK`, `table_id UUID FK`, `start_time TIMESTAMP`, `end_time TIMESTAMP`, `status TEXT` (OPEN/CLOSED)      |
| **transactions** | `id UUID PK`, `session_id UUID FK`, `player_id UUID FK`, `type TEXT` (BUYIN/ADDON/CASHOUT/RAKE), `amount MONEY`, `timestamp TIMESTAMP` |
| **rake_pot**| `id UUID PK`, `session_id UUID FK`, `total_rake MONEY`, `distributed JSONB` (how rake was split)               |
| **kyc_info**| `id UUID PK`, `player_id UUID FK`, `doc_type TEXT`, `doc_number TEXT`, `address TEXT`, `verified BOOL`           |
| **logs**    | `id UUID PK`, `user_id UUID`, `action TEXT`, `details JSONB`, `timestamp TIMESTAMP` (audit log imutável)        |

Por exemplo, em SQL DDL simplificado: 
```sql
CREATE TABLE players (
  id UUID PRIMARY KEY,
  club_id UUID NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  tax_id TEXT,
  deposit MONEY DEFAULT 0
);

CREATE TABLE tables (
  id UUID PRIMARY KEY,
  club_id UUID NOT NULL,
  name TEXT NOT NULL,
  small_blind INT NOT NULL,
  big_blind INT NOT NULL,
  rake_percent NUMERIC(5,2) NOT NULL,
  is_active BOOL DEFAULT TRUE
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  table_id UUID NOT NULL REFERENCES tables(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  status TEXT DEFAULT 'OPEN'
);
```

**Exemplos JSON de payload para APIs** (REST ou GraphQL):

- *Criação de jogador (Player):*  
  ```json
  {
    "name": "José Silva",
    "email": "jose.silva@example.com",
    "phone": "(11) 91234-5678",
    "taxId": "123.456.789-01"
  }
  ```
- *Definição de uma mesa (Table):*  
  ```json
  {
    "name": "Mesa 1 - SALA VIP",
    "smallBlind": 10,
    "bigBlind": 20,
    "rakePercent": 5.0
  }
  ```
- *Registro de transação (buy-in):*  
  ```json
  {
    "sessionId": "550e8400-e29b-41d4-a716-446655440000",
    "playerId": "660e8400-e29b-41d4-a716-446655440111",
    "type": "BUYIN",
    "amount": 100.00
  }
  ```

Cada serviço backend validará e mapeará estes JSON para as tabelas correspondentes. O campo `club_id` (tenant) é inferido do contexto (token do usuário ou subdomínio) devido ao modelo multi-tenant (schema isolado)【67†L89-L97】.  

## 3. Contratos de API REST/GraphQL  
As APIs serão projetadas com autenticação **JWT Bearer** (OAuth2) e escopo por papel (role). Em todas as requisições protegidas, incluir `Authorization: Bearer <token>` no cabeçalho【93†L181-L189】. Exemplos de endpoints principais:

| Método | Endpoint                         | Descrição                              | Payload Exemplo                      | Respostas Chave           |
|--------|----------------------------------|----------------------------------------|--------------------------------------|---------------------------|
| `POST` | `/auth/login`                    | Autentica usuário, retorna JWT         | `{"email":"x","password":"x"}`      | `200 OK`: `{ accessToken, expiresIn }` <br> `401` não autorizado |
| `GET`  | `/clubs`                         | Lista clubes (admin)                   | -                                    | `200 OK`: lista de clubes |
| `POST` | `/clubs`                         | Cadastra novo clube (registro inic.)   | `{ "name": "Clube A", "address": {...} }` | `201 Criado`: `{ "id": ... }` |
| `GET`  | `/clubs/{clubId}/tables`         | Lista mesas do clube                   | -                                    | `200 OK`: `[ {id,name,...} ]` |
| `POST` | `/clubs/{clubId}/tables`         | Cria mesa nova no clube                | `{ "name": "...", "smallBlind": 5, ... }` | `201 Criado`: mesa completa |
| `PUT`  | `/tables/{tableId}/start`        | Inicia sessão de cash game na mesa     | -                                    | `200 OK`: `{ "sessionId": ... }` |
| `PUT`  | `/tables/{tableId}/stop`         | Encerra sessão na mesa atual           | -                                    | `200 OK` |
| `POST` | `/sessions/{sessionId}/transactions` | Registra compra/rebuy/addon por jogador | `{ "playerId": "...", "type": "BUYIN", "amount": 150.00 }` | `200 OK`: transação registrada |
| `POST` | `/payments/create`               | Cria cobrança no AbacatePay (PIX/Cartão)【64†L58-L66】 | `{ "amount":200.00, "method":"PIX", "externalId":"sessao123" }` | `200 OK`: `{ "paymentUrl": "https://pay.abacatepay.com/..." }` |
| `POST` | `/webhooks/abacatepay`           | Endpoint para webhooks da AbacatePay【65†L119-L124】 | Recebe JSON de evento (ver seção 4) | `200 OK` ao processar |
| `GET`  | `/reports/rake?clubId=...&period=2026-03` | Relatório de rake mensal            | -                                    | `200 OK`: dados fiscais |

Todas as rotas retornam JSON estruturado, e utilizam códigos HTTP padrão (`200` OK, `201` Criado, `400` Requisição inválida, `401` não autorizado, `403` proibido, `404` não encontrado etc.). Deve-se implementar **rate limiting** (ex.: 100 req/min por usuário) para evitar abusos. As APIs sensíveis (transações, cadastro de mesas) exigem nível de acesso mínimo (somente dealer/manager/owner) usando RBAC interno (ver seção Segurança). 

Para exemplo de autenticação, após `/auth/login` o cliente recebe um token JWT contendo `userId`, `clubId`, `role`. Em cada chamada, o backend valida o token (p.ex. via middleware JWT) e autoriza conforme papéis. O uso de HTTPS/TLS é mandatório【93†L181-L189】 para proteção do token em trânsito.  

## 4. Integração com AbacatePay (PIX/Cartão)  
O fluxo de pagamento usa o gateway **AbacatePay**. Resumo dos passos:  
1. **Criar cobrança:** Ao iniciar uma compra de fichas (via app ou admin), nosso sistema faz `POST /payments/create`, que internamente chama a API AbacatePay `POST /v1/billing/create`【64†L58-L66】. Enviamos valor, métodos (`"PIX","CARD"`), descrição, `customerId` (cadastrado previamente no AbacatePay) e `externalId` (p.ex. ID da sessão de poker) no JSON.  
2. **Checkout:** AbacatePay retorna um `paymentUrl` para o checkout (e.g. `https://pay.abacatepay.com/bill-XXXX`). O app abre esta URL no navegador/iframe para o usuário concluir o pagamento PIX ou cartão.  
3. **Webhook de confirmação:** Quando o usuário paga, a AbacatePay envia um webhook HTTP `POST` para nosso endpoint `/webhooks/abacatepay` com payload tipo:  
   ```json
   {
     "event": "billing.paid",
     "data": {
       "id": "bill_abc123",
       "externalId": "sessao123",
       "amount": 10000,
       "status": "PAID",
       "paidAmount": 10000,
       "customer": { "id": "cust_abc", "email": "jose@..." }
     }
   }
   ```  
   (exemplo adaptado de【65†L72-L80】【65†L133-L142】).  
4. **Processamento Idempotente:** Nosso webhook handler deve verificar `event == "billing.paid"` e usar o campo `externalId` ou `id` para conciliar a sessão/compra correspondente. Devemos tratar o evento de forma idempotente: ignorar webhooks duplicados (ex.: usando chave única do ID do evento) e responder `200 OK` rapidamente para não gerar reenvios.  
5. **Atualização no Sistema:** Com o pagamento confirmado, registramos internamente a transação (com `type: BUYIN` e `amount` igual a `data.paidAmount`) e liberamos as fichas ao jogador. Se falhar (`billing.failed`), registrar erro. Todas as falhas devem ser logadas e reportadas à equipe (por webhook `billing.failed` também).  
6. **Segurança:** As chamadas à AbacatePay usam chave privada (Bearer token no header) fornecida pela API. Os webhooks incluem um *secret* na URL ou header HMAC (configurável no dashboard da AbacatePay【65†L105-L113】). Devemos validar esse segredo e a assinatura HMAC (se disponível) antes de processar o payload【65†L97-L105】.  

Fluxo resumido em diagrama de sequência mermaid:

```mermaid
sequenceDiagram
    participant App as App/Frontend
    participant API as Nosso Backend
    participant APIGW as AbacatePay
    participant Webhook as Nosso Webhook
    App->>API: POST /payments/create (solicita cobrança)
    API->>APIGW: POST /v1/billing/create (with PIX, amount...)
    APIGW-->>API: retorna {"id": "...", "url": "https://pay..."}
    API-->>App: retorna {"paymentUrl": "..."}
    App->>Cliente: mostra tela de pagamento AbacatePay (PIX/Cartão)
    Cliente->>APIGW: efetua pagamento (PIX/Cartão)
    APIGW-->>Webhook: POST /webhooks/abacatepay (event: billing.paid)
    Webhook->>API: valida secret/HMAC e confirma pagamento
    API-->>Banco: registra transação BUYIN/CASHOUT correspondente
    API-->>Webhook: responde 200 OK
```

Todas as interações com o gateway usam HTTPS e seguem padrão JSON. Além disso, a AbacatePay recomenda usar *idempotency keys* se disponível (não documentado explicitamente na v1, mas importante para evitar transações duplas).

## 5. Sincronização Offline (Dealer App)  
Para cenários com internet instável (salas remotas), o **dealer app** permitirá operar offline, armazenando dados localmente e sincronizando depois. A estratégia inclui:  

- **Armazenamento Local:** Utilizar SQLite (via biblioteca como `react-native-sqlite-storage`) ou Realm para dados offline. Criar tabelas locais que espelham transações pendentes (ex.: `pending_transactions`) e o estado atual da mesa.  
- **Fila Local de Eventos:** Cada vez que o dealer registra uma compra/add ou cashout, gravar localmente (INSERT na fila) antes de tentar enviar ao servidor.  
- **Sincronização:** Quando houver conexão, o app tenta transmitir transações pendentes ao backend, uma a uma. Por exemplo:
  ```  
  Loop sobre transações locais:
    POST /sessions/{sessionId}/transactions com os dados locais
    Se 200 OK: remover item da fila local
    Se erro de conflito (e.g. sessão fechada): registrar log de erro
  ```
- **Resolução de Conflitos:** Ocasionalmente, dois dealers podem sincronizar transações simultaneamente. Empregar controle via *unique IDs* nas transações (UUID) e utilizar chave natural (sessionId+playerId+timestamp) no servidor para detectar duplicatas. Se conflito (registro já existe), ignorar duplicação. Em última instância, aderir à consistência eventual: o servidor acumulará todas as operações recebidas.  
- **Exemplo de fluxo em mermaid (offline -> online):**  
  ```mermaid
  sequenceDiagram
      participant Dealer as Dealer App
      participant LocalDB as SQLite Local
      participant Server as Backend API
      Dealer->>LocalDB: INSERT transaction (tipo=BUYIN, amount)
      Note right of LocalDB: Transação pendente (fila offline)
      Dealer->>Server: POST /transactions (falha: sem conexão)
      Note right of Dealer: Modo offline ativo
      alt Reconexão
        Dealer->>Server: Envia transação pendente (POST /transactions)
        Server-->>Dealer: 200 OK
        Dealer->>LocalDB: DELETE transação pendente
      else Continua sem net
        loop
          Dealer->>LocalDB: Permanece adicionando transações localmente
        end
      end
  ```
- **Garantia de Consistência:** Ao entrar online, o app sincroniza *antes de iniciar nova sessão*. O backend deve aceitar múltiplas transmissões da mesma transação (idempotência) e confirmar ao final (ex.: respondendo com o estado atualizado da mesa).  

Essa abordagem segue práticas de *offline-first*, usando armazenamento local e filas (como recomendado para apps móveis)【87†L129-L137】. 

## 6. Segurança e Compliance  

**Criptografia:** Todo tráfego HTTP é sobre TLS/HTTPS (certificados AWS ACM). Dados sensíveis armazenados (senha de usuário, tokens de acesso, dados pessoais) devem ser cifrados em repouso: por exemplo, usar o recurso de “Transparent Data Encryption” do RDS ou criptografar colunas com AES no banco. Não guardar dados de cartão (PCI-DSS) – delegar ao AbacatePay【74†L255-L263】. Tokens JWT em clientes móveis devem usar Secure Store/Keychain (não AsyncStorage) para não expor em texto【87†L129-L137】.  

**Controle de Acesso (RBAC/ABAC):** Implementar papéis fixos:  
- `OWNER`: dono do clube – pode gerenciar tudo (mesas, usuários, relatórios).  
- `MANAGER`: gerente – mesas, sessões, vendas, consulta relatórios.  
- `DEALER`: dealer – abertura/fechamento de sessão e registro de transações.  
- `PLAYER`: jogador – ver saldo de fichas/entradas (pouco acesso).  

No sistema, cada requisição verifica o `role` do JWT e permissões associadas. Por exemplo, somente OWNER/MANAGER podem chamar `POST /clubs/{id}/tables`, e somente DEALER pode executar transações durante sessão. Recomenda-se mecanismo de *permission checks* em middleware ou no serviço.  

**Logs e Auditoria:** Todas as ações críticas (criação/fechamento de mesa, transações financeiras, login) são gravadas na tabela `logs` com `user_id` e timestamp, e armazenadas de forma imutável. Use append-only log ou sistema WORM se necessário. Esses logs facilitam auditoria e detecção de fraudes.

**Conformidade PCI-DSS:** O sistema NÃO deve armazenar dados de cartão. O escopo PCI se limita ao gateway (AbacatePay)【74†L255-L263】. Devemos cumprir ao menos PCI SAQ A (apenas integrando-se a provedores). É mandatório usar HTTPS e proteger endpoint do webhook (p.ex. com secret).  

**LGPD (Privacidade):** A LGPD (Lei 13.709/2018) exige proteger dados pessoais (nome, CPF, email, etc.). Princípios aplicáveis ao sistema: **finalidade, necessidade, segurança, transparência e responsabilização**【77†L418-L427】. Implementações práticas:  
- Coletar somente CPF/email/telefone estritamente necessários.  
- Informar política de privacidade.  
- Permitir que usuários (jogadores) acessem/solicitem remoção de seus dados.  
- Criptografar CPFs/emails no banco.  
- Registrar consentimento (por exemplo, checkbox ao instalar app).  

**KYC/AML:** De acordo, manter KYC básico dos jogadores (CPF, foto de documento) para evitar uso por menores ou fraude. Não existe lei específica além da LGPD, mas melhores práticas anti-lavagem envolvem verificar identidade dos participantes. Armazenar verificação de idade e documentos no `kyc_info`. 

**Outras boas práticas (OWASP):** Seguir OWASP MAS e OWASP Top-10 para mobile e API【82†L120-L128】. Exemplos: never armazenar chaves secretas em código do app【87†L99-L107】 (usar backend), validar e higienizar entradas no servidor, usar dependências seguras.  

## 7. Infraestrutura e Deployment  

**Cloud (AWS):** Recomendamos implantar em Amazon EKS (Kubernetes) para facilidade de escalonamento. Componentes chave:  
- **EKS Cluster:** control plane gerenciado (gratuito), 3 nós EC2 (p. ex. t3.medium) rodando pods. Pods deployados via Deployment/StatefulSet.  
- **Banco de Dados:** RDS/Aurora PostgreSQL (multi-AZ) para alta disponibilidade. Schema por tenant conforme modelo multi-tenant. Backups automatizados diários.  
- **Cache:** ElastiCache Redis (cluster simples) para caching de dados voláteis.  
- **Filas:** Amazon MSK (Kafka) ou RabbitMQ auto-gerenciado em K8s.  
- **Balanceamento:** Application Load Balancer (ALB) ou API Gateway para o tráfego HTTP externo. NAT Gateway ou Internet Gateway para pods privados.  
- **Armazenamento:** S3 para arquivos estáticos (logo do clube, recibos em PDF). ECR para imagens Docker.  

**CI/CD (GitHub Actions):** Exemplo de pipeline simplificado:  
```yaml
name: CI

on:
  push:
    branches: [ main, develop ]

jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with: node-version: '18'
      - run: npm install
      - run: npm run lint
      - run: npm test
      - run: npm run build

  dockerize:
    needs: build-test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: docker/setup-buildx-action@v3
      - uses: actions/setup-node@v3
        with: node-version: '18'
      - run: npm install && npm run build
      - uses: docker/build-push-action@v3
        with:
          context: ./service-directory
          push: true
          tags: myrepo/service:latest
```
Esse pipeline realiza testes e build do backend e empacota imagens Docker. Em seguida, poderíamos usar GitHub Actions ou CD para atualizar o cluster (ex.: `kubectl apply` ou ArgoCD).  

**Observabilidade:** Implantar ferramentas de monitoramento e logs:  
- **Logs Centralizados:** Enviar logs para ELK (Elastic) ou AWS CloudWatch Logs. Registrar métricas de negócio (receita, jogadores ativos).  
- **Métricas:** Prometheus no cluster coletando métricas dos serviços (latência, uso de CPU, contadores de transações). Grafana para dashboards.  
- **Alertas:** Configurar alertas de nuvem (ex: AWS CloudWatch Alarms ou Prometheus Alertmanager) para eventos críticos (queda de service, alta latência, tentativas de fraude).  

**Backups e DR:** Além do RDS (snapshots diários), fazer backup das imagens do container registradas e das configurações do Kubernetes. Documentar plano de recuperação (por exemplo, scripts Terraform/CloudFormation para recriar infraestrutura).  

**Custos Estimados (mensal):**  

| Serviço/AWS             | Detalhes                          | Estimativa (USD) |
|-------------------------|-----------------------------------|------------------|
| EKS (3x t3.medium nodes)| ~2 vCPU,4GB cada                 | ~$90             |
| RDS PostgreSQL          | db.t3.medium (2 vCPU,4GB) + 100GB | ~$60             |
| ElastiCache Redis       | cache.t3.micro                    | ~$15             |
| Load Balancer + NAT     | ALB + Egress                      | ~$30             |
| Data e Transferência    | S3 (armazenamento 50GB)           | ~$5              |
| **Total Aproximado**    |                                   | **~$200**        |

*(Valores aproximados; em reais, considerar câmbio atual. Uma configuração inicial modesta fica em torno de R$1.000/mês.)*  

## 8. Requisitos Não-Funcionais (SLAs, Performance)  

- **SLA/Disponibilidade:** Objetivo de disponibilidade ≥99,9% (multi-AZ RDS e EKS). Planos de manutenção e atualizações devem ser feitas em janelas controladas.  
- **Latência:** APIs devem responder em <200ms em média sob carga normal. Respostas de leitura (GET) rápidas (usar cache Redis), escrita em <300ms.  
- **Throughput:** Suporte a milhares de transações simultâneas. Escalar serviços horizontalmente (K8s HPA) conforme CPU/memória ocupada.  
- **Tolerância a Falhas:** Serviços stateless devem recriar réplicas automaticamente (Deployments com `replicas: 3`). Mecanismos de retry em filas (Kafka).  
- **Limites por Tenant:** Cada clube isolado pode ter limites: sugerir max 20 mesas simultâneas no plano básico. Para uso intensivo (p.ex., grandes torneios), provisionar mais recursos ou plano premium. Configurar rate limits por clube para não afetar outros.  
- **Segurança:** Conformidade PCI-DSS (gateway), LGPD (dados pessoa), e prevenção a ataques (input validation, proteção contra SQL Injection, XSS no admin).

## 9. Estratégia de Testes  

- **Testes Unitários:** Cobertura de código para funções críticas (cálculo de rake, validações). Ferramentas: Jest ou Mocha no Node.js.  
- **Testes de Integração:** Validar endpoints API (usar supertest ou Postman). Testar integração com PostgreSQL (banco em memória ou docker).  
- **Testes End-to-End:** Simular fluxo completo (usuário compra fichas via app, dealer registra jogo, payment via AbacatePay). Podem usar frameworks como Cypress (web) e Detox (app React Native).  
- **Testes de Carga:** Uso de ferramentas como k6 ou JMeter simulando centenas de jogadores; medir latência sob carga. Acompanhar limites de CPU/memória do cluster.  
- **Testes de Segurança:** Scans automáticos (Snyk, OWASP ZAP) no código e endpoints, para detecção de vulnerabilidades. Testar TLS, CORS, headers de segurança.  
- **Testes de Webhook:** Simular webhooks AbacatePay (exemplo de payload) e verificar comportamentos (p.ex. reenvio de falhas).  
- **Testes Offline:** No app dealer, desconectar rede e testar sequência de gravação local e sincronização posterior.  

## 10. Operações e Runbook  

- **Onboarding de Novo Clube:** Processo simplificado: dono cadastra-se no sistema (aplicativo ou portal), cria conta do clube (gera clube_id/tenant), configura mesas básicas e perfil. O sistema automaticamente provisiona schemas e quotas. (Scripts de migrar DB e criar schema por exemplo:  
  ```bash
  createdb main_db
  psql main_db -c "CREATE SCHEMA IF NOT EXISTS club_abc AUTHORIZATION app_user;"
  psql main_db -c "CREATE TABLE club_abc.players (...); CREATE TABLE club_abc.tables(...);"
  ```  
- **Migração de Dados:** Caso um clube migre de outro sistema, fornecer scripts de importação CSV/JSON que mapeiam para as tabelas correspondentes. Garantir consistência de IDs e transações financeiras.  
- **Monitoramento de Fraudes:** Definir alertas para atividades suspeitas: compra muito alta de fichas por jogador, múltiplos buy-ins rápidos, divergência no total de fichas em mesa. O sistema deve logar erros de conciliação (ex.: charge não confirmado).  
- **Incidentes:** Ter playbook definindo passos para queda de serviço (roll-back de deploy, escala temporária de nós), vazamento (revogar chaves, notificar autoridades) e fraudes detectadas.  
- **Suporte:** Chat/Email de suporte ativo para donos de clubes, com acesso a logs de auditoria para investigação.  

## 11. Roadmap Técnico e Backlog (Agile)  

**Epics e tarefas iniciais:** Em metodologia ágil (Scrum), sugerimos dividir em sprints (2 semanas) com priorização de MVP mínimo. Exemplo:  

| Épico                    | Tarefas Principais                                                  | Estimativa (story points) |
|--------------------------|---------------------------------------------------------------------|---------------------------|
| **Autenticação/User Management** | Configurar OAuth2/JWT (Keycloak ou Passport.js), endpoints /login, /users<br>RBAC roles | 8 pt                    |
| **Multi-tenant DB Setup** | Configurar RDS Postgres e esquema por tenant【67†L89-L97】, scripts de migração  | 5 pt                    |
| **Serviço de Mesas/CashGame** | CRUD mesas, abrir/fechar sessão, cálculo de blinds e rake          | 13 pt                   |
| **Modelo de Dados**      | Definir DDL PostgreSQL (tabelas) e Sequelize/TypeORM models        | 5 pt                    |
| **APIs de Transações**   | Endpoints /transactions (buy-in/addon/cashout), lógica no serviço | 8 pt                    |
| **Integração AbacatePay**| SDK ou chamadas REST para AbacatePay, tratamento de webhooks【65†L119-L124】 | 8 pt                    |
| **Frontend React Native**| Implementar telas básicas (login, listagem de mesas, compra fichas) | 13 pt                   |
| **Sincronização Offline**| Armazenar transações localmente (SQLite), lógica de envio pós-online | 8 pt                    |
| **Relatórios/Admin**     | Painel simples: resumo de sessões, rake mensal (pode ser query SQL)| 5 pt                    |
| **Infra/CD**             | IaC básico (Terraform/CloudFormation), pipeline CI/CD (GitHub Actions) | 5 pt                    |
| **Segurança/Logging**    | Implementar criptografia (bcrypt), logs de auditoria, testes de penetração| 8 pt              |

**Cronograma aproximado:** MVP em ~3 meses (6 sprints), com marcos:  
- **Sprint 1-2:** Estrutura de autenticação e multi-tenant DB, CRUD básico de mesas e sessões.  
- **Sprint 3:** Transações de buy-in/addon e cálculo de rake; backend básico.  
- **Sprint 4:** Integração com AbacatePay (cobranças e webhooks)【64†L58-L66】【65†L119-L124】; testes de pagamento.  
- **Sprint 5:** Apps móveis e dealer offline (UI React Native, sincronização local)【87†L129-L137】.  
- **Sprint 6:** Portal admin, relatórios e polimentos de segurança (flag RGPD, logs OWASP)【82†L120-L128】【77†L418-L427】.  

Pontos de história são estimativos; ajustar de acordo com a velocidade real do time/IA. Cada sprint deve incluir testes e documentação mínimas.

## 12. Checklist de Entregáveis e Critérios de Aceitação  

Para cada épico/dependência, definimos critérios claros:  

- **Auth/User:** usuários podem registrar-se, logar e obter token JWT; endpoints negam acesso sem token ou com token inválido.  
- **Mesas/CashGame:** é possível criar mesaa com blinds configurados; iniciar sessão define `status=OPEN`; encerrar sessão fecha. Ao fechar, não são mais aceitas transações.  
- **Transações:** BUYIN e CASHOUT atualizam saldos dos jogadores corretamente; o total de fichas no sistema é consistente com entradas/saídas registradas. Taxa de rake é calculada e armazenada.  
- **Pagamento:** ao criar cobrança, a API retorna URL do checkout; ao simular webhook `billing.paid`, o sistema credita o jogador e dispara evento interno. Se não receber webhook em X segundos, marcar cobrança como pendente.  
- **Offline Sync:** em modo offline, transações são gravadas localmente; ao reconectar, todas são enviadas com sucesso (emitir logs de sincronização). Conflitos resolvem (apagar duplicados) sem perda de registro.  
- **Segurança:** testes de penetração (ferramentas) não encontram falhas críticas; senhas e tokens são armazenados criptografados; o app móvel não vaza secrets (segundo recomendação React Native【87†L99-L107】).  
- **Infra/Custos:** o sistema sobrevive a reboot abrupto (pods reinicializam, reconnect no K8s); backup RDS restaura base a ponto no tempo. Custo permanece dentro do previsto (ex.: <R\$2.000/mês para ambiente de produção inicial).  
- **Performance:** sob carga nominal (ex: 100 transações/min), a latência permanece aceitável (<300ms) e sem erros.  
- **Compliance:** logs de auditoria ficam imutáveis e armazenados por ≥5 anos; política de privacidade explicita o uso de dados pessoais em conformidade com LGPD【77†L418-L427】.  

Esta especificação, com diagramas mermaid e exemplos de código/CI/CD, fornece um guia completo para implementação pelo agente de IA. As referências citadas (ex: documentação AbacatePay【61†L59-L63】【65†L119-L124】, React Native【87†L99-L107】, PostgreSQL multi-tenant【67†L89-L97】, PCI-DSS【74†L255-L263】, LGPD【77†L418-L427】 e OWASP【82†L120-L128】) reforçam a validade das escolhas e práticas recomendadas aqui.  

