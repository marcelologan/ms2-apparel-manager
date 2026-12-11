import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  DataTableColumn,
  Input,
  Modal,
  Select,
  SelectOption,
  Textarea,
} from '../components/ui';
import { useAuth } from '../contexts/auth-context';
import { useToast } from '../contexts/toast-context';
import { ApiError } from '../services/api';
import { referenceService } from '../services/reference.service';
import { ProductReference } from '../types/reference';

type StatusFilter = 'all' | 'active' | 'inactive';

interface ReferenceFormState {
  code: string;
  name: string;
  category: string;
  costPrice: string;
  salePrice: string;
  technicalNotes: string;
}

interface ReferenceFormErrors {
  code?: string;
  name?: string;
  category?: string;
  costPrice?: string;
  salePrice?: string;
  technicalNotes?: string;
}

const MAX_DECIMAL_12_2 = 9999999999.99;

const STATUS_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'Todos os status' },
  { value: 'active', label: 'Apenas ativas' },
  { value: 'inactive', label: 'Apenas inativas' },
];

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

function formatCurrencyDisplay(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return CURRENCY_FORMATTER.format(value);
}

function formatCurrencyInput(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function parseCurrencyInput(raw: string): number | null {
  const stripped = raw.replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!stripped) {
    return null;
  }

  const normalized = stripped.includes(',')
    ? stripped.replace(/\./g, '').replace(',', '.')
    : stripped;

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_DECIMAL_12_2) {
    return null;
  }

  return Number(parsed.toFixed(2));
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
  }).format(date);
}

function getInitialFormState(
  editingReference: ProductReference | null,
): ReferenceFormState {
  if (editingReference) {
    return {
      code: editingReference.code,
      name: editingReference.name,
      category: editingReference.category,
      costPrice:
        editingReference.costPrice !== undefined
          ? formatCurrencyInput(editingReference.costPrice)
          : '',
      salePrice:
        editingReference.salePrice !== undefined
          ? formatCurrencyInput(editingReference.salePrice)
          : '',
      technicalNotes: editingReference.technicalNotes ?? '',
    };
  }

  return {
    code: '',
    name: '',
    category: '',
    costPrice: '',
    salePrice: '',
    technicalNotes: '',
  };
}

