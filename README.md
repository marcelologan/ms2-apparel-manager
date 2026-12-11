# MS² Apparel Manager

Sistema web monotenant para **Planejamento e Controle da Produção (PCP)** e acompanhamento de chão de fábrica de confecções de vestuário (`MVP v1.0`).

---

## Funcionalidades Principais

- **Autenticação JWT Stateless & RBAC (`RF01`, `RF02`):** Login com e-mail e senha (`bcrypt` + JWT), controle de perfis (`ADMIN`, `PCP`, `SUPERVISOR`) e inativação lógica preservando autoria histórica (`RN01`, `RN10`).
- **Catálogo de Referências / Modelos (`RF03`):** Cadastro e manutenção de modelos de vestuário com código único, categoria, preço de custo, preço de venda, observações técnicas e controle de disponibilidade (`RN04`).
- **Emissão de Ordens de Produção com Grade (`RF04`):** Emissão transacional de OPs (`OP-YYYY-NNN`) com grade obrigatória `Cor × Tamanho × Quantidade` sem duplicidades (`RN03`), prazo de entrega e *snapshot* financeiro imutável de custo e venda (`RN11`).
- **Fluxo Fabril Fixo, Retrabalho e Fechamento Quantitativo (`RF05`–`RF10`):**
  - Máquina de estados linear: `PLANEJADA` → `CORTE` → `COSTURA` → `ACABAMENTO` → `QUALIDADE` → `EXPEDICAO` (+ estado terminal `CANCELADA`).
  - Retrocesso por retrabalho entre etapas produtivas mediante justificativa obrigatória (`RN06`).
  - Fechamento quantitativo obrigatório na transição `QUALIDADE` → `EXPEDICAO` validando `1ª Qualidade + 2ª Qualidade + Perda Definitiva = Total Planejado` (`RN07`).
  - Timeline unificada com histórico de transições e ocorrências operacionais imutáveis (`RN10`).
  - *Hard delete* exclusivo para OPs em `PLANEJADA` e cancelamento lógico com motivo obrigatório para OPs em produção (`RN09`).
- **Visões Kanban e Tabela (`RF05`):** Quadro Kanban por etapa com ações rápidas e listagem tabular com filtros por código/SKU, etapa, referência e prazo, com isolamento automático por setor para `SUPERVISOR` (`RN02`).
- **Dashboard Segmentado por Perfil e Setor (`RF11`, `RN02`, `RN12`):**
  - `ADMIN`: visão operacional global + indicadores financeiros consolidados (custo total, receita estimada, lucro, margem `%` e desperdício em `R$` e `%`).
  - `PCP`: visão operacional global da fábrica (sem dados financeiros).
  - `SUPERVISOR`: visão restrita às métricas do próprio setor (incluindo consolidado de fechamentos exclusivamente para o setor `QUALIDADE`, sem dados financeiros).

---

## Telas do Sistema

### 1. Dashboard de Produção (`ADMIN` — Escopo Global + Financeiro)
Visão consolidada de OPs ativas, atrasadas, retrabalhos, distribuição por etapa, taxas de qualidade no fechamento e indicadores financeiros das OPs finalizadas.

![Dashboard de Produção (ADMIN)](docs/screenshots/dashboard-admin.png)

### 2. Ordens de Produção (Tabela com Filtros)
Acompanhamento tabular com busca por código da OP/SKU/modelo e filtros por etapa, referência e prazo.

![Ordens de Produção](docs/screenshots/orders-table.png)

### 3. Detalhamento da OP (`OrderDetailDrawer`)
Painel lateral completo exibindo resumo operacional, fechamento quantitativo (`RN07`), resumo financeiro restrito ao `ADMIN` (`RN12`), grade `Cor × Tamanho` e timeline imutável de etapas e ocorrências.

![Detalhes da Ordem de Produção](docs/screenshots/order-detail-drawer.png)

### 4. Referências / Modelos de Vestuário
Catálogo de modelos com busca, filtro por status, visualização de preços (`ADMIN`/`PCP`) e inativação lógica.

![Referências e Modelos](docs/screenshots/references-catalog.png)

### 5. Gestão de Usuários (`ADMIN`)
Administração de contas internas, vínculo obrigatório de setor para supervisores (`RN01`) e inativação lógica (`RN10`).

![Gestão de Usuários](docs/screenshots/users-management.png)

