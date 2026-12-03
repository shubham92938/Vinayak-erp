import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppLoading from './components/app/AppLoading'
import StabilityDataBanner from './components/dev/StabilityDataBanner'
import { ToastProvider } from './components/ui'
import { NAV_ROUTES } from './config/navigation'
import { AppProvider } from './context/AppContext'
import { ThemeProvider } from './context/ThemeContext.jsx'
import {
  FirmProfileRoute,
  LegacyWorkspaceRoute,
  ModuleGuard,
  ProtectedRoute,
  SuperAdminRoute,
  WorkspaceRoute,
} from './routing/routeGuards'
const BalancePage = lazy(() => import('./features/balance/pages/BalancePage'))
const CategoriesPage = lazy(() => import('./features/categories/pages/CategoriesPage'))
const CategoryDetailsPage = lazy(() => import('./features/categories/pages/CategoryDetailsPage'))
const CategoryFormPage = lazy(() => import('./features/categories/pages/CategoryFormPage'))
const ComponentsPreviewPage = lazy(() => import('./features/components-preview/pages/ComponentsPreviewPage'))
const CustomersPage = lazy(() => import('./features/customers/pages/CustomersPage'))
const CustomerDetailsPage = lazy(() => import('./features/customers/pages/CustomerDetailsPage'))
const DashboardPage = lazy(() => import('./features/dashboard/pages/DashboardPage'))
const ExpensesPage = lazy(() => import('./features/expenses/pages/ExpensesPage'))
const FundTransfersPage = lazy(() => import('./features/fund-transfers/pages/FundTransfersPage'))
const InventoryOverviewPage = lazy(() => import('./features/inventory/pages/InventoryOverviewPage'))
const StockAdjustmentPage = lazy(() => import('./features/inventory/pages/StockAdjustmentPage'))
const StockInPage = lazy(() => import('./features/inventory/pages/StockInPage'))
const StockOutPage = lazy(() => import('./features/inventory/pages/StockOutPage'))
const StockTransferPage = lazy(() => import('./features/inventory/pages/StockTransferPage'))
const NotificationsPage = lazy(() => import('./features/notifications/pages/NotificationsPage'))
const PaymentInPage = lazy(() => import('./features/payment-in/pages/PaymentInPage'))
const PaymentOutPage = lazy(() => import('./features/payment-out/pages/PaymentOutPage'))
const PriceListPage = lazy(() => import('./features/price-list/pages/PriceListPage'))
const ProductCreatePage = lazy(() => import('./features/products/pages/ProductCreatePage'))
const ProductDetailsPage = lazy(() => import('./features/products/pages/ProductDetailsPage'))
const ProductsPage = lazy(() => import('./features/products/pages/ProductsPage'))
const ProfitLossPage = lazy(() => import('./features/profit-loss/pages/ProfitLossPage'))
const PurchaseOrderDetailsPage = lazy(() => import('./features/purchase-orders/pages/PurchaseOrderDetailsPage'))
const PurchaseOrdersPage = lazy(() => import('./features/purchase-orders/pages/PurchaseOrdersPage'))
const RecordedPurchaseForm = lazy(() => import('./features/purchase-orders/pages/RecordedPurchaseForm'))
const PurchaseDetailsPage = lazy(() => import('./features/purchases/pages/PurchaseDetailsPage'))
const PurchasesPage = lazy(() => import('./features/purchases/pages/PurchasesPage'))
const ReportsPage = lazy(() => import('./features/reports/pages/ReportsPage'))
const SaleDetailsPage = lazy(() => import('./features/sales/pages/SaleDetailsPage'))
const SalePrintPage = lazy(() => import('./features/sales/pages/SalePrintPage'))
const SalesPage = lazy(() => import('./features/sales/pages/SalesPage'))
const RecordedSalesOrderForm = lazy(() => import('./features/sales/components/RecordedSalesOrderForm'))
const SalesOrderDetailsPage = lazy(() => import('./features/sales-orders/pages/SalesOrderDetailsPage'))
const SalesOrdersPage = lazy(() => import('./features/sales-orders/pages/SalesOrdersPage'))
const SettingsPage = lazy(() => import('./features/settings/pages/SettingsPage'))
const TransactionsPage = lazy(() => import('./features/transactions/pages/TransactionsPage'))
const UserDetailsPage = lazy(() => import('./features/users/pages/UserDetailsPage'))
const UsersPage = lazy(() => import('./features/users/pages/UsersPage'))
const VendorsPage = lazy(() => import('./features/vendors/VendorsPage'))
const DesignSystemPage = lazy(() => import('./pages/DesignSystemPage'))
const FirmProfilePage = lazy(() => import('./pages/FirmProfilePage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const SignupPage = lazy(() => import('./pages/SignupPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))

