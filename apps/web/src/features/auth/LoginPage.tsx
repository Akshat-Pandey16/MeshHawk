import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { Eye, EyeOff, Loader2, LogIn, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { Logo } from "@/components/layout/Logo";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLogin } from "@/hooks/useAuth";

const schema = z.object({
  email: z.string().email("Enter a valid email."),
  password: z.string().min(1, "Required."),
});
type FormValues = z.infer<typeof schema>;

const HIGHLIGHTS = [
  { icon: ShieldCheck, label: "Argon2id + JWT", note: "Modern password hashing, access + refresh tokens." },
  { icon: Zap, label: "ARQ + Redis", note: "Heavy analysis runs on a durable, observable worker." },
  { icon: Sparkles, label: "Zero telemetry", note: "Postgres is local. Files are local. Nothing phones home." },
];

export function LoginPage() {
  const login = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "demo@meshhawk.dev", password: "meshhawk" },
  });

  return (
    <PageShell containerClassName="grid min-h-[calc(100vh-4rem)] place-items-center !py-12">
      <div className="grid w-full max-w-5xl gap-12 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="hidden flex-col gap-6 lg:flex"
        >
          <Logo className="scale-110" />
          <h2 className="text-balance text-4xl font-bold leading-[1.05] tracking-tight">
            Sign in to <span className="text-gradient">MeshHawk</span>
          </h2>
          <p className="max-w-md text-balance text-base text-muted-foreground">
            Drop in a packet capture, watch us reconstruct the network topology in seconds, and
            surface the mesh the moment it appears.
          </p>
          <ul className="flex flex-col gap-3">
            {HIGHLIGHTS.map((h) => (
              <li
                key={h.label}
                className="flex items-start gap-3 rounded-xl border border-border bg-card/60 p-3.5 backdrop-blur"
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                  <h.icon className="size-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">{h.label}</span>
                  <span className="text-xs text-muted-foreground">{h.note}</span>
                </div>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="border-glow">
            <CardContent className="flex flex-col gap-6 p-8">
              <div className="flex flex-col gap-1 text-center lg:hidden">
                <Logo className="mx-auto" />
              </div>
              <div className="flex flex-col gap-1">
                <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
                <p className="text-sm text-muted-foreground">
                  Use the seeded demo account or sign in with your own.
                </p>
              </div>

              <form
                className="flex flex-col gap-4"
                onSubmit={handleSubmit((data) => login.mutate(data))}
              >
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    {...register("email")}
                    aria-invalid={!!errors.email}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">{errors.email.message}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      className="pr-10"
                      {...register("password")}
                      aria-invalid={!!errors.password}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-destructive">{errors.password.message}</p>
                  )}
                </div>

                <Button
                  variant="gradient"
                  size="lg"
                  className="mt-2"
                  type="submit"
                  disabled={login.isPending}
                >
                  {login.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <LogIn className="size-4" />
                  )}
                  Sign in
                </Button>
              </form>

              <p className="text-center text-sm text-muted-foreground">
                New here?{" "}
                <Link to="/signup" className="text-primary hover:underline">
                  Create an account
                </Link>
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </PageShell>
  );
}
