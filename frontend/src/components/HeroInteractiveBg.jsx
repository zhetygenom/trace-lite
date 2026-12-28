import { useEffect, useRef, useState } from "react";

const CODE_TOKENS = [
  { id: "c1", text: "score >= 70 // high_risk", x: 7, y: 16, depth: 18 },
  { id: "c2", text: "pass_through: 0.94 (29m)", x: 76, y: 14, depth: 24 },
  { id: "c3", text: "ACC0223 → ACC0137", x: 11, y: 46, depth: 14 },
  { id: "c4", text: 'pattern: "diamond_split"', x: 78, y: 42, depth: 20 },
  { id: "c5", text: "p95: 309_030 ₸ · n < 3", x: 6, y: 76, depth: 22 },
  { id: "c6", text: "POST /api/v1/events/tx", x: 73, y: 74, depth: 16 },
  { id: "c7", text: "hop_depth: 2 · nodes: 6", x: 22, y: 88, depth: 12 },
  { id: "c8", text: "delta_t: +9m · ATM_out", x: 64, y: 88, depth: 20 },
];

export function HeroInteractiveBg() {
  const containerRef = useRef(null);
  const targetRef = useRef({ x: 50, y: 38, active: false });
  const currentRef = useRef({ x: 50, y: 38 });
  const [cursor, setCursor] = useState({ x: 50, y: 38, active: false });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return undefined;

    let rafId = null;

    const tick = () => {
      const curr = currentRef.current;
      const tgt = targetRef.current;
      curr.x += (tgt.x - curr.x) * 0.12;
      curr.y += (tgt.y - curr.y) * 0.12;
      setCursor({ x: curr.x, y: curr.y, active: tgt.active });

      if (Math.abs(tgt.x - curr.x) > 0.05 || Math.abs(tgt.y - curr.y) > 0.05) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const handleMove = (e) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      const nx = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
      const ny = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
      targetRef.current = { x: nx, y: ny, active: true };
      startLoop();
    };

    const handleLeave = () => {
      targetRef.current = { ...targetRef.current, active: false };
      startLoop();
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerleave", handleLeave, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerleave", handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const dxNorm = (cursor.x - 50) / 50;
  const dyNorm = (cursor.y - 50) / 50;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Тонкая сетка точек */}
      <div className="absolute inset-0 opacity-60 dark:opacity-35 bg-[radial-gradient(#D6D3D1_1px,transparent_1px)] dark:bg-[radial-gradient(#27272A_1px,transparent_1px)] [background-size:24px_24px]" />

      {/* Мягкий прожектор за курсором */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: cursor.active ? 1 : 0.45,
          background: `radial-gradient(520px circle at ${cursor.x}% ${cursor.y}%, rgba(229, 72, 77, 0.11), transparent 65%)`,
        }}
      />

      {/* Плавающие фрагменты кода / телеметрии антифрода с параллаксом за курсором */}
      <div className="hidden md:block absolute inset-0">
        {CODE_TOKENS.map((tok, idx) => {
          const dist = Math.hypot(cursor.x - tok.x, cursor.y - tok.y);
          const proximity = cursor.active ? Math.max(0, 1 - dist / 34) : 0;
          const shiftX = dxNorm * tok.depth;
          const shiftY = dyNorm * tok.depth;

          return (
            <div
              key={tok.id}
              className="absolute font-mono text-[11px] px-2.5 py-1 rounded-md border backdrop-blur-[2px] transition-colors duration-300 animate-float-slow"
              style={{
                left: `${tok.x}%`,
                top: `${tok.y}%`,
                animationDelay: `${idx * 0.7}s`,
                transform: `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0) scale(${(1 + proximity * 0.06).toFixed(3)})`,
                opacity: 0.24 + proximity * 0.68,
                borderColor:
                  proximity > 0.25
                    ? "rgba(229, 72, 77, 0.45)"
                    : "rgba(161, 161, 170, 0.22)",
                backgroundColor:
                  proximity > 0.25
                    ? "rgba(229, 72, 77, 0.08)"
                    : "rgba(161, 161, 170, 0.04)",
              }}
            >
              <span className="text-[#57534E] dark:text-[#A1A1AA]">{tok.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
