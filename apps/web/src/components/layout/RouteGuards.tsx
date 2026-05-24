import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";
import { useCurrentUser } from "@/hooks/useAuth";
import { useAuthStore } from "@/stores/auth";

function CenterSpinner() {
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="flex flex-col items-center gap-3">
        <Logo />
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="size-1.5 animate-pulse rounded-full bg-primary"
              style={{ animationDelay: `${i * 120}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function RequireAuth() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { data: user, isLoading, isError } = useCurrentUser();
  const location = useLocation();

  if (!accessToken) return <Navigate to="/login" state={{ from: location }} replace />;
  if (isLoading) return <CenterSpinner />;
  if (isError || !user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
}

export function RedirectIfAuthed() {
  const accessToken = useAuthStore((s) => s.accessToken);
  if (accessToken) return <Navigate to="/captures" replace />;
  return <Outlet />;
}
