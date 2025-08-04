import { QueryClientProvider } from "@tanstack/react-query";
import { Route, Switch } from "wouter";
import { useAuth } from "./hooks/use-auth";
import Login from "./pages/login";
import Dashboard from "./pages/dashboard-clean";
import AdminDashboard from "./pages/admin";
import StatsPage from "./pages/stats";
import WeeksPage from "./pages/weeks";
import { Toaster } from "@/components/ui/toaster";
import { queryClient } from "@/lib/queryClient";
import { ErrorBoundary } from "./components/ErrorBoundary";

function AppContent() {
  const { user, isLoading, isAdmin } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-600 to-purple-700">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/" component={Login} />
      </Switch>
    );
  }

  return (
    <Switch>
      <Route path="/admin" component={isAdmin ? AdminDashboard : Dashboard} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/stats" component={StatsPage} />
      <Route path="/weeks" component={WeeksPage} />
      <Route path="/" component={Dashboard} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppContent />
        <Toaster />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
