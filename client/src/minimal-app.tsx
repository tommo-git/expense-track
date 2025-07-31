import { useState } from "react";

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
        window.location.href = '/dashboard';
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