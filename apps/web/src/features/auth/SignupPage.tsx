import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignup } from "@/hooks/useAuth";

const schema = z.object({
  email: z.string().email("Enter a valid email."),
  password: z.string().min(8, "At least 8 characters."),
  display_name: z.string().max(120).optional(),
});
type FormValues = z.infer<typeof schema>;

export function SignupPage() {
  const signup = useSignup();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  return (
    <PageShell containerClassName="grid min-h-[calc(100vh-4rem)] place-items-center !py-12">
      <Card className="w-full max-w-md border-glow">
        <CardContent className="flex flex-col gap-6 p-8">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">Create your account</h1>
            <p className="text-sm text-muted-foreground">
              Local-only — your credentials never leave this machine.
            </p>
          </div>

          <form
            className="flex flex-col gap-4"
            onSubmit={handleSubmit((data) =>
              signup.mutate({
                email: data.email,
                password: data.password,
                display_name: data.display_name?.trim() || undefined,
              }),
            )}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="display_name">Display name (optional)</Label>
              <Input id="display_name" {...register("display_name")} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="new-password" {...register("password")} aria-invalid={!!errors.password} />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <Button variant="gradient" size="lg" className="mt-2" type="submit" disabled={signup.isPending}>
              {signup.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
              Create account
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            Already signed up?{" "}
            <Link to="/login" className="text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </PageShell>
  );
}
