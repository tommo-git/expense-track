import { useState } from "react";

export default function MinimalApp() {
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      const response = await fetch("/api/auth/google/url", {
        credentials: "include",
      });
      const { url } = await response.json();
      // Redirect to Google OAuth - this will eventually redirect back to /api/auth/google/callback
      window.location.href = url;
    } catch (error) {
      console.error("Google auth URL error:", error);
      alert("Failed to initiate Google sign in. Please try again.");
      setIsSigningIn(false);
    }
  };

  const handleTestLogin = async () => {
    try {
      setIsSigningIn(true);
      const response = await fetch('/api/auth/test-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'test@example.com',
          name: 'Test User'
        }),
        credentials: 'include'
      });

      if (response.ok) {
        // Redirect to dashboard instead of reloading
        window.location.href = '/dashboard';
      } else {
        alert('Test login failed. Check console for details.');
        setIsSigningIn(false);
      }
    } catch (error) {
      console.error('Test login failed:', error);
      alert('Test login failed. Check console for details.');
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center px-6 bg-gradient-to-br from-blue-600 to-purple-700">
      <div className="max-w-sm mx-auto w-full text-center text-white">
        <div className="mb-8">
          <div className="text-6xl mb-4">📄</div>
          <h1 className="text-3xl font-medium mb-2">ReceiptTracker</h1>
          <p className="text-white/80">Snap, organize, and manage your receipts with smart OCR technology</p>
        </div>
        
        <div className="bg-white/10 backdrop-blur-sm border-0 mb-6 rounded-lg p-6">
          <h2 className="text-xl font-medium mb-4 text-white">Features</h2>
          <ul className="text-left space-y-2 text-white/90">
            <li className="flex items-center space-x-2">
              <span>📱</span>
              <span>Smart receipt scanning</span>
            </li>
            <li className="flex items-center space-x-2">
              <span>📊</span>
              <span>Weekly Excel exports</span>
            </li>
            <li className="flex items-center space-x-2">
              <span>☁️</span>
              <span>Secure cloud storage</span>
            </li>
            <li className="flex items-center space-x-2">
              <span>📱</span>
              <span>Works offline</span>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <button
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="w-full bg-white text-blue-600 font-medium py-3 px-4 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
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
          </button>
          
          <button
            onClick={handleTestLogin}
            disabled={isSigningIn}
            className="w-full bg-green-500 text-white font-medium py-3 px-4 rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50"
          >
            <div className="flex items-center justify-center space-x-3">
              <span>🧪</span>
              <span>{isSigningIn ? "Signing in..." : "Continue as Test User"}</span>
            </div>
          </button>
        </div>
        
        <div className="mt-6 p-3 bg-white/10 rounded-lg">
          <div className="mb-3">
            <p className="text-xs text-white/90 mb-2">🚨 Google OAuth Setup Required:</p>
            <div className="space-y-2">
              <p className="text-xs text-white/80">1. Go to <a href="https://console.cloud.google.com" target="_blank" className="underline">Google Cloud Console</a></p>
              <p className="text-xs text-white/80">2. Navigate to: APIs & Services → Credentials</p>
              <p className="text-xs text-white/80">3. Click your OAuth 2.0 Client ID</p>
              <p className="text-xs text-white/80">4. Add this redirect URI:</p>
              <div className="text-xs text-white/80 font-mono break-all bg-black/20 p-2 rounded" id="redirect-uri">
                https://d968082c-e7aa-45eb-a418-058a529b042c-00-5h4pwnjpwf2e.riker.replit.dev/api/auth/google/callback
              </div>
              <p className="text-xs text-red-300 mt-2">⚠️ Make sure you add the URI exactly as shown above (no "workspace." prefix)</p>
              <p className="text-xs text-yellow-300 mt-1">💡 Copy this exact URL to Google Cloud Console → OAuth 2.0 Client → Authorized redirect URIs</p>
              <p className="text-xs text-white/80">5. Save changes</p>
            </div>
          </div>
          <div className="border-t border-white/20 pt-3">
            <p className="text-xs text-green-300 font-medium">✅ Test login is working perfectly for development!</p>
            <p className="text-xs text-white/70 mt-1">Use the green button above while Google OAuth is being configured</p>
            <div className="mt-2 p-2 bg-red-900/30 rounded text-xs">
              <p className="text-red-300 font-medium">🚨 Current Issue:</p>
              <p className="text-red-200">Google shows "OAuth client was not found" - this means:</p>
              <p className="text-red-200">• Client ID might be incorrect in Replit Secrets</p>
              <p className="text-red-200">• Redirect URI not added to Google Cloud Console</p>
              <p className="text-red-200">• OAuth client might be disabled/deleted</p>
            </div>
          </div>
        </div>
        
        <div className="mt-4 text-xs text-white/70">
          <p>By signing in, you agree to our Terms of Service and Privacy Policy</p>
        </div>
      </div>
    </div>
  );
}