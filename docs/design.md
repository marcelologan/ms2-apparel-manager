# Design System e Padrões de Frontend — MS² Apparel Manager

## 1. Tokens Visuais (`frontend/src/index.css`)

É estritamente proibido utilizar cores hexadecimais hardcoded nos componentes React. Toda estilização deve consumir as variáveis CSS semânticas abaixo:

```css
:root {
  /* Superfícies Dark Mode */
  --bg-app: #0F172A;
  --bg-surface: #12141c;
  --bg-elevated: #1e2233;
  --border-subtle: #2d3348;

  /* Identidade Primária (Variação Vestuário/PCP) */
  --color-primary: #cd84f1;
  --color-primary-hover: #be6ce8;
  --text-on-primary: #0F172A; /* Contraste WCAG AAA sobre #cd84f1 */
  --color-secondary: #7e22ce;
  --color-accent: #18dcff;

  /* Tipografia */
  --text-primary: #F8FAFC;
  --text-secondary: #94A3B8;

  /* Semântica Operacional */
  --color-success: #10B981;
  --color-warning: #F59E0B;
  --color-danger: #EF4444;
}
```

### Mapeamento Semântico de Etapas (`Badge`)
- `PLANEJADA`: `--text-secondary` (neutro)
- `CORTE`, `COSTURA`, `ACABAMENTO`: `--color-primary` (`#cd84f1`)
- `QUALIDADE`: `--color-warning` (`#F59E0B`)
- `EXPEDICAO`: `--color-success` (`#10B981`)
- `CANCELADA`: `--color-danger` (`#EF4444`)

---

## 2. Tipografia, Layout e Guarda de Rotas

### Tipografia
- **Interface (`font-sans`):** `Inter` para menus, títulos, formulários e textos corridos.
- **Dados Técnicos (`font-mono`):** `JetBrains Mono` obrigatória para códigos de OP (`OP-2026-001`), códigos de referência/SKU, quantidades da grade (`cor × tamanho`), valores monetários (`R$`), percentuais de lucro/desperdício, datas de entrega e métricas do Dashboard.
### Layout (`AppShell`)
- **Sidebar fixa à esquerda (`240px`)** em desktop, colapsável via drawer em mobile (`< 768px`).
- **Header compacto** exibindo nome do usuário, badge de perfil (`ADMIN`, `PCP` ou `SUPERVISOR — <SETOR>`) e botão de logout.
- **Navegação condicional por perfil:**
  - `ADMIN`: Dashboard, Kanban, Ordens de Produção (Tabela), Referências, Usuários.
  - `PCP`: Dashboard, Kanban, Ordens de Produção (Tabela), Referências.
  - `SUPERVISOR`: Dashboard (do setor), Kanban (do setor), Ordens de Produção (do setor).

### Guarda de Rotas
- **`ProtectedRoute`:** Redireciona para `/login` se não houver token JWT válido no contexto de autenticação.
- **`RoleRoute`:** Recebe `allowedRoles: UserRole[]`. Bloqueia acesso direto via URL a rotas não autorizadas (ex.: `PCP` ou `SUPERVISOR` tentando acessar `/users`), redirecionando para `/dashboard` com `Toast` informativo.

---

## 3. Inventário Fechado de Componentes (`src/components/ui/`)

É proibido estilizar `<button>`, `<input>`, `<select>`, `<textarea>` ou `<table>` diretamente em `src/pages/`. Toda página deve compor exclusivamente a partir deste inventário:

### Componentes Base
- **`Button`:** Variantes `primary` (`--color-primary` com texto `--text-on-primary`), `secondary`, `danger` e `ghost`; prop obrigatória `isLoading?: boolean` que desabilita cliques e exibe spinner.
- **`Input` / `Textarea` / `Select`:** Com label, mensagem de erro inline e foco em `--color-primary`.
- **`Badge`:** Etiquetas semânticas para status da OP, perfis, setores e alertas de atraso.
- **`Modal`:** Diálogos de confirmação e formulários focados (criação de usuário, referência, justificativa de retrabalho/cancelamento, fechamento quantitativo na Qualidade).
- **`Drawer`:** Painel lateral deslizante com backdrop translúcido para visualização completa da OP (grade + timeline + ocorrências) sem perder o contexto do Kanban ou da Tabela.
- **`DataTable<T>`:** Tabela tipada genérica com suporte nativo a estados `loading`, `empty`, ações por linha e `onRowClick` opcional.
- **`Toast`:** Notificações temporárias (`success`, `error`, `warning`) no canto superior direito.

