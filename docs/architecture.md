# Arquitetura do MS² Apparel Manager

## 1. Topologia, Stack, Autenticação e Seed

### Topologia Monorepo
```text
/
├── AGENTS.md
├── docs/
│   ├── requirements.md
│   ├── database.md
│   ├── architecture.md
│   └── design.md
├── backend/
│   └── src/
│       ├── config/
│       ├── database/
│       ├── types/
│       ├── dtos/
│       ├── middlewares/
│       ├── repositories/
│       ├── services/
│       ├── controllers/
│       └── routes/
└── frontend/
    └── src/
        ├── components/
        │   ├── domain/
        │   └── ui/
        ├── contexts/
        ├── pages/
        ├── services/
        └── types/
```

### Stack e Segurança
- **Backend:** Node.js, Express, TypeScript (estrito, zero `any`), `mysql2/promise` (SQL explícito, sem ORM), `bcrypt` e `jsonwebtoken`.
- **Autenticação JWT Stateless (`RNF02`):** Header `Authorization: Bearer <token>`. Payload assinado contém `{ id, role, sector }`.
- **Healthcheck (`RNF05`):** `GET /api/health` executa `SELECT 1` no pool MySQL e retorna `200 OK` (ou `503 Service Unavailable` se o banco estiver inacessível).
- **Seed Inicial Idempotente (`RNF05`):** `npm run seed` executa o DDL de `docs/database.md` (`CREATE TABLE IF NOT EXISTS`) e cria o usuário `ADMIN` padrão (via variáveis de ambiente `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD`) apenas se ainda não existir.

---

## 2. Arquitetura em Camadas (`/backend/src`)

Fluxo unidirecional obrigatório:
`routes` → `middlewares` → `controllers` → `services` → `repositories` → `MySQL`

- **`types/` e `dtos/`:** Interfaces de domínio (`User`, `ProductReference`, `ProductionOrder`, `ProductionOrderItem`, `StageHistoryEntry`, `OrderNote`) e contratos de entrada/saída em `camelCase`.
- **`middlewares/`:**
  - `ensureAuthenticated`: valida JWT e injeta `req.user = { id, role, sector }`.
  - `ensureRole(...roles)`: bloqueia acesso por perfil com `403 Forbidden`.
  - `errorHandler`: converte erros de domínio (`AppError`) em respostas HTTP padronizadas (`400`, `401`, `403`, `404`, `409`).
- **`repositories/`:** Única camada que executa SQL e mapeia `snake_case` → `camelCase`. Aceita opcionalmente `PoolConnection` para participar de transações gerenciadas pela camada `services/`.
- **`services/`:** Concentra todas as Regras de Negócio (`RN01`–`RN10`), validação da máquina de estados, cálculo de `plannedTotal`, validação matemática do fechamento (`RN07`) e controle transacional (`beginTransaction` / `commit` / `rollback`):
  - `ProductionOrderService.create`: transação gravando `production_orders` + `production_order_items` + registro inicial em `production_order_stage_history`.
  - `ProductionOrderService.transitionStage`: transação validando `RN02`, `RN05`, `RN06`, `RN07`, `RN08`, atualizando `production_orders` e inserindo em `production_order_stage_history`.
  - `ProductionOrderService.cancel`: transação validando `RN08` e `RN09`, atualizando status para `CANCELADA` com `cancel_reason` e gravando histórico.
- **`controllers/`:** Camada fina; extrai parâmetros de `req`, chama o `Service` e retorna status HTTP adequado.
- **`routes/`:** Arquivos modulares (`auth.routes.ts`, `users.routes.ts`, `references.routes.ts`, `orders.routes.ts`, `dashboard.routes.ts`) agregados obrigatoriamente em `src/routes/index.ts`.

---

