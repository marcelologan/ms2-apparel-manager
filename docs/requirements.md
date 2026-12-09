# Especificação de Requisitos — SMS² Apparel Manager

## 1. Visão Geral e Fronteiras de Escopo

Sistema web monotenant para Planejamento e Controle da Produção (PCP) de confecções de vestuário, focado no cadastro de referências/modelos com grade de cores e tamanhos, emissão de Ordens de Produção (OP), rastreamento de etapas no chão de fábrica com trilha de auditoria imutável, controle de perdas no fechamento e indicadores operacionais segmentados por perfil e setor.

### O que ENTRA no MVP (v1.0)
- Autenticação JWT stateless e gestão de usuários internos com 3 perfis (`ADMIN`, `PCP`, `SUPERVISOR` vinculado a setor).
- Cadastro e gestão de **Modelos / Referências de Vestuário** (código SKU/referência, nome, coleção/categoria, descrição técnica resumida e status ativo/inativo).
- Emissão de **Ordens de Produção (OP)** vinculadas a uma referência, com **grade obrigatória de Cor × Tamanho × Quantidade Planejada** e prazo de entrega.
- Máquina de estados fixa de 6 etapas macro (`PLANEJADA` → `CORTE` → `COSTURA` → `ACABAMENTO` → `QUALIDADE` → `EXPEDICAO`) + estado terminal `CANCELADA`.
- Movimentação de OPs (avanço e retrocesso por retrabalho com justificativa obrigatória) e registro de ocorrências/observações imutáveis no histórico da OP.
- Fechamento quantitativo obrigatório na transição `QUALIDADE` → `EXPEDICAO` com apontamento de **1ª qualidade (aprovadas)**, **2ª qualidade** e **perda definitiva**.
- Exclusão física (*hard delete*) restrita a OPs em estado `PLANEJADA` e cancelamento lógico (*soft delete* via status `CANCELADA` com justificativa) para OPs já em produção.
- Visualização operacional em **Kanban por etapa** e **Tabela com filtros** (referência, status, prazo).
- **Dashboard segmentado por perfil/setor**: visão global da fábrica para `ADMIN` e `PCP`; visão restrita exclusivamente às métricas do próprio setor para `SUPERVISOR`.

### O que FICA FORA do MVP (Não implementar na v1.0)
- Arquitetura multi-tenant (SaaS para múltiplas empresas).
- Módulo financeiro (custos de produção, precificação, contas a pagar/receber, faturamento).
- Controle de estoque de matéria-prima (tecidos, aviamentos, rolos, consumo automático por ficha técnica ou cálculo de enfesto).
- Quebra parcial de lote (*split* de OP em sub-OPs de retrabalho).
- Subáreas ou roteiros operacionais dinâmicos dentro das etapas macro (ex.: overloque, galoneira, caseado).
- Perfis `OPERADOR` individual e portal externo para `FACCAO_EXTERNA`.
- Integrações externas (ERP, e-commerce, emissão fiscal, leitura de código de barras/QR Code).

---

## 2. Atores do Sistema

| Perfil (`role`) | Setor (`sector`) | Responsabilidades e Limites |
| :--- | :--- | :--- |
| **`ADMIN`** (Diretor) | `NULL` (Global) | Acesso irrestrito. Gerencia usuários (criar, editar, inativar), cadastra/inativa referências de vestuário, cria/edita/movimenta/exclui/cancela OPs e visualiza o Dashboard global da fábrica. |
| **`PCP`** (Gerente de Produção) | `NULL` (Global) | Opera o planejamento e controle diário. Cadastra/edita referências de vestuário, cria e gerencia OPs, acompanha e movimenta todas as etapas, pode excluir OPs em `PLANEJADA` ou cancelar OPs em produção, e visualiza o Dashboard global da fábrica. Não gerencia usuários. |
| **`SUPERVISOR`** (Líder de Setor) | Obrigatório (`CORTE`, `COSTURA`, `ACABAMENTO`, `QUALIDADE` ou `EXPEDICAO`) | Atua exclusivamente no setor ao qual está vinculado. Visualiza e movimenta apenas OPs em sua etapa atual (avançar para a próxima etapa ou retroceder para etapa anterior com justificativa), registra observações operacionais e visualiza no Dashboard **apenas** as métricas do próprio setor. Não cria, exclui ou cancela OPs nem gerencia referências ou usuários. |

