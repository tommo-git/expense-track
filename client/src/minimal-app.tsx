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
    <div className="min-h-screen flex flex-col justify-center px-6 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700" key="ios26-auth-interface" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>
      <div className="max-w-sm mx-auto w-full text-center text-white">
        <div className="mb-8">
          <div className="w-20 h-20 bg-white/10 backdrop-blur-sm rounded-3xl flex items-center justify-center mx-auto mb-6 border border-white/20">
            <div className="text-4xl">💰</div>
          </div>
          <h1 className="text-3xl font-semibold mb-2 tracking-tight" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>💰 Expenses</h1>
          <p className="text-white/80 font-medium">Smart Receipt Management</p>
        </div>
        
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 mb-6 rounded-2xl p-6">
          <h2 className="text-lg font-semibold mb-3 text-white">🔑 Sign In</h2>
          <p className="text-white/90 text-center text-sm font-medium">
            Demo: TB / 123456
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
              className="w-full px-4 py-3 bg-white/10 backdrop-blur-sm border border-white/30 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-white/50 font-medium"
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
              className="w-full px-4 py-3 bg-white/10 backdrop-blur-sm border border-white/30 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-white/50 font-medium"
              placeholder="Enter password"
              required
            />
          </div>
          
          <button
            type="submit"
            disabled={isSigningIn}
            className="w-full bg-white/20 backdrop-blur-sm text-white font-semibold py-3 px-4 rounded-xl hover:bg-white/30 transition-all duration-200 disabled:opacity-50 active:scale-95 border border-white/30"
          >
            {isSigningIn ? "Signing in..." : "Sign In"}
          </button>
        </form>
        
        <div className="mt-6 text-xs text-white/70 font-medium">
          <p>By signing in, you agree to our Terms of Service and Privacy Policy</p>
        </div>
      </div>
    </div>
  );
}