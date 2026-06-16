import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import InvitePage from "./pages/InvitePage";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/AdminDashboard";
import AdminInvites from "./pages/AdminInvites";
import AdminBalances from "./pages/AdminBalances";
import AdminKyc from "./pages/AdminKyc";
import AdminNotifications from "./pages/AdminNotifications";
import AdminDepositAddresses from "./pages/AdminDepositAddresses";
import Markets from "./pages/Markets";
import KycOnboarding from "./pages/KycOnboarding";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Disclaimer from "./pages/Disclaimer";
import Cookies from "./pages/Cookies";
import Settings from "./pages/Settings";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/invite" component={InvitePage} />
      <Route path="/signup" component={SignupPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/markets" component={Markets} />
      <Route path="/kyc" component={KycOnboarding} />
      <Route path="/admin/invites" component={AdminInvites} />
      <Route path="/admin/balances" component={AdminBalances} />
      <Route path="/admin/kyc" component={AdminKyc} />
      <Route path="/admin/notifications" component={AdminNotifications} />
      <Route path="/admin/deposit-addresses" component={AdminDepositAddresses} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/terms" component={Terms} />
      <Route path="/disclaimer" component={Disclaimer} />
      <Route path="/cookies" component={Cookies} />
      <Route path="/settings" component={Settings} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
