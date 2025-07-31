import { useState } from "react";

// Simple Authentication Interface - Updated 2025-07-31 v4 Final
export default function MinimalApp() {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [username, setUsername] = useState('TB');
  const [password, setPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSigningIn(true);
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        credentials: 'include'
      });

      if (response.ok) {
        // Force a complete page reload to clear any cached routes
        window.location.replace('/dashboard');
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Login failed');
        setIsSigningIn(false);
      }
    } catch (error) {
      console.error('Login failed:', error);
      alert('Login failed. Check console for details.');
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center px-6 bg-gradient-to-br from-green-600 to-blue-700" key="final-auth-interface">
      <div className="max-w-sm mx-auto w-full text-center text-white">
        <div className="mb-8">
          <div className="text-6xl mb-4">🔐</div>
          <h1 className="text-3xl font-medium mb-2">Simple Login (Final)</h1>
          <p className="text-white/80">Username/Password Authentication - No Google OAuth!</p>
        </div>
        
        <div className="bg-white/10 backdrop-blur-sm border-0 mb-6 rounded-lg p-6">
          <h2 className="text-xl font-medium mb-4 text-white">🔑 Simple Authentication</h2>
          <p className="text-white/90 text-center">
            Username: TB, Password: 123456
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-white/90 mb-2">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter username"
              required
            />
          </div>
          
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-white/90 mb-2">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter password"
              required
            />
          </div>
          
          <button
            type="submit"
            disabled={isSigningIn}
            className="w-full bg-blue-600 text-white font-medium py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {isSigningIn ? "Signing in..." : "Sign In"}
          </button>
        </form>
        
        <div className="mt-4 p-3 bg-white/10 rounded-lg">
          <p className="text-xs text-white/90 text-center">
            Demo Credentials: Username: <span className="font-mono font-bold">TB</span> | Password: <span className="font-mono font-bold">123456</span>
          </p>
        </div>
        
        <div className="mt-4 text-xs text-white/70">
          <p>By signing in, you agree to our Terms of Service and Privacy Policy</p>
        </div>
      </div>
    </div>
  );
}