---

## 3. Requisitos Funcionais (RF)

- **RF01 — Autenticação:** O sistema deve permitir login com e-mail e senha, retornando token JWT para sessões autenticadas e bloqueando usuários inativos.
- **RF02 — Gestão de Usuários (`ADMIN`):** O `ADMIN` deve poder listar, cadastrar, editar perfil/setor e inativar/reativar usuários do sistema.
- **RF03 — Cadastro de Referências/Modelos (`ADMIN`, `PCP`):** Permitir cadastrar, listar, editar e inativar modelos de vestuário (código único da referência, nome, categoria/coleção, preço de custo `costPrice`, preço de venda `salePrice` e observações técnicas).
- **RF04 — Emissão de Ordem de Produção com Grade (`ADMIN`, `PCP`):** Permitir criar uma OP vinculada a uma referência ativa, informando prazo de entrega (`dueDate`), observações iniciais e os itens da **grade (`cor`, `tamanho`, `quantidade_planejada`)**, calculando automaticamente o total planejado da OP.
- **RF05 — Listagem e Filtros de OPs (`ADMIN`, `PCP`, `SUPERVISOR`):** Exibir OPs em visão **Tabela** (com filtros por código/referência, status e atraso) e visão **Kanban** por etapa, respeitando o isolamento de escopo do perfil autenticado.
- **RF06 — Detalhamento e Timeline da OP (`ADMIN`, `PCP`, `SUPERVISOR`):** Permitir abrir os detalhes de uma OP exibindo sua grade completa (`cor × tamanho`), resumo quantitativo (planejado vs. fechamento, quando aplicável), histórico cronológico de transições de etapa, ocorrências registradas e, **exclusivamente para `ADMIN`**, o resumo financeiro da OP (custo, receita estimada, lucro e desperdício).
- **RF07 — Movimentação de Etapa e Retrabalho (`ADMIN`, `PCP`, `SUPERVISOR`):** Permitir avançar a OP para a etapa seguinte ou retroceder para uma etapa anterior (retrabalho) mediante justificativa obrigatória.
- **RF08 — Fechamento Quantitativo na Qualidade (`ADMIN`, `PCP`, `SUPERVISOR` de `QUALIDADE`):** Ao transitar uma OP de `QUALIDADE` para `EXPEDICAO`, exigir o preenchimento das quantidades de **1ª qualidade (aprovadas)**, **2ª qualidade** e **perda definitiva**.
- **RF09 — Registro de Ocorrências Operacionais (`ADMIN`, `PCP`, `SUPERVISOR`):** Permitir registrar notas/observações operacionais vinculadas à OP (ex.: falta de aviamento, defeito de tecido, ajuste de costura).
- **RF10 — Exclusão e Cancelamento de OP (`ADMIN`, `PCP`):** Permitir exclusão física (*hard delete*) de OPs ainda em `PLANEJADA` e cancelamento lógico (`CANCELADA` com motivo obrigatório) de OPs que já entraram em produção.
- **RF11 — Dashboard Operacional e Financeiro Segmentado (`ADMIN`, `PCP`, `SUPERVISOR`):** Exibir indicadores conforme o perfil:
  - **`ADMIN`:** todos os indicadores operacionais globais (OPs ativas, atrasadas, distribuição por etapa, taxas de 1ª/2ª qualidade/perda e retrabalhos) **mais** os indicadores financeiros consolidados (custo total de produção, receita estimada, lucro estimado, margem `%`, desperdício em `R$` e `%`).
  - **`PCP`:** apenas os indicadores operacionais globais da fábrica (sem indicadores financeiros).
  - **`SUPERVISOR`:** apenas OPs atualmente na fila do seu setor, peças em andamento no seu setor, OPs atrasadas no seu setor e retrabalhos envolvendo o seu setor (sem indicadores financeiros).
