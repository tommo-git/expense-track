import { QueryClientProvider } from "@tanstack/react-query";
import { Route, Switch } from "wouter";
import { useAuth } from "./hooks/use-auth";
import MinimalApp from "./minimal-app";
import Dashboard from "./pages/dashboard";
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

  return (
    <Switch>
      <Route path="/dashboard">
        {user ? <Dashboard /> : <MinimalApp />}
      </Route>
      <Route path="/">
        {user ? <Dashboard /> : <MinimalApp />}
      </Route>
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
