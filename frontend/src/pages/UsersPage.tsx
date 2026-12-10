import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  DataTableColumn,
  Input,
  Modal,
  Select,
  SelectOption,
} from '../components/ui';
import { useAuth } from '../contexts/auth-context';
import { useToast } from '../contexts/toast-context';
import { ApiError } from '../services/api';
import { userService } from '../services/user.service';
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  SECTORS,
  SECTOR_LABELS,
  Sector,
  USER_ROLES,
  User,
  UserRole,
} from '../types/user';

type StatusFilter = 'all' | 'active' | 'inactive';

interface UserFormState {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  sector: Sector | '';
}

interface UserFormErrors {
  name?: string;
  email?: string;
  password?: string;
  sector?: string;
}

const STATUS_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'Todos os status' },
  { value: 'active', label: 'Apenas ativos' },
  { value: 'inactive', label: 'Apenas inativos' },
];

const ROLE_OPTIONS: readonly SelectOption[] = USER_ROLES.map((role) => ({
  value: role,
  label: ROLE_DESCRIPTIONS[role],
}));

const SECTOR_OPTIONS: readonly SelectOption[] = SECTORS.map((sector) => ({
  value: sector,
  label: SECTOR_LABELS[sector],
}));

function getInitialFormState(editingUser: User | null): UserFormState {
  if (editingUser) {
    return {
      name: editingUser.name,
      email: editingUser.email,
      password: '',
      role: editingUser.role,
      sector: editingUser.role === 'SUPERVISOR' ? (editingUser.sector ?? '') : '',
    };
  }

  return {
    name: '',
    email: '',
    password: '',
    role: 'PCP',
    sector: '',
  };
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

function getRoleBadgeVariant(
  role: UserRole,
): 'primary' | 'accent' | 'secondary' {
  if (role === 'ADMIN') {
    return 'primary';
  }
  if (role === 'PCP') {
    return 'accent';
  }
  return 'secondary';
}

export function UsersPage() {
  const { token, user: currentUser, logout } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formState, setFormState] = useState<UserFormState>(() =>
    getInitialFormState(null),
  );
  const [formErrors, setFormErrors] = useState<UserFormErrors>({});
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);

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

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) {
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const isActive =
          statusFilter === 'all'
            ? undefined
            : statusFilter === 'active';

        const list = await userService.list(token, { isActive }, signal);
        setUsers(list);
      } catch (error: unknown) {
        if (signal?.aborted) {
          return;
        }
        const message = handleApiFailure(
          error,
          'Não foi possível carregar a lista de usuários.',
        );
        setErrorMessage(message);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [token, statusFilter, handleApiFailure],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);

    return () => {
      controller.abort();
    };
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormState(getInitialFormState(null));
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (targetUser: User) => {
    setEditingUser(targetUser);
    setFormState(getInitialFormState(targetUser));
    setFormErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) {
      return;
    }
    setIsModalOpen(false);
    setEditingUser(null);
    setFormErrors({});
  };

  const handleRoleChange = (nextRoleValue: string) => {
    const nextRole = nextRoleValue as UserRole;
    setFormState((prev) => ({
      ...prev,
      role: nextRole,
      sector: nextRole === 'SUPERVISOR' ? prev.sector : '',
    }));
    setFormErrors((prev) => ({
      ...prev,
      sector: undefined,
    }));
  };

  const validateForm = (): boolean => {
    const errors: UserFormErrors = {};
    const trimmedName = formState.name.trim();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errors.name = 'Nome deve ter entre 2 e 120 caracteres.';
    }

    if (!editingUser) {
      const trimmedEmail = formState.email.trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        errors.email = 'Informe um e-mail válido.';
      }

      if (formState.password.length < 6) {
        errors.password = 'Senha deve ter pelo menos 6 caracteres.';
      }
    }

    if (formState.role === 'SUPERVISOR' && !formState.sector) {
      errors.sector =
        'Selecione um setor obrigatório para o perfil SUPERVISOR (RN01).';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || isSaving) {
      return;
    }

    if (!validateForm()) {
      return;
    }

    setIsSaving(true);
    const resolvedSector: Sector | null =
      formState.role === 'SUPERVISOR' && formState.sector
        ? formState.sector
        : null;

    try {
      if (editingUser) {
        await userService.update(token, editingUser.id, {
          name: formState.name.trim(),
          role: formState.role,
          sector: resolvedSector,
        });
        showToast({
          type: 'success',
          message: 'Usuário atualizado com sucesso.',
        });
      } else {
        await userService.create(token, {
          name: formState.name.trim(),
          email: formState.email.trim().toLowerCase(),
          password: formState.password,
          role: formState.role,
          sector: resolvedSector,
        });
        showToast({
          type: 'success',
          message: 'Usuário cadastrado com sucesso.',
        });
      }

      setIsModalOpen(false);
      setEditingUser(null);
      await loadUsers();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível salvar os dados do usuário.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao salvar usuário',
        message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (targetUser: User) => {
    if (!token || togglingUserId !== null) {
      return;
    }

    setTogglingUserId(targetUser.id);
    const nextIsActive = !targetUser.isActive;

    try {
      await userService.update(token, targetUser.id, {
        isActive: nextIsActive,
      });
      showToast({
        type: 'success',
        message: nextIsActive
          ? `Usuário ${targetUser.name} reativado.`
          : `Usuário ${targetUser.name} inativado.`,
      });
      await loadUsers();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível alterar o status do usuário.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao atualizar status',
        message,
      });
    } finally {
      setTogglingUserId(null);
    }
  };

  const columns: readonly DataTableColumn<User>[] = [
    {
      key: 'user',
      header: 'Usuário',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-ink-primary">{row.name}</p>
          <p className="font-mono text-xs text-ink-secondary">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Perfil',
      render: (row) => (
        <Badge variant={getRoleBadgeVariant(row.role)} mono>
          {ROLE_LABELS[row.role]}
        </Badge>
      ),
    },
    {
      key: 'sector',
      header: 'Setor',
      render: (row) =>
        row.sector ? (
          <Badge variant="neutral" mono>
            {SECTOR_LABELS[row.sector]}
          </Badge>
        ) : (
          <span className="font-mono text-xs text-ink-secondary">Global</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.isActive ? (
          <Badge variant="success">Ativo</Badge>
        ) : (
          <Badge variant="danger">Inativo</Badge>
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

  const isEditingSelf = Boolean(
    editingUser && currentUser && editingUser.id === currentUser.id,
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
            Gestão de Usuários
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Cadastro, controle de perfis e inativação lógica de acessos (RN01 /
            RN10).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-48">
            <Select
              aria-label="Filtrar usuários por status"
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
            Novo Usuário
          </Button>
        </div>
      </div>

      <DataTable<User>
        columns={columns}
        data={users}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        error={errorMessage}
        onRetry={() => {
          void loadUsers();
        }}
        emptyTitle="Nenhum usuário encontrado"
        emptyDescription="Não há usuários correspondentes ao filtro selecionado."
        emptyAction={
          <Button variant="secondary" size="sm" onClick={openCreateModal}>
            Cadastrar primeiro usuário
          </Button>
        }
        actions={(row) => {
          const isSelf = currentUser?.id === row.id;
          const isToggling = togglingUserId === row.id;

          return (
            <div className="inline-flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openEditModal(row)}
                disabled={isToggling}
                leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Editar
              </Button>

              <Button
                variant={row.isActive ? 'danger' : 'secondary'}
                size="sm"
                isLoading={isToggling}
                disabled={isSelf && row.isActive}
                title={
                  isSelf && row.isActive
                    ? 'Não é permitido inativar o próprio usuário.'
                    : undefined
                }
                onClick={() => {
                  void handleToggleActive(row);
                }}
                leftIcon={
                  row.isActive ? (
                    <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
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
        title={editingUser ? 'Editar Usuário' : 'Novo Usuário'}
        description={
          editingUser
            ? 'Atualize os dados cadastrais, perfil ou setor vinculado.'
            : 'Preencha os dados para conceder acesso ao sistema.'
        }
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
              form="user-form"
              variant="primary"
              isLoading={isSaving}
            >
              {editingUser ? 'Salvar alterações' : 'Criar usuário'}
            </Button>
          </>
        }
      >
        <form
          id="user-form"
          onSubmit={handleSubmitForm}
          className="space-y-4"
          noValidate
        >
          <Input
            label="Nome completo"
            placeholder="Ex.: Maria Silva"
            value={formState.name}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, name: event.target.value }))
            }
            error={formErrors.name}
            disabled={isSaving}
            required
          />

          <Input
            label="E-mail corporativo"
            type="email"
            placeholder="maria@ms2apparel.local"
            value={formState.email}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, email: event.target.value }))
            }
            error={formErrors.email}
            disabled={isSaving || Boolean(editingUser)}
            helperText={
              editingUser
                ? 'O e-mail de login não pode ser alterado.'
                : undefined
            }
            required={!editingUser}
          />

          {!editingUser && (
            <Input
              label="Senha inicial"
              type="password"
              placeholder="Mínimo 6 caracteres"
              value={formState.password}
              onChange={(event) =>
                setFormState((prev) => ({
                  ...prev,
                  password: event.target.value,
                }))
              }
              error={formErrors.password}
              disabled={isSaving}
              required
            />
          )}

          <Select
            label="Perfil de acesso"
            options={ROLE_OPTIONS}
            value={formState.role}
            onChange={(event) => handleRoleChange(event.target.value)}
            disabled={isSaving || isEditingSelf}
            helperText={
              isEditingSelf
                ? 'Seu próprio perfil ADMIN não pode ser alterado aqui.'
                : undefined
            }
            required
          />

          {formState.role === 'SUPERVISOR' && (
            <Select
              label="Setor vinculado"
              placeholder="Selecione o setor de atuação..."
              options={SECTOR_OPTIONS}
              value={formState.sector}
              onChange={(event) =>
                setFormState((prev) => ({
                  ...prev,
                  sector: event.target.value as Sector | '',
                }))
              }
              error={formErrors.sector}
              disabled={isSaving}
              required
            />
          )}
        </form>
      </Modal>
    </div>
  );
}
