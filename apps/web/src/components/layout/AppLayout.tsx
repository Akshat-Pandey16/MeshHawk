import { Outlet } from "react-router-dom";
import { AuroraBackground } from "@/components/layout/AuroraBackground";
import { CustomCursor } from "@/components/layout/CustomCursor";
import { Navbar } from "@/components/layout/Navbar";

export function AppLayout() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <AuroraBackground />
      <CustomCursor />
      <Navbar />
      <Outlet />
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Crafted locally · No data leaves your machine
      </footer>
    </div>
  );
}