---

## 4. Requisitos Não Funcionais (RNF)

- **RNF01 — Stack Tecnológica:** Monorepo com backend em Node.js, Express, TypeScript (tipagem estrita, proibido `any`) e `mysql2/promise` com SQL explícito (proibido ORM); banco relacional MySQL 8+; frontend SPA em React, Vite, TypeScript e Tailwind CSS.
- **RNF02 — Segurança e Autorização:** Senhas armazenadas com hash `bcrypt`; autenticação JWT stateless (`Bearer Token` contendo `{ id, role, sector }`); validação de perfil (`ensureRole`) e de escopo de setor aplicada obrigatoriamente no backend (nunca confiar apenas em travas de UI).
- **RNF03 — Atomicidade Transacional:** Operações que gravam em múltiplas tabelas (criação de OP + grade + histórico inicial; transição de etapa + atualização de fechamento + log de histórico; cancelamento + log) devem executar dentro de transações SQL explícitas (`beginTransaction` / `commit` / `rollback`).
- **RNF04 — Rastreabilidade e Integridade Temporal:** Todos os registros devem armazenar timestamps em UTC (`TIMESTAMP`). O banco deve operar com `ENGINE=InnoDB` e `utf8mb4`.
- **RNF05 — Observabilidade e Bootstrap:** O backend deve expor `GET /api/health` validando conectividade ativa com o MySQL e fornecer comando `npm run seed` idempotente para criação inicial do schema e do usuário `ADMIN` padrão.
- **RNF06 — Usabilidade e Resiliência de Interface:** Interface em Dark Mode seguindo o Design System padronizado, com tratamento obrigatório de estados `loading`, `error` (com retry) e `empty` (Zero Tela Branca), bloqueio de duplo envio em mutações e feedback via `Toast`.

---

## 5. Regras de Negócio (RN)

- **RN01 — Vínculo Obrigatório de Setor (`RF02`, `ADMIN`):** Usuários com perfil `SUPERVISOR` devem possuir obrigatoriamente um `sector` válido (`CORTE`, `COSTURA`, `ACABAMENTO`, `QUALIDADE` ou `EXPEDICAO`). Usuários `ADMIN` e `PCP` devem possuir `sector = NULL`.
- **RN02 — Isolamento Operacional e de Métricas do Supervisor (`RF05`, `RF06`, `RF07`, `RF11`, `SUPERVISOR`):** Um `SUPERVISOR` só pode visualizar no Dashboard métricas referentes ao seu próprio setor e só pode movimentar (avançar ou retroceder) OPs cujo `status` atual seja exatamente igual ao seu `sector`. Tentativas de movimentar OPs de outros setores ou acessar métricas globais devem retornar `403 Forbidden`.
- **RN03 — Unicidade e Obrigatoriedade da Grade (`RF04`, `ADMIN`, `PCP`):** Toda OP deve conter ao menos 1 item de grade com `quantity > 0`. Dentro de uma mesma OP, a combinação `(color, size)` deve ser única (sem duplicidade de cor e tamanho). O `planned_total` da OP é sempre a soma exata das quantidades da sua grade.
- **RN04 — Referência Ativa na Emissão (`RF03`, `RF04`, `ADMIN`, `PCP`):** Não é permitido criar uma nova OP para uma referência/modelo inativo (`is_active = FALSE`). Referências que já possuam OPs vinculadas não podem sofrer exclusão física, apenas inativação lógica.
- **RN05 — Máquina de Estados Fixa da OP (`RF07`, `ADMIN`, `PCP`, `SUPERVISOR`):** A ordem linear de etapas é fixa: `PLANEJADA` → `CORTE` → `COSTURA` → `ACABAMENTO` → `QUALIDADE` → `EXPEDICAO`.
  - O avanço normal ocorre sempre para a etapa imediatamente seguinte (não é permitido pular etapas).
  - Apenas `ADMIN` e `PCP` podem liberar uma OP de `PLANEJADA` para `CORTE`.
