import { useEffect, useRef } from "react";

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export function MeshCanvas({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const raf = useRef<number>(0);
  const pointer = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    let nodes: Node[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.max(28, Math.min(80, Math.floor((width * height) / 16000)));
      nodes = Array.from({ length: target }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: 1.2 + Math.random() * 1.4,
      }));
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };
    const onLeave = () => {
      pointer.current.active = false;
      pointer.current.x = -9999;
      pointer.current.y = -9999;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    const styles = getComputedStyle(document.documentElement);
    const readVar = (name: string) => styles.getPropertyValue(name).trim() || "white";
    const primary = readVar("--aurora-1");
    const secondary = readVar("--aurora-2");
    const mesh = readVar("--mesh");

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;
      }

      const px = pointer.current.x;
      const py = pointer.current.y;
      const linkDist = 140;
      const linkDistSq = linkDist * linkDist;
      const cursorRadius = 220;

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > linkDistSq) continue;
          const t = 1 - Math.sqrt(distSq) / linkDist;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const cursorBoost =
            pointer.current.active
              ? Math.max(0, 1 - Math.hypot(mx - px, my - py) / cursorRadius)
              : 0;
          const alpha = Math.min(0.65, t * 0.35 + cursorBoost * 0.5);
          ctx.strokeStyle = mixedColor(primary, secondary, t, alpha);
          ctx.lineWidth = 0.6 + cursorBoost * 1.6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      for (const n of nodes) {
        const dx = n.x - px;
        const dy = n.y - py;
        const cursorBoost =
          pointer.current.active
            ? Math.max(0, 1 - Math.hypot(dx, dy) / cursorRadius)
            : 0;
        const radius = n.r + cursorBoost * 2.6;
        const glowAlpha = 0.18 + cursorBoost * 0.5;
        ctx.beginPath();
        ctx.arc(n.x, n.y, radius * 3, 0, Math.PI * 2);
        ctx.fillStyle = colorWithAlpha(mesh, glowAlpha);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = colorWithAlpha(primary, 0.9);
        ctx.fill();
      }

      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf.current);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden />;
}

function colorWithAlpha(oklch: string, alpha: number): string {
  return `color-mix(in oklch, ${oklch} ${Math.round(alpha * 100)}%, transparent)`;
}

function mixedColor(a: string, b: string, t: number, alpha: number): string {
  const mix = `color-mix(in oklch, ${a} ${Math.round((1 - t) * 100)}%, ${b})`;
  return `color-mix(in oklch, ${mix} ${Math.round(alpha * 100)}%, transparent)`;
}