export function ReferencesPage() {
  const { token, user: currentUser, logout } = useAuth();
  const { showToast } = useToast();

  const [references, setReferences] = useState<ProductReference[]>([]);
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingReference, setEditingReference] =
    useState<ProductReference | null>(null);
  const [formState, setFormState] = useState<ReferenceFormState>(() =>
    getInitialFormState(null),
  );
  const [formErrors, setFormErrors] = useState<ReferenceFormErrors>({});
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [togglingReferenceId, setTogglingReferenceId] = useState<number | null>(
    null,
  );

  const canViewFinancialFields =
    currentUser?.role === 'ADMIN' || currentUser?.role === 'PCP';

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  const handleApiFailure = useCallback(
    (error: unknown, fallbackMessage: string): string => {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          showToast({
            type: 'error',
            title: 'Sessão expirada',
            message: 'Faça login novamente para continuar.',
          });
          logout();
        }
        return error.message;
      }

      return fallbackMessage;
    },
    [logout, showToast],
  );

  const loadReferences = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) {
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const isActive =
          statusFilter === 'all' ? undefined : statusFilter === 'active';

        const list = await referenceService.list(
          token,
          {
            search: debouncedSearch || undefined,
            isActive,
          },
          signal,
        );
        setReferences(list);
      } catch (error: unknown) {
        if (signal?.aborted) {
          return;
        }
        const message = handleApiFailure(
          error,
          'Não foi possível carregar o catálogo de referências.',
        );
        setErrorMessage(message);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [token, debouncedSearch, statusFilter, handleApiFailure],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadReferences(controller.signal);

    return () => {
      controller.abort();
    };
  }, [loadReferences]);

  const openCreateModal = () => {
    setEditingReference(null);
    setFormState(getInitialFormState(null));
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (target: ProductReference) => {
    setEditingReference(target);
    setFormState(getInitialFormState(target));
    setFormErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) {
      return;
    }
    setIsModalOpen(false);
    setEditingReference(null);
    setFormErrors({});
  };

  const handlePriceBlur = (field: 'costPrice' | 'salePrice') => {
    const parsed = parseCurrencyInput(formState[field]);
    if (parsed !== null) {
      setFormState((prev) => ({
        ...prev,
        [field]: formatCurrencyInput(parsed),
      }));
    }
  };

  const validateForm = (): {
    isValid: boolean;
    costPrice: number | null;
    salePrice: number | null;
  } => {
    const errors: ReferenceFormErrors = {};
    const trimmedCode = formState.code.trim().toUpperCase();
    const trimmedName = formState.name.trim();
    const trimmedCategory = formState.category.trim();
    const trimmedNotes = formState.technicalNotes.trim();
    const parsedCostPrice = parseCurrencyInput(formState.costPrice);
    const parsedSalePrice = parseCurrencyInput(formState.salePrice);

    if (trimmedCode.length < 2 || trimmedCode.length > 50) {
      errors.code = 'Código deve ter entre 2 e 50 caracteres.';
    }

    if (trimmedName.length < 2 || trimmedName.length > 150) {
      errors.name = 'Nome do modelo deve ter entre 2 e 150 caracteres.';
    }

    if (trimmedCategory.length < 2 || trimmedCategory.length > 100) {
      errors.category = 'Categoria deve ter entre 2 e 100 caracteres.';
    }

    if (parsedCostPrice === null) {
      errors.costPrice =
        'Informe um preço de custo válido maior que zero (até 2 decimais).';
    }

    if (parsedSalePrice === null) {
      errors.salePrice =
        'Informe um preço de venda válido maior que zero (até 2 decimais).';
    }

    if (trimmedNotes.length > 5000) {
      errors.technicalNotes =
        'Observações técnicas devem ter no máximo 5000 caracteres.';
    }

    setFormErrors(errors);

    return {
      isValid: Object.keys(errors).length === 0,
      costPrice: parsedCostPrice,
      salePrice: parsedSalePrice,
    };
  };

  const handleSubmitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || isSaving) {
      return;
    }

    const { isValid, costPrice, salePrice } = validateForm();
    if (!isValid || costPrice === null || salePrice === null) {
      return;
    }

    setIsSaving(true);
    const normalizedCode = formState.code.trim().toUpperCase();
    const normalizedName = formState.name.trim();
    const normalizedCategory = formState.category.trim();
    const trimmedNotes = formState.technicalNotes.trim();
    const normalizedNotes = trimmedNotes ? trimmedNotes : null;

    try {
      if (editingReference) {
        await referenceService.update(token, editingReference.id, {
          code: normalizedCode,
          name: normalizedName,
          category: normalizedCategory,
          costPrice,
          salePrice,
          technicalNotes: normalizedNotes,
        });
        showToast({
          type: 'success',
          message: 'Referência atualizada com sucesso.',
        });
      } else {
        await referenceService.create(token, {
          code: normalizedCode,
          name: normalizedName,
          category: normalizedCategory,
          costPrice,
          salePrice,
          technicalNotes: normalizedNotes,
        });
        showToast({
          type: 'success',
          message: 'Referência cadastrada com sucesso.',
        });
      }

      setIsModalOpen(false);
      setEditingReference(null);
      await loadReferences();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível salvar os dados da referência.',
      );

      if (
        error instanceof ApiError &&
        error.status === 409 &&
        error.code === 'REFERENCE_CODE_ALREADY_EXISTS'
      ) {
        setFormErrors((prev) => ({
          ...prev,
          code: error.message,
        }));
      }

      showToast({
        type: 'error',
        title: 'Erro ao salvar referência',
        message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (target: ProductReference) => {
    if (!token || togglingReferenceId !== null) {
      return;
    }

    setTogglingReferenceId(target.id);
    const nextIsActive = !target.isActive;

    try {
      await referenceService.update(token, target.id, {
        isActive: nextIsActive,
      });
      showToast({
        type: 'success',
        message: nextIsActive
          ? `Referência ${target.code} reativada.`
          : `Referência ${target.code} inativada.`,
      });
      await loadReferences();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível alterar o status da referência.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao atualizar status',
        message,
      });
    } finally {
      setTogglingReferenceId(null);
    }
  };

  const columns: readonly DataTableColumn<ProductReference>[] = [
    {
      key: 'code',
      header: 'Código',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-brand">
          {row.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Modelo',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-ink-primary">{row.name}</p>
          {row.technicalNotes && (
            <p className="max-w-xs truncate text-xs text-ink-secondary">
              {row.technicalNotes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Categoria',
      render: (row) => (
        <Badge variant="neutral">{row.category}</Badge>
      ),
    },
    ...(canViewFinancialFields
      ? ([
          {
            key: 'costPrice',
            header: 'Preço de Custo',
            align: 'right',
            render: (row) => (
              <span className="font-mono text-xs tabular-nums text-ink-primary">
                {formatCurrencyDisplay(row.costPrice)}
              </span>
            ),
          },
          {
            key: 'salePrice',
            header: 'Preço de Venda',
            align: 'right',
            render: (row) => (
              <span className="font-mono text-xs font-medium tabular-nums text-brand-accent">
                {formatCurrencyDisplay(row.salePrice)}
              </span>
            ),
          },
        ] satisfies readonly DataTableColumn<ProductReference>[])
      : []),
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.isActive ? (
          <Badge variant="success">Ativa</Badge>
        ) : (
          <Badge variant="danger">Inativa</Badge>
        ),
    },
    {
      key: 'createdAt',
      header: 'Cadastro',
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">
          {formatDate(row.createdAt)}
        </span>
      ),
    },
  ];

  const hasActiveFilters =
    Boolean(debouncedSearch) || statusFilter !== 'all';

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
            Referências / Modelos
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Catálogo de modelos de vestuário, custos de produção e controle de
            disponibilidade (RF03 / RN04).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Input
              aria-label="Buscar referências por código, nome ou categoria"
              placeholder="Buscar código, modelo ou categoria..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pl-9"
            />
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
              aria-hidden="true"
            />
          </div>

          <div className="w-44">
            <Select
              aria-label="Filtrar referências por status"
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
            />
          </div>

          <Button
            variant="primary"
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Nova Referência
          </Button>
        </div>
      </div>

      <DataTable<ProductReference>
        columns={columns}
        data={references}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        error={errorMessage}
        onRetry={() => {
          void loadReferences();
        }}
        emptyTitle="Nenhuma referência encontrada"
        emptyDescription={
          hasActiveFilters
            ? 'Nenhuma referência corresponde aos filtros informados.'
            : 'Cadastre a primeira referência de vestuário para emitir Ordens de Produção.'
        }
        emptyAction={
          hasActiveFilters ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchInput('');
                setDebouncedSearch('');
                setStatusFilter('all');
              }}
            >
              Limpar filtros
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={openCreateModal}>
              Cadastrar primeira referência
            </Button>
          )
        }
        actions={(row) => {
          const isToggling = togglingReferenceId === row.id;

          return (
            <div className="inline-flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openEditModal(row)}
                disabled={togglingReferenceId !== null}
                leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Editar
              </Button>

              <Button
                variant={row.isActive ? 'danger' : 'secondary'}
                size="sm"
                isLoading={isToggling}
                disabled={togglingReferenceId !== null && !isToggling}
                onClick={() => {
                  void handleToggleActive(row);
                }}
                leftIcon={
                  row.isActive ? (
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ArchiveRestore
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  )
                }
              >
                {row.isActive ? 'Inativar' : 'Reativar'}
              </Button>
            </div>
          );
        }}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingReference ? 'Editar Referência' : 'Nova Referência'}
        description={
          editingReference
            ? 'Atualize os dados técnicos, custos ou precificação do modelo.'
            : 'Cadastre um novo modelo de vestuário no catálogo.'
        }
        size="lg"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeModal}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="reference-form"
              variant="primary"
              isLoading={isSaving}
            >
              {editingReference ? 'Salvar alterações' : 'Criar referência'}
            </Button>
          </>
        }
      >
        <form
          id="reference-form"
          onSubmit={handleSubmitForm}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Código / SKU"
              placeholder="Ex.: REF-2026-001"
              mono
              value={formState.code}
              onChange={(event) => {
                const value = event.target.value.toUpperCase();
                setFormState((prev) => ({ ...prev, code: value }));
                setFormErrors((prev) => ({ ...prev, code: undefined }));
              }}
              error={formErrors.code}
              disabled={isSaving}
              required
            />

            <Input
              label="Categoria / Coleção"
              placeholder="Ex.: Camisetas / Verão 2026"
              value={formState.category}
              onChange={(event) => {
                setFormState((prev) => ({
                  ...prev,
                  category: event.target.value,
                }));
                setFormErrors((prev) => ({ ...prev, category: undefined }));
              }}
              error={formErrors.category}
              disabled={isSaving}
              required
            />
          </div>

          <Input
            label="Nome do modelo"
            placeholder="Ex.: Camiseta Básica Gola Careca Algodão"
            value={formState.name}
            onChange={(event) => {
              setFormState((prev) => ({ ...prev, name: event.target.value }));
              setFormErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={formErrors.name}
            disabled={isSaving}
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Preço de custo (R$)"
              placeholder="0,00"
              inputMode="decimal"
              mono
              value={formState.costPrice}
              onChange={(event) => {
                setFormState((prev) => ({
                  ...prev,
                  costPrice: event.target.value,
                }));
                setFormErrors((prev) => ({ ...prev, costPrice: undefined }));
              }}
              onBlur={() => handlePriceBlur('costPrice')}
              error={formErrors.costPrice}
              helperText="Valor unitário de produção em reais."
              disabled={isSaving}
              required
            />

            <Input
              label="Preço de venda (R$)"
              placeholder="0,00"
              inputMode="decimal"
              mono
              value={formState.salePrice}
              onChange={(event) => {
                setFormState((prev) => ({
                  ...prev,
                  salePrice: event.target.value,
                }));
                setFormErrors((prev) => ({ ...prev, salePrice: undefined }));
              }}
              onBlur={() => handlePriceBlur('salePrice')}
              error={formErrors.salePrice}
              helperText="Valor unitário estimado de venda em reais."
              disabled={isSaving}
              required
            />
          </div>

          <Textarea
            label="Observações técnicas"
            placeholder="Especificações de tecido, gramatura, aviamentos ou acabamento..."
            rows={4}
            value={formState.technicalNotes}
            onChange={(event) => {
              setFormState((prev) => ({
                ...prev,
                technicalNotes: event.target.value,
              }));
              setFormErrors((prev) => ({
                ...prev,
                technicalNotes: undefined,
              }));
            }}
            error={formErrors.technicalNotes}
            disabled={isSaving}
          />
        </form>
      </Modal>
    </div>
  );
}