---

## Perfis de Acesso e Segregação (`RBAC`)

| Perfil | Escopo | Permissões Principais | Visibilidade Financeira (`RN12`) |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | Global | Acesso completo: usuários, referências, OPs, Kanban, Dashboard global e financeiro. | Completa (referências, resumo da OP e Dashboard). |
| **`PCP`** | Global | Gerencia referências, emite/movimenta/cancela/exclui OPs e acompanha Dashboard operacional global. | Apenas `costPrice` e `salePrice` no cadastro de referências (omitida em OPs e Dashboard). |
| **`SUPERVISOR`** | Setor (`CORTE`, `COSTURA`, `ACABAMENTO`, `QUALIDADE`, `EXPEDICAO`) | Visualiza e movimenta apenas OPs no próprio setor, registra ocorrências e acompanha Dashboard do setor (`RN02`). | Nenhuma (campos financeiros omitidos em todos os endpoints e telas). |

---

## Stack Tecnológica e Arquitetura

- **Backend (`/backend`):** Node.js, Express, TypeScript (estrito, zero `any`), `mysql2/promise` com SQL explícito (sem ORM), `bcrypt` e `jsonwebtoken`.
- **Frontend (`/frontend`):** React 19, Vite, TypeScript, Tailwind CSS v4 e Lucide React (`Inter` + `JetBrains Mono`).
- **Banco de Dados:** MySQL 8+ (`ENGINE=InnoDB`, `utf8mb4_unicode_ci`, valores monetários em `DECIMAL(12, 2)` e timestamps em UTC).

### Estrutura do Monorepo

```text
/
├── AGENTS.md                 # Governança, convenções e regras do projeto
├── README.md
├── docs/
│   ├── architecture.md       # Camadas, máquina de estados e contratos da API
│   ├── database.md           # Convenções e schema DDL completo (MySQL 8+)
│   ├── design.md             # Tokens visuais, componentes e travas de UX
│   ├── requirements.md       # Escopo, atores, RF, RNF e RN01–RN12
│   └── screenshots/          # Capturas de tela do MVP
├── backend/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── database/
│       ├── dtos/
│       ├── middlewares/
│       ├── repositories/
│       ├── routes/
│       ├── services/
│       └── types/
└── frontend/
    └── src/
        ├── components/
        │   ├── domain/
        │   ├── layout/
        │   └── ui/
        ├── contexts/
        ├── pages/
        ├── routes/
        ├── services/
        └── types/
```

Fluxo unidirecional obrigatório no backend:
`routes` → `middlewares` → `controllers` → `services` → `repositories` → `MySQL`

---

## Como Executar Localmente

### Pré-requisitos
- **Node.js** 20+ e **npm**
- **MySQL** 8+ em execução

### 1. Configurar variáveis de ambiente
Crie os arquivos `.env` a partir dos exemplos do repositório (não versione arquivos `.env`):

- Copie `backend/.env.example` para `backend/.env` e ajuste credenciais do MySQL, `JWT_SECRET` e dados do usuário `ADMIN` inicial (`SEED_ADMIN_*`).
- Copie `frontend/.env.example` para `frontend/.env` (padrão `VITE_API_URL=http://localhost:3333/api`).

### 2. Inicializar banco e subir o Backend

```bash
cd backend
npm install
npm run seed
npm run dev
```

- O comando `npm run seed` cria o banco (se necessário), aplica todas as tabelas (`CREATE TABLE IF NOT EXISTS`) e cadastra o usuário `ADMIN` inicial de forma idempotente.
- API disponível por padrão em `http://localhost:3333` (healthcheck em `GET /api/health`).

### 3. Subir o Frontend

```bash
cd frontend
npm install
npm run dev
```

- Aplicação web disponível por padrão em `http://localhost:5173`.

---

## Verificação (Build e Lint)

```bash
cd backend && npm run build && npm run lint
cd frontend && npm run build && npm run lint
```

---

## Documentação Técnica

- [Requisitos e Regras de Negócio (`RF` / `RNF` / `RN`)](docs/requirements.md)
- [Modelagem de Dados e DDL MySQL](docs/database.md)
- [Arquitetura, Máquina de Estados e Contratos da API](docs/architecture.md)
- [Design System e Inventário de UI](docs/design.md)
- [Governança de Contexto (`AGENTS.md`)](AGENTS.md)
