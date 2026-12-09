# AGENTS.md — Governança de Contexto (MS² Apparel Manager)

## 1. Stack e Estrutura

Monorepo dividido em `/backend`, `/frontend` e `/docs`:
- **Backend (`/backend`):** Node.js, Express, TypeScript (estrito), `mysql2/promise`, `bcrypt` e `jsonwebtoken`. **Proibido o uso de ORMs** (Prisma, Sequelize, TypeORM) — todo acesso ao MySQL 8+ deve ser via SQL explícito.
- **Frontend (`/frontend`):** SPA em React, Vite, TypeScript e Tailwind CSS.
- **Documentação (`/docs`):** `requirements.md`, `database.md`, `architecture.md` e `design.md`.

---

## 2. Comandos de Verificação

Antes de concluir qualquer tarefa ou abrir PR, execute obrigatoriamente:

```bash
cd backend && npm run build && npm run lint
cd frontend && npm run build && npm run lint
```

Nenhuma entrega é considerada concluída se houver erro de tipagem TypeScript, build ou lint em qualquer uma das aplicações.

---

## 3. Regras Arquiteturais e Convenções

- **Fluxo Unidirecional (`/backend/src`):** `routes` → `middlewares` → `controllers` → `services` → `repositories` → `MySQL`.
- **Agregação de Rotas:** Todo arquivo `*.routes.ts` deve ser registrado obrigatoriamente em `backend/src/routes/index.ts`.
- **Responsabilidades:** SQL e conversão `snake_case` → `camelCase` ficam exclusivamente em `repositories/`; Regras de Negócio (`RN01`–`RN10`) e transações (`beginTransaction`/`commit`/`rollback`) ficam exclusivamente em `services/`; `controllers/` apenas extrai `req` e retorna status HTTP.
- **Tipagem Estrita:** Uso de `any` é **proibido** no backend e no frontend.
- **Nomenclatura:** Banco em `snake_case` (tabelas no plural); TypeScript/JSON em `camelCase` e interfaces em `PascalCase`.
- **Design System e UI (`/frontend/src`):** Proibido usar cores hex hardcoded nos componentes; consumir apenas os tokens semânticos de `src/index.css` (incluindo `--color-primary: #cd84f1` com `--text-on-primary: #0F172A`). Proibido estilizar `<button>`, `<input>`, `<select>`, `<textarea>` ou `<table>` diretamente em `src/pages/` — compor exclusivamente a partir de `src/components/ui/` e `src/components/domain/`.

---

## 4. Progressive Disclosure (Leitura Sob Demanda)

Não carregue toda a documentação de uma vez. Leia apenas o arquivo pertinente antes de codificar:

| Tipo de Tarefa | Arquivo Obrigatório em `/docs` |
| :--- | :--- |
| Dúvidas de escopo, perfis ou regras (`RF`/`RNF`/`RN`) | `docs/requirements.md` |
| Queries SQL, migrations, índices ou seed | `docs/database.md` |
| Endpoints, middlewares, máquina de estados ou transações | `docs/architecture.md` |
| Tokens CSS, telas, componentes, estados de UX ou travas visuais | `docs/design.md` |

**Sincronização obrigatória:** Se uma tarefa alterar contratos de API ou criar/modificar componentes de UI, atualize `docs/architecture.md` e/ou `docs/design.md` no mesmo commit.

---

## 5. Limites de Autonomia

### Sempre faça
- Valide perfil (`ensureRole`) e isolamento de setor (`RN02`) no backend antes de qualquer leitura ou mutação de OP.
- Envolva operações multi-tabela em transações SQL explícitas (`RNF03`).
- Trate os estados `loading`, `error` (com retry) e `empty` em todas as telas e bloqueie duplo envio em mutações (`RNF06`).
- Rode os comandos de verificação da Seção 2 antes de finalizar.

### Pergunte antes
- Adicionar novas dependências externas no `package.json`.
- Alterar o schema DDL (`docs/database.md`), a máquina de estados ou flexibilizar qualquer `RN`.
- Criar novos componentes base fora do inventário definido em `docs/design.md`.

### Nunca faça
- Ler, expor ou commitar arquivos `.env`, chaves JWT ou senhas reais.
- Instalar ou sugerir ORMs.
- Usar `any` ou desabilitar regras do ESLint/TypeScript para mascarar erros.
- Permitir *hard delete* de OP fora do estado `PLANEJADA` (`RN09`), burlar a soma de fechamento da Qualidade (`RN07`), editar/apagar histórico ou ocorrências (`RN10`), ou liberar métricas/OPs de outros setores para `SUPERVISOR` (`RN02`).