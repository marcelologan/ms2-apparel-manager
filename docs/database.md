# Modelagem de Dados — MS² Apparel Manager

## 1. Convenções de Banco de Dados

- **SGBD:** MySQL 8+ com `ENGINE=InnoDB` e `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.
- **Nomenclatura:** Tabelas no plural e colunas em `snake_case`.
- **Chaves Primárias:** `INT UNSIGNED AUTO_INCREMENT`.
- **Valores Monetários:** Sempre `DECIMAL(12, 2)` (nunca `FLOAT` ou `DOUBLE`).
- **Datas e Timestamps:** Timestamps de auditoria armazenados em UTC (`TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`); prazos de entrega em `DATE`.
- **Acesso a Dados:** SQL explícito via `mysql2/promise` (proibido ORM). Conversão `snake_case` → `camelCase` realizada exclusivamente na camada `repositories/`.

---

## 2. Schema DDL Completo (MySQL 8+)

```sql
-- 1. Usuários internos e controle de acesso (RF01, RF02, RN01, RN10)
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'PCP', 'SUPERVISOR') NOT NULL,
  sector ENUM('CORTE', 'COSTURA', 'ACABAMENTO', 'QUALIDADE', 'EXPEDICAO') NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_email UNIQUE (email),
  INDEX idx_users_role_active (role, is_active),
  INDEX idx_users_sector (sector)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Referências / Modelos de Vestuário (RF03, RN04, RN11, RN12)
CREATE TABLE IF NOT EXISTS product_references (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(100) NOT NULL,
  cost_price DECIMAL(12, 2) NOT NULL,
  sale_price DECIMAL(12, 2) NOT NULL,
  technical_notes TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_product_references_code UNIQUE (code),
  CONSTRAINT fk_product_references_created_by
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT,
  INDEX idx_product_references_active_code (is_active, code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Ordens de Produção (RF04, RF05, RF07, RF08, RF10, RN03-RN09, RN11, RN12)
CREATE TABLE IF NOT EXISTS production_orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_code VARCHAR(30) NOT NULL,
  reference_id INT UNSIGNED NOT NULL,
  status ENUM(
    'PLANEJADA',
    'CORTE',
    'COSTURA',
    'ACABAMENTO',
    'QUALIDADE',
    'EXPEDICAO',
    'CANCELADA'
  ) NOT NULL DEFAULT 'PLANEJADA',
  due_date DATE NOT NULL,
  planned_total INT UNSIGNED NOT NULL,
  unit_cost DECIMAL(12, 2) NOT NULL,
  unit_sale_price DECIMAL(12, 2) NOT NULL,
  approved_qty INT UNSIGNED NULL,
  second_quality_qty INT UNSIGNED NULL,
  loss_qty INT UNSIGNED NULL,
  notes TEXT NULL,
  cancel_reason TEXT NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  CONSTRAINT uq_production_orders_code UNIQUE (order_code),
  CONSTRAINT fk_production_orders_reference
    FOREIGN KEY (reference_id) REFERENCES product_references (id) ON DELETE RESTRICT,
  CONSTRAINT fk_production_orders_created_by
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT,
  INDEX idx_po_status_due_date (status, due_date),
  INDEX idx_po_reference_status (reference_id, status),
  INDEX idx_po_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Grade da Ordem de Produção: Cor x Tamanho x Quantidade (RF04, RN03)
CREATE TABLE IF NOT EXISTS production_order_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  color VARCHAR(60) NOT NULL,
  size VARCHAR(20) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  CONSTRAINT uq_po_items_order_color_size UNIQUE (order_id, color, size),
  CONSTRAINT fk_po_items_order
    FOREIGN KEY (order_id) REFERENCES production_orders (id) ON DELETE CASCADE,
  INDEX idx_po_items_order_id (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Histórico Imutável de Transições de Etapa e Retrabalho (RF06, RF07, RN06, RN10)
CREATE TABLE IF NOT EXISTS production_order_stage_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  from_status ENUM(
    'PLANEJADA',
    'CORTE',
    'COSTURA',
    'ACABAMENTO',
    'QUALIDADE',
    'EXPEDICAO',
    'CANCELADA'
  ) NULL,
  to_status ENUM(
    'PLANEJADA',
    'CORTE',
    'COSTURA',
    'ACABAMENTO',
    'QUALIDADE',
    'EXPEDICAO',
    'CANCELADA'
  ) NOT NULL,
  is_rework BOOLEAN NOT NULL DEFAULT FALSE,
  reason TEXT NULL,
  changed_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_po_history_order
    FOREIGN KEY (order_id) REFERENCES production_orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_po_history_changed_by
    FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE RESTRICT,
  INDEX idx_po_history_order_created (order_id, created_at),
  INDEX idx_po_history_rework_status (is_rework, from_status, to_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Ocorrências Operacionais Imutáveis da OP (RF06, RF09, RN10)
CREATE TABLE IF NOT EXISTS production_order_notes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  stage_at_time ENUM(
    'PLANEJADA',
    'CORTE',
    'COSTURA',
    'ACABAMENTO',
    'QUALIDADE',
    'EXPEDICAO',
    'CANCELADA'
  ) NOT NULL,
  content TEXT NOT NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_po_notes_order
    FOREIGN KEY (order_id) REFERENCES production_orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_po_notes_created_by
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT,
  INDEX idx_po_notes_order_created (order_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 3. Regras de Integridade Referencial

| Relacionamento | Política | Justificativa de Negócio |
| :--- | :--- | :--- |
| `users` → `product_references`, `production_orders`, `production_order_stage_history`, `production_order_notes` | `ON DELETE RESTRICT` | **RN10:** Preserva a autoria histórica de cadastros, movimentações e ocorrências. Usuários devem ser apenas inativados (`is_active = FALSE`). |
| `product_references` → `production_orders` | `ON DELETE RESTRICT` | **RN04:** Impede exclusão física de modelos/referências que já possuem OPs vinculadas; deve-se usar inativação lógica (`is_active = FALSE`). |
| `production_orders` → `production_order_items`, `production_order_stage_history`, `production_order_notes` | `ON DELETE CASCADE` | **RN09:** Autorizado explicitamente **apenas** para viabilizar o *hard delete* de OPs em estado `PLANEJADA` (antes de entrar em produção), limpando sua grade e o evento inicial de criação. O backend bloqueia `DELETE` em qualquer outro estado com `409 Conflict`. |