## 3. Máquina de Estados da Ordem de Produção (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> PLANEJADA: RF04 Emissao de OP com Grade (RN03, RN04)
    PLANEJADA --> [*]: RF10 Hard Delete - Apenas ADMIN/PCP (RN09)

    PLANEJADA --> CORTE: RF07 Liberacao - Apenas ADMIN/PCP (RN05)
    CORTE --> COSTURA: RF07 Avanco linear (RN02, RN05)
    COSTURA --> ACABAMENTO: RF07 Avanco linear (RN02, RN05)
    ACABAMENTO --> QUALIDADE: RF07 Avanco linear (RN02, RN05)
    QUALIDADE --> EXPEDICAO: RF08 Fechamento Quantitativo (RN07)

    COSTURA --> CORTE: RF07 Retrabalho + Justificativa (RN06)
    ACABAMENTO --> COSTURA: RF07 Retrabalho + Justificativa (RN06)
    ACABAMENTO --> CORTE: RF07 Retrabalho + Justificativa (RN06)
    QUALIDADE --> ACABAMENTO: RF07 Retrabalho + Justificativa (RN06)
    QUALIDADE --> COSTURA: RF07 Retrabalho + Justificativa (RN06)
    QUALIDADE --> CORTE: RF07 Retrabalho + Justificativa (RN06)

    CORTE --> CANCELADA: RF10 Cancelamento + Motivo - ADMIN/PCP (RN09)
    COSTURA --> CANCELADA: RF10 Cancelamento + Motivo - ADMIN/PCP (RN09)
    ACABAMENTO --> CANCELADA: RF10 Cancelamento + Motivo - ADMIN/PCP (RN09)
    QUALIDADE --> CANCELADA: RF10 Cancelamento + Motivo - ADMIN/PCP (RN09)

    EXPEDICAO --> [*]: Terminal Imutavel (RN08)
    CANCELADA --> [*]: Terminal Imutavel (RN08)
```

---

## 4. Contratos Principais da API (`/api`)

### Saúde e Autenticação
| Método | Rota | Perfis | Comportamento / Regras | HTTP |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Público | Valida conexão com MySQL (`RNF05`). | `200`, `503` |
| `POST` | `/api/auth/login` | Público | Valida credenciais e `is_active = TRUE` (`RF01`). Retorna `{ token, user }`. | `200`, `400`, `401` |

### Usuários (`RF02`, `RN01`, `RN10`)
| Método | Rota | Perfis | Comportamento / Regras | HTTP |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | `ADMIN` | Lista usuários com filtro opcional `?isActive=true\|false`. | `200`, `401`, `403` |
| `POST` | `/api/users` | `ADMIN` | Cria usuário com hash `bcrypt`. Valida `RN01` (`SUPERVISOR` exige `sector`; `ADMIN`/`PCP` exige `sector = null`). | `201`, `400`, `403`, `409` |
| `PATCH` | `/api/users/:id` | `ADMIN` | Atualiza nome, perfil, setor (`RN01`) ou `isActive` (`RN10`). Sem rota `DELETE`. | `200`, `400`, `403`, `404` |

### Referências / Modelos (`RF03`, `RN04`, `RN12`)
| Método | Rota | Perfis | Comportamento / Regras | HTTP |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/references` | `ADMIN`, `PCP`, `SUPERVISOR` | Lista referências (`?search=&isActive=`). Retorna `costPrice` e `salePrice` apenas para `ADMIN` e `PCP`; omite ambos para `SUPERVISOR` (`RN12`). | `200`, `401` |
| `POST` | `/api/references` | `ADMIN`, `PCP` | Cadastra nova referência com `code` único, `costPrice > 0` e `salePrice > 0`. | `201`, `400`, `403`, `409` |
| `PATCH` | `/api/references/:id` | `ADMIN`, `PCP` | Edita dados (incluindo preços) ou inativa (`isActive = false`, `RN04`). Sem rota `DELETE`. | `200`, `400`, `403`, `404`, `409` |

