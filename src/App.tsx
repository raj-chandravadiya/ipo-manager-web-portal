import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { DataProvider } from '@/context/DataContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { PrivacyProvider } from '@/context/PrivacyContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { AuthPageSkeleton } from '@/components/ui/PageSkeleton';

// Lazy-loaded Route Pages for code splitting
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);

const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const DematAccountsPage = lazy(() => import('@/pages/DematAccountsPage'));
const AddDematAccountPage = lazy(() => import('@/pages/AddDematAccountPage'));
const DematAccountDetailPage = lazy(() => import('@/pages/DematAccountDetailPage'));
const FundingSourcesPage = lazy(() => import('@/pages/FundingSourcesPage'));
const AddFundingSourcePage = lazy(() => import('@/pages/AddFundingSourcePage'));
const FundingSourceDetailPage = lazy(() => import('@/pages/FundingSourceDetailPage'));
const IposPage = lazy(() => import('@/pages/IposPage'));
const IpoDetailPage = lazy(() => import('@/pages/IpoDetailPage'));
const ApplicationsPage = lazy(() => import('@/pages/ApplicationsPage'));
const NewApplicationPage = lazy(() => import('@/pages/NewApplicationPage'));
const ApplicationDetailPage = lazy(() => import('@/pages/ApplicationDetailPage'));
const VerifyAllotmentPage = lazy(() => import('@/pages/VerifyAllotmentPage'));
const RecordSalePage = lazy(() => import('@/pages/RecordSalePage'));
const RecordRefundPage = lazy(() => import('@/pages/RecordRefundPage'));
const SettlementPage = lazy(() => import('@/pages/SettlementPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <PrivacyProvider>
        <BrowserRouter>
          <AuthProvider>
            <DataProvider>
              <Routes>
                {/* Standalone Auth Routes */}
                <Route
                  path="/login"
                  element={
                    <Suspense fallback={<AuthPageSkeleton />}>
                      <LoginPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <Suspense fallback={<AuthPageSkeleton />}>
                      <RegisterPage />
                    </Suspense>
                  }
                />

                {/* Authenticated Workspace Shell (Outlet wrapped in Suspense with PageSkeleton) */}
                <Route element={<AppLayout />}>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<DashboardPage />} />

                  {/* IPOs */}
                  <Route path="/ipos" element={<IposPage />} />
                  <Route path="/ipos/:id" element={<IpoDetailPage />} />

                  {/* Demat Accounts */}
                  <Route path="/demat-accounts" element={<DematAccountsPage />} />
                  <Route path="/demat-accounts/new" element={<AddDematAccountPage />} />
                  <Route path="/demat-accounts/:id" element={<DematAccountDetailPage />} />
                  <Route path="/demat-accounts/:id/edit" element={<DematAccountDetailPage />} />

                  {/* Funding Sources */}
                  <Route path="/funding-sources" element={<FundingSourcesPage />} />
                  <Route path="/funding-sources/new" element={<AddFundingSourcePage />} />
                  <Route path="/funding-sources/:id" element={<FundingSourceDetailPage />} />
                  <Route path="/funding-sources/:id/edit" element={<FundingSourceDetailPage />} />

                  {/* Applications */}
                  <Route path="/applications" element={<ApplicationsPage />} />
                  <Route path="/applications/new" element={<NewApplicationPage />} />
                  <Route path="/applications/allotment" element={<VerifyAllotmentPage />} />
                  <Route path="/applications/:id" element={<ApplicationDetailPage />} />
                  <Route path="/applications/:id/sale" element={<RecordSalePage />} />
                  <Route path="/applications/:id/refund" element={<RecordRefundPage />} />
                  <Route path="/applications/:id/settlement" element={<SettlementPage />} />

                  {/* Profile */}
                  <Route path="/profile" element={<ProfilePage />} />

                  {/* Catch-all */}
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Route>
              </Routes>
            </DataProvider>
          </AuthProvider>
        </BrowserRouter>
      </PrivacyProvider>
    </ThemeProvider>
  );
};

export default App;