const PAGE_ROUTES = [
  { path: 'dashboard', module: 'Dashboard', element: <DashboardPage /> },
  { path: 'components-preview', element: <ComponentsPreviewPage /> },
  {
    path: 'users',
    module: 'Users & Permissions',
    superAdminOnly: true,
    element: <UsersPage />,
  },
  {
    path: 'users/:userId',
    module: 'Users & Permissions',
    superAdminOnly: true,
    element: <UserDetailsPage />,
  },
  { path: 'products', module: 'Products', element: <ProductsPage /> },
  { path: 'products/create', module: 'Products', element: <ProductCreatePage /> },
  { path: 'products/:productId', module: 'Products', element: <ProductDetailsPage /> },
  { path: 'categories', module: 'Categories', element: <CategoriesPage /> },
  { path: 'categories/create', module: 'Categories', element: <CategoryFormPage mode="add" /> },
  { path: 'categories/:categoryId/edit', module: 'Categories', element: <CategoryFormPage mode="edit" /> },
  { path: 'categories/:categoryId', module: 'Categories', element: <CategoryDetailsPage /> },
  { path: 'price-lists', module: 'Price List', element: <PriceListPage /> },
  { path: 'price-list', module: 'Price List', element: <PriceListPage /> },
  { path: 'inventory', module: 'Inventory', element: <InventoryOverviewPage /> },
  { path: 'inventory/stock-in', module: 'Inventory', element: <StockInPage /> },
  { path: 'inventory/stock-out', module: 'Inventory', element: <StockOutPage /> },
  { path: 'inventory/adjustments', module: 'Inventory', element: <StockAdjustmentPage /> },
  { path: 'inventory/stock-adjustment', module: 'Inventory', element: <StockAdjustmentPage /> },
  { path: 'inventory/transfers', module: 'Inventory', element: <StockTransferPage /> },
  { path: 'inventory/stock-transfer', module: 'Inventory', element: <StockTransferPage /> },
  { path: 'sales', module: 'Sales', element: <SalesPage /> },
  { path: 'sales/new', module: 'Sales', element: <RecordedSalesOrderForm mode="sale" /> },
  { path: 'sales/:saleId', module: 'Sales', element: <SaleDetailsPage /> },
  { path: 'orders/create', module: 'Sales Orders', element: <RecordedSalesOrderForm mode="order" /> },
  { path: 'orders', module: 'Sales Orders', element: <SalesOrdersPage /> },
  { path: 'orders/details/:saleId/download', module: 'Sales', element: <SalePrintPage /> },
  { path: 'orders/details/:saleId', module: 'Sales', element: <SaleDetailsPage /> },
  { path: 'sales-orders', module: 'Sales Orders', element: <SalesOrdersPage /> },
  { path: 'sales-orders/new', module: 'Sales Orders', element: <RecordedSalesOrderForm mode="order" /> },
  { path: 'sales-orders/:orderId', module: 'Sales Orders', element: <SalesOrderDetailsPage /> },
  { path: 'purchases', module: 'Purchases', element: <PurchasesPage /> },
  { path: 'vendors', module: 'Vendors', element: <VendorsPage /> },
  { path: 'purchases/:purchaseId', module: 'Purchases', element: <PurchaseDetailsPage /> },
  { path: 'purchase-orders', module: 'Purchase Orders', element: <PurchaseOrdersPage /> },
  { path: 'purchase-orders/new', module: 'Purchase Orders', element: <RecordedPurchaseForm /> },
  { path: 'purchase-orders/:orderId', module: 'Purchase Orders', element: <PurchaseOrderDetailsPage /> },
  { path: 'transactions', module: 'Transactions', element: <TransactionsPage /> },
  { path: 'balance', module: 'Balance', element: <BalancePage /> },
  { path: 'payment-in', module: 'Payment In', element: <PaymentInPage /> },
  { path: 'payments-in', module: 'Payment In', element: <PaymentInPage /> },
  { path: 'payment-out', module: 'Payment Out', element: <PaymentOutPage /> },
  { path: 'payments-out', module: 'Payment Out', element: <PaymentOutPage /> },
  { path: 'fund-transfers', module: 'Fund Transfers', element: <FundTransfersPage /> },
  { path: 'expenses', module: 'Expenses', element: <ExpensesPage /> },
  { path: 'profit-loss', module: 'Profit & Loss', element: <ProfitLossPage /> },
  { path: 'reports', module: 'Reports', element: <ReportsPage /> },
  { path: 'notifications', module: 'Notifications', element: <NotificationsPage /> },
  { path: 'settings', module: 'Settings', element: <SettingsPage /> },
  { path: 'settings/general', module: 'Settings', element: <SettingsPage /> },
  { path: 'settings/firm', module: 'Settings', element: <SettingsPage /> },
  { path: 'settings/financial', module: 'Settings', element: <SettingsPage /> },
  { path: 'settings/inventory', module: 'Settings', element: <SettingsPage /> },
  { path: 'settings/document', module: 'Settings', element: <SettingsPage /> },
  { path: 'customers', module: 'Customers', element: <CustomersPage /> },
  { path: 'customers/:customerId', module: 'Customers', element: <CustomerDetailsPage /> },
]

