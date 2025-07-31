import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function TestLogin() {
  const [isTestUser, setIsTestUser] = useState(false);

  const createTestSession = async () => {
    try {
      // Create a mock session for testing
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
        setIsTestUser(true);
        window.location.href = '/dashboard';
      }
    } catch (error) {
      console.error('Test login failed:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Test Receipt Tracker</CardTitle>
          <p className="text-gray-600">Development Testing Mode</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-4">
              Google OAuth requires setup. Use test mode to explore the app:
            </p>
            <Button 
              onClick={createTestSession}
              className="w-full bg-green-600 hover:bg-green-700"
            >
              Continue as Test User
            </Button>
          </div>
          
          <div className="text-center">
            <div className="border-t pt-4">
              <p className="text-xs text-gray-500 mb-2">
                To fix Google OAuth, add this redirect URI:
              </p>
              <div className="bg-gray-100 p-2 rounded text-xs break-all font-mono">
                https://workspace.d968082c-e7aa-45eb-a418-058a529b042c-00-5h4pwnjpwf2e.riker.replit.dev/api/auth/google/callback
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}