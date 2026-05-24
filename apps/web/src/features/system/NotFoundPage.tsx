import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/layout/PageShell";

export function NotFoundPage() {
  return (
    <PageShell containerClassName="grid min-h-[calc(100vh-4rem)] place-items-center text-center">
      <div className="flex flex-col items-center gap-4">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Compass className="size-6" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight">404</h1>
        <p className="text-sm text-muted-foreground">This route doesn't exist on this host.</p>
        <Button asChild variant="gradient">
          <Link to="/">Take me home</Link>
        </Button>
      </div>
    </PageShell>
  );
}
