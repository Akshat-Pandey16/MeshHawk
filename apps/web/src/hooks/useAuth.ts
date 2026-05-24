import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { authApi, readApiError } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";

export function useCurrentUser() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const setUser = useAuthStore((s) => s.setUser);
  return useQuery({
    queryKey: ["currentUser"],
    enabled: !!accessToken,
    queryFn: async () => {
      const user = await authApi.me();
      setUser(user);
      return user;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useLogin() {
  const setTokens = useAuthStore((s) => s.setTokens);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: async (tokens) => {
      setTokens(tokens);
      await queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      toast.success("Welcome back.");
      navigate("/", { replace: true });
    },
    onError: (e) => toast.error(readApiError(e, "Login failed.")),
  });
}

export function useSignup() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: authApi.signup,
    onSuccess: () => {
      toast.success("Account created. Sign in to continue.");
      navigate("/login", { replace: true });
    },
    onError: (e) => toast.error(readApiError(e, "Signup failed.")),
  });
}

export function useLogout() {
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return () => {
    logout();
    queryClient.clear();
    navigate("/login", { replace: true });
  };
}