- **RN06 — Regra de Retrocesso / Retrabalho (`RF07`, `ADMIN`, `PCP`, `SUPERVISOR`):** Uma OP em `COSTURA`, `ACABAMENTO` ou `QUALIDADE` pode retroceder para qualquer etapa produtiva anterior (`CORTE`, `COSTURA` ou `ACABAMENTO`), desde que seja informada uma **justificativa obrigatória** (mínimo de 10 caracteres). Não é permitido retroceder para `PLANEJADA`.
- **RN07 — Fechamento Quantitativo Obrigatório (`RF08`, `ADMIN`, `PCP`, `SUPERVISOR` de `QUALIDADE`):** A transição `QUALIDADE` → `EXPEDICAO` exige os campos inteiros não negativos `approved_qty` (1ª qualidade), `second_quality_qty` (2ª qualidade) e `loss_qty` (perda definitiva), com validação obrigatória no backend:
  $$\text{approved\_qty} + \text{second\_quality\_qty} + \text{loss\_qty} = \text{planned\_total}$$
  Qualquer divergência deve retornar `400 Bad Request`.
- **RN08 — Bloqueio Pós-Encerramento (`RF07`, `RF09`, `RF10`):** OPs nos estados terminais `EXPEDICAO` ou `CANCELADA` são imutáveis quanto ao fluxo: não podem ser editadas, movimentadas, reabertas ou excluídas (`409 Conflict`).
- **RN09 — Política de Exclusão e Cancelamento (`RF10`, `ADMIN`, `PCP`):**
  - Exclusão física (*hard delete*) é permitida **exclusivamente** para OPs em estado `PLANEJADA` e apenas por `ADMIN` ou `PCP`.
  - Para OPs em qualquer etapa produtiva (`CORTE`, `COSTURA`, `ACABAMENTO`, `QUALIDADE`), o *hard delete* é proibido (`409 Conflict`); apenas `ADMIN` ou `PCP` podem realizar o cancelamento lógico (transição para `CANCELADA`), mediante **motivo obrigatório** (mínimo de 10 caracteres).
- **RN10 — Imutabilidade de Auditoria e Preservação de Autoria (`RF02`, `RF06`, `RF07`, `RF09`):** Registros de histórico de transições de etapa e ocorrências operacionais são **estritamente imutáveis** (não possuem rotas de edição ou exclusão). Usuários com histórico no sistema não podem sofrer exclusão física, apenas inativação lógica (`is_active = FALSE`).
- **RN11 — Snapshot Financeiro na Emissão da OP (`RF04`, `ADMIN`, `PCP`):** No momento da criação da OP (`POST /api/orders`), o sistema deve copiar os valores vigentes de `cost_price` e `sale_price` da referência para `unit_cost` e `unit_sale_price` na tabela `production_orders` (`DECIMAL(12, 2)`). Reajustes futuros na referência não podem alterar retroativamente o histórico financeiro de OPs já emitidas.
- **RN12 — Cálculo e Segregação Financeira por Perfil (`RF03`, `RF06`, `RF11`):**
  - **Fórmulas (sempre em `DECIMAL(12, 2)`):**
    - Custo Total da OP = `planned_total × unit_cost`
    - Desperdício Financeiro (Perda) = `loss_qty × unit_cost` (e `% de desperdício = loss_qty / planned_total`)
    - Receita Estimada (1ª Qualidade) = `approved_qty × unit_sale_price`
    - Lucro Estimado da OP = `Receita Estimada - Custo Total da OP` (e margem `%`)
  - **Segregação RBAC (Backend + Frontend):**
    - `ADMIN`: acessa todos os dados e indicadores financeiros.
    - `PCP`: visualiza e edita `costPrice` e `salePrice` no cadastro de referências (`RF03`), mas **não recebe** o resumo financeiro na OP (`GET /api/orders/:id`) nem indicadores financeiros no Dashboard (`GET /api/dashboard/metrics`).
    - `SUPERVISOR`: **nunca recebe** campos financeiros em nenhum endpoint (Referências, OPs ou Dashboard).