### Ordens de Produção (`RF04`–`RF10`, `RN02`–`RN12`)
| Método | Rota | Perfis | Comportamento / Regras | HTTP |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/orders` | Todos | Lista OPs com filtros `?status=&referenceId=&overdue=true\|false&search=`. Para `SUPERVISOR`, aplica filtro forçado no backend para o próprio `sector` (`RN02`). Omite `unitCost` e `unitSalePrice` para `PCP` e `SUPERVISOR` (`RN12`). | `200`, `401` |
| `GET` | `/api/orders/:id` | Todos | Retorna `{ order, items, stageHistory, notes, financialSummary? }` (`RF06`), com `changedByName`/`createdByName` nos eventos e validação de escopo para `SUPERVISOR` (`RN02`). Inclui `financialSummary` e preços unitários (`unitCost`, `unitSalePrice`) **exclusivamente** para `ADMIN` (`RN12`). | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/orders` | `ADMIN`, `PCP` | **Transacional (`RNF03`):** valida referência ativa (`RN04`), grade não vazia com `quantity > 0` e sem duplicidade `(color, size)` (`RN03`), gera `orderCode` (`OP-YYYY-NNN`), copia `cost_price`/`sale_price` como snapshot (`RN11`), calcula `plannedTotal`, grava OP + itens + histórico inicial e retorna a OP criada com `items` (omitindo campos financeiros para `PCP`, `RN12`). | `201`, `400`, `403`, `404`, `409` |
| `PATCH` | `/api/orders/:id/stage` | Todos | **Transacional (`RNF03`):** movimenta etapa via `{ targetStatus, reason?, approvedQty?, secondQualityQty?, lossQty? }`. Valida `RN02` (setor do supervisor), `RN05` (ordem linear e liberação de `PLANEJADA` só por `ADMIN`/`PCP`), `RN06` (retrocesso apenas entre etapas produtivas com `reason` ≥ 10 chars e `is_rework = TRUE`), `RN07` (fechamento `QUALIDADE → EXPEDICAO` com `completed_at`), `RN08` (bloqueio terminal `409`) e rejeita `CANCELADA` (`400`). Retorna OP atualizada respeitando `RN12`. | `200`, `400`, `403`, `404`, `409` |
| `POST` | `/api/orders/:id/cancel` | `ADMIN`, `PCP` | **Transacional (`RNF03`):** cancela OP em produção (`CORTE` a `QUALIDADE`) exigindo `reason` ≥ 10 chars (`RN09`). Bloqueia em `PLANEJADA`, `EXPEDICAO` ou `CANCELADA` (`409`). | `200`, `400`, `403`, `404`, `409` |
| `DELETE` | `/api/orders/:id` | `ADMIN`, `PCP` | *Hard delete* permitido **apenas** se `status === 'PLANEJADA'` (`RN09`). Qualquer outro status retorna `409 Conflict`. | `204`, `400`, `403`, `404`, `409` |
| `POST` | `/api/orders/:id/notes` | Todos | Registra ocorrência imutável (`RF09`, `RN10`). Bloqueia em OPs terminais (`RN08`) e valida escopo do `SUPERVISOR` (`RN02`). | `201`, `400`, `403`, `404`, `409` |

### Dashboard (`RF11`, `RN02`, `RN12`)
| Método | Rota | Perfis | Comportamento / Regras | HTTP |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/metrics` | Todos | Retorna `{ scope: 'GLOBAL', operationalMetrics, financialMetrics }` para `ADMIN` (com OPs ativas/atrasadas/concluídas/canceladas, distribuição por etapa, taxas de qualidade `RN07`, contagem de retrabalhos e consolidado financeiro `totalCost`, `estimatedRevenue`, `estimatedProfit`, `profitMarginPct`, `wasteCost`, `wastePct` sobre OPs finalizadas); `{ scope: 'GLOBAL', operationalMetrics }` (omitindo `financialMetrics`) para `PCP`; e `{ scope: 'SECTOR', sector, sectorMetrics }` restrito ao `req.user.sector` (fila do setor, peças em andamento, OPs atrasadas, retrabalhos envolvendo o setor e, exclusivamente para `sector === 'QUALIDADE'`, `qualityMetrics` com o consolidado de fechamentos `QUALIDADE → EXPEDICAO` sem dados financeiros; bloqueia tentativas de consultar escopo global ou outro setor com `403`, `RN02`, `RN12`). | `200`, `400`, `401`, `403` |