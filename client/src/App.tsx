import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import SimpleLoginPage from "@/pages/simple-login";
import DashboardPage from "@/pages/dashboard";
import PWABanner from "@/components/pwa-banner";
import NotFound from "@/pages/not-found";

function Router() {
  // Show simple login page without auth hooks to debug
  return <SimpleLoginPage />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <PWABanner />
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
