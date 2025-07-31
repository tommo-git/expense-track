import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, getQueryFn } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";

interface User {
  id: string;
  email: string;
  displayName: string;
}

export function useAuth() {
  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/me"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: true, // Allow initial mount check
    refetchOnReconnect: false,
    refetchInterval: false, // Explicitly disable automatic refetching
  });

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
      const response = await apiRequest("POST", "/api/auth/google/callback", { code });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/auth/me"], data.user);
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
