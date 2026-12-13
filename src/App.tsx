import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppToaster } from "./components/toast/AppToaster";
import { AuthProvider } from "./contexts/AuthContext";
import { NoAccess, ProtectedRoute } from "./layout/ProtectedRoute";
import { useAuth } from "./contexts/AuthContext";
import { firstAllowedPath } from "./auth/permissions";
import { Login } from "./pages/Login";
import { AcceptInvite } from "./pages/AcceptInvite";
import { Dashboard } from "./pages/Dashboard";
import { Managers } from "./pages/Managers";
import { Branches } from "./pages/Branches";
import { BranchCreate } from "./pages/BranchCreate";
import { BranchEdit } from "./pages/BranchEdit";
import { BranchDetail } from "./pages/BranchDetail";
import { Clerks } from "./pages/Clerks";
import { Clients } from "./pages/Clients";
import { Support } from "./pages/Support";
import { Orders } from "./pages/Orders";
import { OrderDetail } from "./pages/OrderDetail";
import { QuotationQueue } from "./pages/QuotationQueue";
import { Services } from "./pages/Services";
import { ProductPricing } from "./pages/ProductPricing";
import { PricingMigration } from "./pages/PricingMigration";
import { BillingOverview } from "./pages/billing/Overview";
import { BillingShops } from "./pages/billing/Shops";
import { BillingShopDetail } from "./pages/billing/ShopDetail";
import { BillingPlans } from "./pages/billing/Plans";
import { BillingUsage } from "./pages/billing/Usage";
import { BillingActivity } from "./pages/billing/Activity";
import { BillingSettingsPage } from "./pages/billing/Settings";
import { Commission } from "./pages/Commission";
import { Reports } from "./pages/Reports";
import { WhatsApp } from "./pages/WhatsApp";
import { ActivityLogs } from "./pages/ActivityLogs";
import { Roles } from "./pages/Roles";
import BlogPosts from "./pages/BlogPosts";
import { Waitlist } from "./pages/Waitlist";
import { Discounts } from "./pages/Discounts";
import { PromoBanners } from "./pages/PromoBanners";
import { PrinterSales } from "./pages/PrinterSales";
import { PrinterListings } from "./pages/PrinterListings";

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
            <Route path="/accept-invite" element={<AcceptInvite />} />
            {protectedRoutes.map(({ path, element }) => (
              <Route
                key={path}
                path={path}
                element={<ProtectedRoute>{element}</ProtectedRoute>}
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
