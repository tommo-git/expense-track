import { QueryClientProvider } from "@tanstack/react-query";
import { Route, Switch } from "wouter";
import { useAuth } from "./hooks/use-auth";
import MinimalApp from "./minimal-app";
import Dashboard from "./pages/dashboard-clean";
import StatsPage from "./pages/stats";
import WeeksPage from "./pages/weeks";
import { Toaster } from "@/components/ui/toaster";
import { queryClient } from "@/lib/queryClient";

function AppContent() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-600 to-purple-700">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!user) {
    // Force simple login interface - cache busting v4
    return <MinimalApp key="simple-auth-v4-final-no-oauth" />;
  }

  return (
    <Switch>
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/stats" component={StatsPage} />
      <Route path="/weeks" component={WeeksPage} />
      <Route path="/" component={Dashboard} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
