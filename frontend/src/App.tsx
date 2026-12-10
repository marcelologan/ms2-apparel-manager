import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { LoginPage } from './pages/LoginPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { UsersPage } from './pages/UsersPage';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { RoleRoute } from './routes/RoleRoute';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route
                  path="/dashboard"
                  element={
                    <ModulePlaceholderPage
                      title="Dashboard"
                      description="Visão geral operacional e indicadores de produção."
                    />
                  }
                />
                <Route
                  path="/kanban"
                  element={
                    <ModulePlaceholderPage
                      title="Kanban de Produção"
                      description="Acompanhamento visual de Ordens de Produção por etapa."
                    />
                  }
                />
                <Route
                  path="/orders"
                  element={
                    <ModulePlaceholderPage
                      title="Ordens de Produção"
                      description="Listagem tabular, filtros e gerenciamento de OPs."
                    />
                  }
                />

                <Route
                  element={<RoleRoute allowedRoles={['ADMIN', 'PCP']} />}
                >
                  <Route
                    path="/references"
                    element={
                      <ModulePlaceholderPage
                        title="Referências / Modelos"
                        description="Catálogo de modelos de vestuário e custos."
                      />
                    }
                  />
                </Route>

                <Route element={<RoleRoute allowedRoles={['ADMIN']} />}>
                  <Route path="/users" element={<UsersPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
