import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppToaster } from "./components/toast/AppToaster";
import { Layout } from "./components/Layout";
import { LoadingSpinner } from "./components/LoadingSpinner";
import { AuthProvider } from "./contexts/AuthContext";
import { NoAccess, ProtectedRoute } from "./layout/ProtectedRoute";
import { useAuth } from "./contexts/AuthContext";
import { firstAllowedPath } from "./auth/permissions";
import { Login } from "./pages/Login";

// Each page is downloaded when it is first opened
const AcceptInvite = lazy(() => import("./pages/AcceptInvite").then((m) => ({ default: m.AcceptInvite })));
const Dashboard = lazy(() => import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const Managers = lazy(() => import("./pages/Managers").then((m) => ({ default: m.Managers })));
const Branches = lazy(() => import("./pages/Branches").then((m) => ({ default: m.Branches })));
const BranchCreate = lazy(() => import("./pages/BranchCreate").then((m) => ({ default: m.BranchCreate })));
const BranchEdit = lazy(() => import("./pages/BranchEdit").then((m) => ({ default: m.BranchEdit })));
const BranchDetail = lazy(() => import("./pages/BranchDetail").then((m) => ({ default: m.BranchDetail })));
const Clerks = lazy(() => import("./pages/Clerks").then((m) => ({ default: m.Clerks })));
const Clients = lazy(() => import("./pages/Clients").then((m) => ({ default: m.Clients })));
const Support = lazy(() => import("./pages/Support").then((m) => ({ default: m.Support })));
const Orders = lazy(() => import("./pages/Orders").then((m) => ({ default: m.Orders })));
const OrderDetail = lazy(() => import("./pages/OrderDetail").then((m) => ({ default: m.OrderDetail })));
const QuotationQueue = lazy(() => import("./pages/QuotationQueue").then((m) => ({ default: m.QuotationQueue })));
const Services = lazy(() => import("./pages/Services").then((m) => ({ default: m.Services })));
const ProductPricing = lazy(() => import("./pages/ProductPricing").then((m) => ({ default: m.ProductPricing })));
const PricingMigration = lazy(() => import("./pages/PricingMigration").then((m) => ({ default: m.PricingMigration })));
const BillingOverview = lazy(() => import("./pages/billing/Overview").then((m) => ({ default: m.BillingOverview })));
const BillingShops = lazy(() => import("./pages/billing/Shops").then((m) => ({ default: m.BillingShops })));
const BillingShopDetail = lazy(() => import("./pages/billing/ShopDetail").then((m) => ({ default: m.BillingShopDetail })));
const BillingPlans = lazy(() => import("./pages/billing/Plans").then((m) => ({ default: m.BillingPlans })));
const BillingUsage = lazy(() => import("./pages/billing/Usage").then((m) => ({ default: m.BillingUsage })));
const BillingActivity = lazy(() => import("./pages/billing/Activity").then((m) => ({ default: m.BillingActivity })));
const BillingSettingsPage = lazy(() => import("./pages/billing/Settings").then((m) => ({ default: m.BillingSettingsPage })));
const Commission = lazy(() => import("./pages/Commission").then((m) => ({ default: m.Commission })));
const Reports = lazy(() => import("./pages/Reports").then((m) => ({ default: m.Reports })));
const WhatsApp = lazy(() => import("./pages/WhatsApp").then((m) => ({ default: m.WhatsApp })));
const ActivityLogs = lazy(() => import("./pages/ActivityLogs").then((m) => ({ default: m.ActivityLogs })));
const Roles = lazy(() => import("./pages/Roles").then((m) => ({ default: m.Roles })));
const Waitlist = lazy(() => import("./pages/Waitlist").then((m) => ({ default: m.Waitlist })));
const Discounts = lazy(() => import("./pages/Discounts").then((m) => ({ default: m.Discounts })));
const AppUpdates = lazy(() => import("./pages/AppUpdates").then((m) => ({ default: m.AppUpdates })));
const PromoBanners = lazy(() => import("./pages/PromoBanners").then((m) => ({ default: m.PromoBanners })));
const PrinterSales = lazy(() => import("./pages/PrinterSales").then((m) => ({ default: m.PrinterSales })));
const PrinterListings = lazy(() => import("./pages/PrinterListings").then((m) => ({ default: m.PrinterListings })));
const BlogPosts = lazy(() => import("./pages/BlogPosts"));

/** Keeps the navigation on screen while a page downloads */
const PageLoading = () => (
  <Layout>
    <div className="flex justify-center py-16"><LoadingSpinner /></div>
  </Layout>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const protectedRoutes = [
  { path: "/dashboard", element: <Dashboard /> },
  { path: "/branches", element: <Branches /> },
  { path: "/branches/new", element: <BranchCreate /> },
  { path: "/branches/:id/edit", element: <BranchEdit /> },
  { path: "/branches/:id", element: <BranchDetail /> },
  { path: "/managers", element: <Managers /> },
  { path: "/clerks", element: <Clerks /> },
  { path: "/clients", element: <Clients /> },
  { path: "/orders", element: <Orders /> },
  { path: "/orders/:id", element: <OrderDetail /> },
  { path: "/quotations", element: <QuotationQueue /> },
  { path: "/services", element: <Services /> },
  { path: "/pricing", element: <ProductPricing /> },
  { path: "/pricing/migration", element: <PricingMigration /> },
  { path: "/billing", element: <BillingOverview /> },
  { path: "/billing/shops", element: <BillingShops /> },
  { path: "/billing/shops/:id", element: <BillingShopDetail /> },
  { path: "/billing/plans", element: <BillingPlans /> },
  { path: "/billing/usage", element: <BillingUsage /> },
  { path: "/billing/activity", element: <BillingActivity /> },
  { path: "/billing/settings", element: <BillingSettingsPage /> },
  { path: "/commission", element: <Commission /> },
  { path: "/reports", element: <Reports /> },
  { path: "/whatsapp", element: <WhatsApp /> },
  { path: "/activity-logs", element: <ActivityLogs /> },
  { path: "/roles", element: <Roles /> },
  { path: "/app-updates", element: <AppUpdates /> },
  { path: "/support", element: <Support /> },
  { path: "/blog", element: <BlogPosts /> },
  { path: "/waitlist", element: <Waitlist /> },
  { path: "/discounts", element: <Discounts /> },
  { path: "/promo-banners", element: <PromoBanners /> },
  { path: "/printer-sales", element: <PrinterSales /> },
  { path: "/printer-sales/listings", element: <PrinterListings /> },
];

/** Send each admin to the first page they're allowed to open */
const HomeRedirect = () => {
  const { grants, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  return <Navigate to={isAuthenticated ? firstAllowedPath(grants) : "/login"} replace />;
};

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/accept-invite" element={<Suspense fallback={null}><AcceptInvite /></Suspense>} />
            {protectedRoutes.map(({ path, element }) => (
              <Route
                key={path}
                path={path}
                element={<ProtectedRoute><Suspense fallback={<PageLoading />}>{element}</Suspense></ProtectedRoute>}
              />
            ))}
            <Route path="/no-access" element={<ProtectedRoute><NoAccess /></ProtectedRoute>} />
            <Route path="/" element={<HomeRedirect />} />
            <Route path="*" element={<HomeRedirect />} />
          </Routes>
          <AppToaster />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
