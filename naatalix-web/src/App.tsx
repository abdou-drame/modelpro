import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import Layout from '@/components/Layout'
import LoginPage from '@/pages/LoginPage'
import RegisterPage from '@/pages/RegisterPage'
import DashboardPage from '@/pages/DashboardPage'
import PipelinePage from '@/pages/PipelinePage'
import QuotesListPage from '@/pages/QuotesListPage'
import CreateQuotePage from '@/pages/CreateQuotePage'
import QuoteDetailPage from '@/pages/QuoteDetailPage'
import OrdersListPage from '@/pages/OrdersListPage'
import OrderDetailPage from '@/pages/OrderDetailPage'
import InvoicesListPage from '@/pages/InvoicesListPage'
import InvoiceDetailPage from '@/pages/InvoiceDetailPage'
import SuppliersListPage from '@/pages/SuppliersListPage'
import SupplierDetailPage from '@/pages/SupplierDetailPage'
import PurchaseOrdersListPage from '@/pages/PurchaseOrdersListPage'
import PurchaseOrderDetailPage from '@/pages/PurchaseOrderDetailPage'
import ProductsListPage from '@/pages/ProductsListPage'
import StockOverviewPage from '@/pages/StockOverviewPage'
import StockMovementPage from '@/pages/StockMovementPage'
import CustomersListPage from '@/pages/CustomersListPage'
import CustomerDetailPage from '@/pages/CustomerDetailPage'
import CreateCustomerPage from '@/pages/CreateCustomerPage'
import CreateInvoicePage from '@/pages/CreateInvoicePage'
import CreateSupplierPage from '@/pages/CreateSupplierPage'
import CreatePurchaseOrderPage from '@/pages/CreatePurchaseOrderPage'
import TasksListPage from '@/pages/TasksListPage'
import ProfitabilityPage from '@/pages/ProfitabilityPage'
import SimulationsListPage from '@/pages/SimulationsListPage'
import SimulationFormPage from '@/pages/SimulationFormPage'
import AdvancedAnalysisPage from '@/pages/AdvancedAnalysisPage'
import AdvancedPickerPage from '@/pages/AdvancedPickerPage'
import SettingsPage from '@/pages/SettingsPage'
import SupportPage from '@/pages/SupportPage'
import OnboardingPage from '@/pages/OnboardingPage'
import PrivacyPage from '@/pages/PrivacyPage'
import TermsPage from '@/pages/TermsPage'
import HelpPage from '@/pages/HelpPage'
import LandingPage from '@/pages/LandingPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage'
import TresoreriePage from '@/pages/TresoreriePage'
import SupplierComparisonPage from '@/pages/SupplierComparisonPage'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
})

function RequireAuth({ children, skipOnboarding = false }: {
  children: React.ReactNode
  skipOnboarding?: boolean
}) {
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (!token) return <Navigate to="/login" replace />

  if (!skipOnboarding) {
    if (!user?.hasSeenOnboarding && location.pathname !== '/onboarding') {
      return <Navigate to="/onboarding" replace />
    }
  }

  return <>{children}</>
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Routes publiques — accessibles sans authentification */}
          <Route path="/"         element={<LandingPage />} />
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/privacy"          element={<PrivacyPage />} />
          <Route path="/terms"            element={<TermsPage />} />
          <Route path="/help"             element={<HelpPage />} />
          <Route path="/support"          element={<SupportPage />} />
          <Route path="/forgot-password"  element={<ForgotPasswordPage />} />
          <Route path="/reset-password"   element={<ResetPasswordPage />} />

          {/* Onboarding — authentifié mais sans sidebar */}
          <Route
            path="/onboarding"
            element={
              <RequireAuth skipOnboarding>
                <OnboardingPage />
              </RequireAuth>
            }
          />

          {/* Routes authentifiées — Layout avec sidebar persistante */}
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route path="/dashboard"              element={<DashboardPage />} />

            {/* CRM */}
            <Route path="/crm/clients"            element={<CustomersListPage />} />
            <Route path="/crm/clients/new"        element={<CreateCustomerPage />} />
            <Route path="/crm/clients/:id"        element={<CustomerDetailPage />} />
            <Route path="/crm/pipeline"           element={<PipelinePage />} />
            <Route path="/crm/tasks"              element={<TasksListPage />} />

            {/* Commercial */}
            <Route path="/erp/quotes"             element={<QuotesListPage />} />
            <Route path="/erp/quotes/new"         element={<CreateQuotePage />} />
            <Route path="/erp/quotes/:id"         element={<QuoteDetailPage />} />
            <Route path="/erp/orders"             element={<OrdersListPage />} />
            <Route path="/erp/orders/:id"         element={<OrderDetailPage />} />
            <Route path="/erp/invoices"           element={<InvoicesListPage />} />
            <Route path="/erp/invoices/new"       element={<CreateInvoicePage />} />
            <Route path="/erp/invoices/:id"       element={<InvoiceDetailPage />} />

            {/* Opérations */}
            <Route path="/suppliers"              element={<SuppliersListPage />} />
            <Route path="/suppliers/new"          element={<CreateSupplierPage />} />
            <Route path="/suppliers/:id"          element={<SupplierDetailPage />} />
            <Route path="/purchase-orders"        element={<PurchaseOrdersListPage />} />
            <Route path="/purchase-orders/new"    element={<CreatePurchaseOrderPage />} />
            <Route path="/purchase-orders/:id"    element={<PurchaseOrderDetailPage />} />
            <Route path="/products"               element={<ProductsListPage />} />
            <Route path="/stock"                  element={<StockOverviewPage />} />
            <Route path="/stock/movements/new"    element={<StockMovementPage />} />

            {/* Autres */}
            <Route path="/profitability"                                    element={<ProfitabilityPage />} />
            <Route path="/profitability/simulations"                        element={<SimulationsListPage />} />
            <Route path="/profitability/simulations/new"                    element={<SimulationFormPage />} />
            <Route path="/profitability/simulations/:id"                    element={<SimulationFormPage />} />
            <Route path="/profitability/simulations/:id/analysis"           element={<AdvancedAnalysisPage />} />
            <Route path="/profitability/advanced"                           element={<AdvancedPickerPage />} />
            <Route path="/profitability/tresorerie"                        element={<TresoreriePage />} />
            <Route path="/profitability/supplier-comparison"               element={<SupplierComparisonPage />} />
            <Route path="/settings"               element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
