import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function LoginPage() {
  const { toast } = useToast();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    // Handle OAuth callback
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    const error = urlParams.get('error');

    if (error) {
      toast({
        title: "Authentication Failed",
        description: "Failed to sign in with Google. Please try again.",
        variant: "destructive",
      });
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    if (code) {
      setIsRedirecting(true);
      // Handle sign in with code
      apiRequest("POST", "/api/auth/google/callback", { code })
        .then(() => {
          window.location.href = "/"; // Redirect to dashboard
        })
        .catch((error) => {
          console.error("Sign in error:", error);
          toast({
            title: "Authentication Failed",
            description: "Failed to complete sign in. Please try again.",
            variant: "destructive",
          });
          setIsRedirecting(false);
          // Clean up URL
          window.history.replaceState({}, document.title, window.location.pathname);
        });
    }
  }, [toast]);

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      const response = await fetch("/api/auth/google/url", {
        credentials: "include",
      });
      const { url } = await response.json();
      window.location.href = url;
    } catch (error) {
      console.error("Google auth URL error:", error);
      toast({
        title: "Error",
        description: "Failed to initiate Google sign in. Please try again.",
        variant: "destructive",
      });
      setIsSigningIn(false);
    }
  };

  if (isRedirecting) {
    return (
      <div className="min-h-screen flex flex-col justify-center px-6 bg-gradient-to-br from-receipt-primary to-receipt-primary-dark">
        <div className="max-w-sm mx-auto w-full text-center text-white">
          <div className="animate-spin w-8 h-8 border-4 border-white border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-lg">Completing sign in...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center px-6 bg-gradient-to-br from-receipt-primary to-receipt-primary-dark">
      <div className="max-w-sm mx-auto w-full text-center text-white">
        <div className="mb-8">
          <i className="fas fa-receipt text-6xl mb-4 opacity-90"></i>
          <h1 className="text-3xl font-medium mb-2">ReceiptTracker</h1>
          <p className="text-white/80">Snap, organize, and manage your receipts with smart OCR technology</p>
        </div>
        
        <Card className="bg-white/10 backdrop-blur-sm border-0 mb-6">
          <CardContent className="p-6">
            <h2 className="text-xl font-medium mb-4 text-white">Features</h2>
            <ul className="text-left space-y-2 text-white/90">
              <li className="flex items-center space-x-2">
                <i className="fas fa-camera text-receipt-secondary"></i>
                <span>Smart receipt scanning</span>
              </li>
              <li className="flex items-center space-x-2">
                <i className="fas fa-file-excel text-receipt-secondary"></i>
                <span>Weekly Excel exports</span>
              </li>
              <li className="flex items-center space-x-2">
                <i className="fas fa-cloud text-receipt-secondary"></i>
                <span>Secure cloud storage</span>
              </li>
              <li className="flex items-center space-x-2">
                <i className="fas fa-mobile-alt text-receipt-secondary"></i>
                <span>Works offline</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        <Button
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
          className="w-full bg-white text-receipt-primary font-medium py-3 px-4 h-auto hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center justify-center space-x-3">
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>{isSigningIn ? "Signing in..." : "Continue with Google"}</span>
          </div>
        </Button>
        
        <div className="mt-6 text-xs text-white/70">
          <p>By signing in, you agree to our Terms of Service and Privacy Policy</p>
        </div>
      </div>
    </div>
  );
}