### Componentes de Domínio (`src/components/domain/`)
- **`StageBadge`:** Encapsula `Badge` com as cores fixas das 7 etapas da OP.
- **`GradeMatrixInput`:** Editor dinâmico de linhas `Cor × Tamanho × Quantidade` para emissão de OP, com validação visual de duplicidade `(cor, tamanho)` e soma automática do `plannedTotal` em `JetBrains Mono`.
- **`OrderKanbanBoard`:** Colunas fixas por etapa com cards exibindo `orderCode`, referência, `plannedTotal`, `dueDate` (com destaque `--color-danger` se atrasada) e ações rápidas de transição.
- **`OrderTimeline`:** Linha do tempo cronológica unificando transições de etapa (destacando retrabalhos em `--color-warning`) e ocorrências operacionais imutáveis.
- **`OrderDetailDrawer`:** Painel lateral de detalhes da OP integrando `Drawer`, grade completa, `OrderTimeline`, formulário de nova ocorrência (`RF09`), resumo financeiro exclusivo para `ADMIN` (`RN12`) e ações de exclusão/cancelamento (`RN08`, `RN09`).

---

## 4. Regras de UX e Estados Obrigatórios (`RNF06`)

1. **Zero Tela Branca:** Toda página e `Drawer` com busca assíncrona deve tratar explicitamente os estados `loading` (skeleton/spinner), `error` (mensagem clara + botão **Tentar novamente**) e `empty` (estado vazio orientativo).
2. **Bloqueio de Duplo Envio:** Todo botão de mutação (`POST`, `PATCH`, `DELETE`) deve ativar `isLoading` durante a requisição e exibir feedback via `Toast` ao concluir ou falhar.
3. **Travas Visuais de Negócio (espelhando o Backend):**
   - **`RN01` (Formulário de Usuário):** Exibir e exigir o campo `Setor` apenas quando o perfil selecionado for `SUPERVISOR`; ocultar/limpar para `ADMIN` e `PCP`.
   - **`RN02` (Escopo do Supervisor):** No Dashboard e no Kanban do `SUPERVISOR`, exibir apenas os dados/coluna do seu setor; ocultar botões de criação, exclusão e cancelamento de OP.
   - **`RN03` / `RN04` (Emissão de OP):** Listar apenas referências ativas no `Select`; desabilitar envio se a grade estiver vazia, tiver quantidade `<= 0` ou par `(cor, tamanho)` duplicado.
   - **`RN05` / `RN06` (Movimentação e Retrabalho):** Ocultar botão de liberar `PLANEJADA → CORTE` para `SUPERVISOR`. Ao clicar em **Retroceder (Retrabalho)**, abrir `Modal` exigindo etapa de destino anterior válida e justificativa com mínimo de 10 caracteres.
   - **`RN07` (Fechamento na Qualidade):** Ao avançar `QUALIDADE → EXPEDICAO`, abrir `Modal` com os campos `1ª Qualidade`, `2ª Qualidade` e `Perda`, exibindo contador em tempo real (`Soma atual / Planejado`) e bloqueando o envio enquanto a soma não for exatamente igual ao `plannedTotal`.
   - **`RN08` (Estados Terminais):** Em OPs `EXPEDICAO` ou `CANCELADA`, ocultar todos os botões de movimentação, cancelamento, exclusão e adição de ocorrências.
   - **`RN09` (Exclusão vs. Cancelamento):** Exibir botão **Excluir OP** (*hard delete*) apenas quando `status === 'PLANEJADA'` (`ADMIN`/`PCP`). Em etapas produtivas (`CORTE` a `QUALIDADE`), exibir apenas **Cancelar OP** (abrindo `Modal` com motivo obrigatório ≥ 10 caracteres).
   - **`RN12` (Segregação Financeira na UI):** Exibir campos `Preço de Custo` e `Preço de Venda` na tela de Referências apenas para `ADMIN` e `PCP`. Renderizar o bloco de **Resumo Financeiro** no `OrderDetailDrawer` e a seção de **Indicadores Financeiros** no `DashboardPage` **exclusivamente** para `ADMIN` (ocultando completamente para `PCP` e `SUPERVISOR`).