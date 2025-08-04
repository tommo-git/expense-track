import { useQuery } from "@tanstack/react-query";

interface User {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

export function useAuth() {
  const { data, isLoading, error } = useQuery<{ user: User }>({
    queryKey: ["/api/auth/me"],
    retry: false,
    refetchOnWindowFocus: false,
  });

  return {
    user: data?.user,
    isLoading,
    isAuthenticated: !!data?.user,
    isAdmin: data?.user?.role === "admin",
    error,
  };
}