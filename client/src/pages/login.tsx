import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation, useRouter } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Eye, EyeOff } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [, setLocation] = useLocation();

  const loginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      return apiRequest("POST", "/api/auth/login", credentials);
    },
    onSuccess: () => {
      // Invalidate auth query to immediately update user state
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setLocation("/");
    },
    onError: (error) => {
      console.error("Login failed:", error);
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (userData: { email: string; displayName: string; password: string }) => {
      return apiRequest("POST", "/api/auth/register", userData);
    },
    onSuccess: () => {
      // Invalidate auth query to immediately update user state
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setLocation("/");
    },
    onError: (error) => {
      console.error("Registration failed:", error);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isRegisterMode) {
      registerMutation.mutate({ email, displayName, password });
    } else {
      loginMutation.mutate({ email, password });
    }
  };

  const getErrorMessage = () => {
    const error = isRegisterMode ? registerMutation.error : loginMutation.error;
    if (!error) return null;
    
    if (error instanceof Error) {
      return error.message;
    }
    return "An error occurred. Please try again.";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/80 via-white to-purple-50/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* App branding header - NEW DESIGN */}
        <div className="text-center mb-8 animate-fade-in">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-blue-800 bg-clip-text text-transparent mb-3 tracking-tight">
            💰 Expenses
          </h1>
          <p className="text-gray-700 text-xl font-medium">
            Smart Receipt Management & Expense Tracking
          </p>
          <p className="text-gray-500 text-sm mt-2">
            Professional expense management made simple
          </p>
        </div>
        
        <Card className="backdrop-blur-xl bg-white/90 border-white/20 shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-800">
              {isRegisterMode ? "Create Account" : "Welcome Back"}
            </CardTitle>
            <CardDescription className="text-gray-600">
              {isRegisterMode ? "Sign up to start tracking your receipts and expenses" : "Sign in to access your receipt tracker"}
            </CardDescription>
          </CardHeader>
          
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {getErrorMessage() && (
                <Alert variant="destructive">
                  <AlertDescription>{getErrorMessage()}</AlertDescription>
                </Alert>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  className="backdrop-blur-sm bg-white/50"
                />
              </div>

              {isRegisterMode && (
                <div className="space-y-2">
                  <Label htmlFor="displayName">Display Name</Label>
                  <Input
                    id="displayName"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="John Doe"
                    required
                    className="backdrop-blur-sm bg-white/50"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegisterMode ? "At least 6 characters" : "Enter your password"}
                    required
                    className="backdrop-blur-sm bg-white/50 pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-gray-500" />
                    ) : (
                      <Eye className="h-4 w-4 text-gray-500" />
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>

            <CardFooter className="space-y-4">
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                disabled={loginMutation.isPending || registerMutation.isPending}
              >
                {(loginMutation.isPending || registerMutation.isPending) 
                  ? "Please wait..." 
                  : (isRegisterMode ? "Create Account" : "Sign In")
                }
              </Button>
              
              <div className="text-center">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => {
                    setIsRegisterMode(!isRegisterMode);
                    setEmail("");
                    setPassword("");
                    setDisplayName("");
                  }}
                  className="text-sm text-gray-600 hover:text-gray-800"
                >
                  {isRegisterMode 
                    ? "Already have an account? Sign in" 
                    : "Don't have an account? Create one"
                  }
                </Button>
              </div>
            </CardFooter>
          </form>
        </Card>
        
        {!isRegisterMode && (
          <div className="mt-6 text-center">
            <div className="backdrop-blur-xl bg-white/70 border-white/20 shadow-lg rounded-lg p-4">
              <p className="text-sm text-gray-600 mb-2">Demo Admin Account:</p>
              <p className="text-xs text-gray-500">admin@expenses.com / admin123</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}