# Poker System

Sistema **B2B white-label** para gestão de **cash games de poker**, conforme especificação em `deep-research-report.md`.

## Estrutura

```
poker-system/
├── backend/          # Node.js/TypeScript (Fastify + Prisma)
├── admin/            # Portal Admin (React + Vite)
├── mobile/           # Apps mobile (Expo)
├── docker-compose.yml
└── .env.example
```

## Início Rápido

### 1. Pré-requisitos
- Node.js 18+
- Docker Desktop (para Postgres e Redis)
- Expo CLI: `npm install -g expo-cli`

### 2. Configurar ambiente

```bash
cp .env.example backend/.env
# Edite backend/.env com suas variáveis (AbacatePay API key, JWT secret, etc.)
```

### 3. Subir banco de dados

```bash
docker compose up -d
```

### 4. Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed         # Cria clube demo, owner, dealer e jogadores teste
npm run dev          # API em http://localhost:3000
```

**Credenciais do seed:**
- Owner: `owner@pokerclub.com` / `changeme123`
- Dealer: `dealer@pokerclub.com` / `dealer123`

### 5. Admin Portal

```bash
cd admin
npm install
npm run dev          # Portal em http://localhost:5173
```

### 6. Apps Mobile (Expo)

```bash
cd mobile
npm install
npx expo start       # Use Expo Go no celular
```

---

## API Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/auth/login` | Login → retorna JWT |
| POST | `/auth/register` | Cadastrar usuário (OWNER/MANAGER) |
| GET  | `/auth/me` | Dados do usuário autenticado |
| GET/POST | `/clubs` | Listar/criar clubes |
| GET/POST | `/clubs/:id/tables` | Mesas do clube |
| GET/POST | `/clubs/:id/players` | Jogadores do clube |
| PUT | `/tables/:id/start` | Iniciar sessão |
| PUT | `/tables/:id/stop` | Encerrar sessão |
| POST | `/sessions/:id/transactions` | Registrar BUYIN/ADDON/CASHOUT/RAKE |
| GET  | `/sessions/:id/summary` | Resumo financeiro da sessão |
| POST | `/payments/create` | Criar cobrança AbacatePay |
| POST | `/payments/webhooks/abacatepay` | Receber webhook de pagamento |
| GET  | `/reports/rake?period=YYYY-MM` | Relatório de rake |
| GET  | `/health` | Health check |

---

## Configuração AbacatePay

No `backend/.env`:
```env
ABACATEPAY_API_KEY=seu_token_aqui
ABACATEPAY_WEBHOOK_SECRET=seu_webhook_secret
```

Em dev, se não houver API key, o sistema usa URL de simulação local.  
Para testar webhook localmente:
```bash
curl -X POST http://localhost:3000/payments/simulate/SEU_EXTERNAL_ID
```

---

## Testes

```bash
cd backend
npm test                              # Todos os testes
npm test -- --coverage               # Com cobertura
npm test -- auth                     # Só testes de auth
```

Testes cobertos:
- `AuthService` — login, senha errada, usuário inativo, registro
- `TransactionsService` — sessão fechada, idempotência, isolamento de clube, cálculo de resumo
- `PaymentsService` — webhook PAID/FAILED, idempotência, secret inválido, evento desconhecido

---

## Papéis (RBAC)

| Papel | Permissões |
|-------|-----------|
| OWNER | Tudo: mesas, usuários, relatórios, configurações |
| MANAGER | Mesas, sessões, transações, relatórios |
| DEALER | Iniciar/encerrar sessões, registrar transações |
| PLAYER | Visualizar próprio saldo e sessões |

---

## Arquitetura

Ver `deep-research-report.md` para especificação completa da arquitetura AWS (EKS, RDS, Redis, Kafka) e plano de implantação em produção.

> **Dev local**: Docker Compose com Postgres 15 e Redis 7.  
> **Prod**: AWS EKS + RDS Aurora PostgreSQL + ElastiCache Redis.
