import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { DataProvider } from '@/context/DataContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { PrivacyProvider } from '@/context/PrivacyContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { DematAccountsPage } from '@/pages/DematAccountsPage';
import { AddDematAccountPage } from '@/pages/AddDematAccountPage';
import { DematAccountDetailPage } from '@/pages/DematAccountDetailPage';
import { FundingSourcesPage } from '@/pages/FundingSourcesPage';
import { AddFundingSourcePage } from '@/pages/AddFundingSourcePage';
import { FundingSourceDetailPage } from '@/pages/FundingSourceDetailPage';
import { IposPage } from '@/pages/IposPage';
import { IpoDetailPage } from '@/pages/IpoDetailPage';
import { ApplicationsPage } from '@/pages/ApplicationsPage';
import { NewApplicationPage } from '@/pages/NewApplicationPage';
import { ApplicationDetailPage } from '@/pages/ApplicationDetailPage';
import { VerifyAllotmentPage } from '@/pages/VerifyAllotmentPage';
import { RecordSalePage } from '@/pages/RecordSalePage';
import { RecordRefundPage } from '@/pages/RecordRefundPage';
import { SettlementPage } from '@/pages/SettlementPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ProfilePage } from '@/pages/ProfilePage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <PrivacyProvider>
      <BrowserRouter>
        <AuthProvider>
        <DataProvider>
          <Routes>
            {/* Standalone Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Authenticated Workspace Shell */}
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
