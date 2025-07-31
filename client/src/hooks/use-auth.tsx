import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, getQueryFn } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";

interface User {
  id: string;
  email: string;
  displayName: string;
}

export function useAuth() {
  const { data: authResponse, isLoading } = useQuery<{user: User} | null>({
    queryKey: ["/api/auth/me"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  const user = authResponse?.user || null;

  const signOutMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/auth/signout"),
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/me"], null);
      queryClient.clear();
    },
  });

  const getGoogleAuthUrl = async () => {
    const response = await apiRequest("GET", "/api/auth/google/url");
    return response.json();
  };

  const signInWithGoogle = useMutation({
    mutationFn: async (code: string) => {
      const response = await apiRequest("GET", `/api/auth/google/callback?code=${code}`);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/auth/me"], data);
    },
  });

  return {
    user,
    isLoading,
    signOut: signOutMutation.mutate,
    isSigningOut: signOutMutation.isPending,
    getGoogleAuthUrl,
    signInWithGoogle: signInWithGoogle.mutate,
    isSigningIn: signInWithGoogle.isPending,
  };
}