const EXPLICIT_ROUTE_IDS = new Set([
  'dashboard',
  'users-permissions',
  'products',
  'categories',
  'price-list',
  'customers',
  'firms',
  'sales',
  'sales-orders',
])

const PAGE_ROUTE_PATHS = new Set(PAGE_ROUTES.map((route) => `/${route.path}`))

const PLACEHOLDER_ROUTES = NAV_ROUTES.filter(
  (route) => !EXPLICIT_ROUTE_IDS.has(route.id) && !PAGE_ROUTE_PATHS.has(route.to),
).map((route) => ({ path: route.to.replace(/^\//, ''), module: route.module ?? route.label }))

function guardedElement(route) {
  let element = route.element
  if (route.superAdminOnly) {
    element = <SuperAdminRoute>{element}</SuperAdminRoute>
  }
  if (!route.module) return element
  return <ModuleGuard moduleId={route.module}>{element}</ModuleGuard>
}

function renderWorkspacePages() {
  return (
    <>
      <Route index element={guardedElement({ module: 'Dashboard', element: <DashboardPage /> })} />
      {PAGE_ROUTES.map((route) => (
        <Route key={route.path} path={route.path} element={guardedElement(route)} />
      ))}
      {PLACEHOLDER_ROUTES.map((route) => (
        <Route key={`placeholder-${route.path}`} path={route.path} element={guardedElement({ ...route, element: <PlaceholderPage /> })} />
      ))}
      <Route path="profile" element={<SettingsPage />} />
      <Route path="settings/account" element={<SettingsPage />} />
      <Route path="settings/profile" element={<SettingsPage />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </>
  )
}

function renderLegacyWorkspacePages() {
  return (
    <>
      {PAGE_ROUTES.map((route) => (
        <Route key={route.path} path={route.path} element={guardedElement(route)} />
      ))}
      {PLACEHOLDER_ROUTES.map((route) => (
        <Route key={`placeholder-${route.path}`} path={route.path} element={guardedElement({ ...route, element: <PlaceholderPage /> })} />
      ))}
      <Route path="profile" element={<SettingsPage />} />
      <Route path="settings/account" element={<SettingsPage />} />
      <Route path="settings/profile" element={<SettingsPage />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/home" element={<HomePage />} />
        <Route path="/firms" element={<Navigate to="/home" replace />} />
        <Route path="/firms/:firmId/profile" element={<FirmProfileRoute />}>
          <Route index element={<FirmProfilePage />} />
        </Route>
        <Route path="/firms/:firmId/workspace" element={<WorkspaceRoute />}>
          {renderWorkspacePages()}
        </Route>
        <Route element={<LegacyWorkspaceRoute />}>
          {renderLegacyWorkspacePages()}
        </Route>
      </Route>
      <Route path="/design-system" element={<DesignSystemPage />} />
      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppProvider>
          <StabilityDataBanner />
          <Suspense fallback={<AppLoading />}>
            <AppRoutes />
          </Suspense>
        </AppProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
