import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { AssetLogo } from './AssetLogo';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

interface HomeViewProps {
  onAuthenticated: (payload: { token: string; user: AuthUser }) => void;
}

interface FloatingAsset {
  symbol: string;
  className: string;
  size: 'sm' | 'md' | 'lg';
  opacity: string;
  anim: string;
  delay: string;
}

const FLOATING_ASSETS: FloatingAsset[] = [
  { symbol: 'BTC', className: 'top-[10%] left-[8%] sm:left-[12%]', size: 'lg', opacity: 'opacity-[0.20]', anim: 'animate-float-a', delay: '0s' },
  { symbol: 'ETH', className: 'top-[16%] right-[8%] sm:right-[14%]', size: 'lg', opacity: 'opacity-[0.18]', anim: 'animate-float-b', delay: '1.2s' },
  { symbol: 'SOL', className: 'top-[48%] left-[5%] sm:left-[9%]', size: 'md', opacity: 'opacity-[0.17]', anim: 'animate-float-c', delay: '0.6s' },
  { symbol: 'ZIL', className: 'top-[44%] right-[5%] sm:right-[10%]', size: 'md', opacity: 'opacity-[0.18]', anim: 'animate-float-a', delay: '2.1s' },
  { symbol: 'ARB', className: 'bottom-[14%] left-[11%] sm:left-[17%]', size: 'md', opacity: 'opacity-[0.15]', anim: 'animate-float-b', delay: '0.9s' },
  { symbol: 'AVAX', className: 'bottom-[18%] right-[10%] sm:right-[16%]', size: 'md', opacity: 'opacity-[0.16]', anim: 'animate-float-c', delay: '1.8s' },
  { symbol: 'NEAR', className: 'top-[28%] left-[21%] hidden lg:flex', size: 'sm', opacity: 'opacity-[0.13]', anim: 'animate-float-b', delay: '2.5s' },
  { symbol: 'LINK', className: 'top-[30%] right-[22%] hidden lg:flex', size: 'sm', opacity: 'opacity-[0.13]', anim: 'animate-float-a', delay: '1.5s' },
  { symbol: 'TON', className: 'bottom-[32%] left-[22%] hidden xl:flex', size: 'sm', opacity: 'opacity-[0.12]', anim: 'animate-float-c', delay: '3s' },
  { symbol: 'SUI', className: 'bottom-[30%] right-[23%] hidden xl:flex', size: 'sm', opacity: 'opacity-[0.12]', anim: 'animate-float-b', delay: '0.3s' },
];

const FLOATING_TICKS = [
  { label: 'BTC/USDT +0,48%', className: 'top-[22%] left-[14%] hidden xl:block', anim: 'animate-float-c', delay: '0.4s' },
  { label: 'SOL/USDT +1,92%', className: 'top-[20%] right-[14%] hidden xl:block', anim: 'animate-float-a', delay: '1.6s' },
  { label: 'ZIL/USDT +12,4%', className: 'bottom-[15%] left-[15%] hidden xl:block', anim: 'animate-float-b', delay: '2.2s' },
  { label: 'ETH/USDT +0,87%', className: 'bottom-[17%] right-[15%] hidden xl:block', anim: 'animate-float-a', delay: '1s' },
];

function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(48, Math.max(24, Math.floor((width * height) / 28000)));
    const particles = Array.from({ length: count }, (_, idx) => {
      const orange = idx % 3 !== 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -0.12 - Math.random() * 0.24,
        r: orange ? 1.2 + Math.random() * 1.9 : 0.9 + Math.random() * 1.3,
        alpha: orange ? 0.22 + Math.random() * 0.42 : 0.14 + Math.random() * 0.25,
        color: orange ? '255, 126, 29' : '245, 245, 250',
      };
    });

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Ultra-faint constellation lines between close particles
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130) {
            const lineAlpha = (1 - dist / 130) * 0.085;
            ctx.strokeStyle = `rgba(255, 115, 0, ${lineAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -10) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
        }

        ctx.fillStyle = `rgba(${p.color}, ${p.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}

export function HomeView({ onAuthenticated }: HomeViewProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Digite um e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? { name: name.trim(), email: trimmedEmail, password }
          : { email: trimmedEmail, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.error ?? 'Não foi possível concluir o acesso. Tente novamente.');
        return;
      }

      onAuthenticated({ token: data.token, user: data.user });
    } catch {
      setError('Sem conexão com o servidor no momento.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 py-10 bg-[#06060A]">
      {/* Soft ambient radial neon glows (zero blur-3xl GPU stall) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 50% 30%, rgba(255, 115, 0, 0.16), transparent 68%), radial-gradient(ellipse 40% 35% at 50% 82%, rgba(255, 107, 0, 0.08), transparent 72%)',
        }}
      />

      {/* Live drifting particles */}
      <ParticleField />

      {/* Subtle floating translucent geometric orbits */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center"
      >
        <div className="w-[520px] h-[520px] sm:w-[680px] sm:h-[680px] rounded-full border border-[#FF7300]/[0.06]" />
        <div className="absolute w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] rounded-full border border-white/[0.035]" />
      </div>

      {/* Floating translucent crypto asset emblems */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {FLOATING_ASSETS.map((item) => (
          <div
            key={item.symbol}
            className={`absolute ${item.className} ${item.opacity} ${item.anim}`}
            style={{ animationDelay: item.delay }}
          >
            <AssetLogo symbol={item.symbol} size={item.size} />
          </div>
        ))}

        {FLOATING_TICKS.map((tick) => (
          <div
            key={tick.label}
            className={`absolute ${tick.className} ${tick.anim} select-none text-[11px] font-medium tabular-nums text-[#FF943D]/30 border border-[#FF7300]/12 bg-[#0B0B12]/40 px-3 py-1 rounded-full`}
            style={{ animationDelay: tick.delay }}
          >
            {tick.label}
          </div>
        ))}
      </div>

      {/* 100% Centered Minimalist Hero + Simple Auth Card */}
      <main className="relative z-10 w-full max-w-[400px] flex flex-col items-center text-center gap-6">
        {/* Centered Hero Logo */}
        <div className="flex flex-col items-center gap-3.5">
          <div className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl border border-[#FF7E1D]/45 animate-pulse-ring"
            />
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-[#17120E] to-[#0C0A09] border border-[#FF7E1D]/50 flex items-center justify-center shadow-[0_0_28px_-6px_rgba(255,107,0,0.65)]">
              <Activity className="w-8 h-8 text-[#FF8524] neon-logo-glow" />
            </div>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F5FA]">
              ARB<span className="neon-text-orange">PULSE</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1B5] mt-1.5 max-w-[300px] mx-auto leading-relaxed">
              Arbitragem de criptomoedas em tempo real com auditoria de liquidez.
            </p>
          </div>
        </div>

        {/* Minimalist Auth Card */}
        <section
          aria-label="Acesso à plataforma"
          className="relative w-full rounded-2xl p-6 border border-[#232336] bg-[#0B0B12]/88 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          {/* Delicate neon orange top hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,126,29,0.85) 50%, transparent 100%)',
            }}
          />

          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Tipo de acesso"
            className="grid grid-cols-2 bg-[#07070C] border border-[#1E1E2E] rounded-xl p-1 mb-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'cyber-btn-neon'
                  : 'text-[#A1A1B5] hover:text-[#F5F5FA]'
              }`}
            >
              Criar conta
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'cyber-btn-neon'
                  : 'text-[#A1A1B5] hover:text-[#F5F5FA]'
              }`}
            >
              Entrar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
            {mode === 'register' && (
              <div className="flex flex-col gap-1">
                <label htmlFor="auth-name" className="text-[11px] font-medium text-[#A1A1B5] text-center">
                  Nome
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#6E6E85] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    placeholder="Seu nome"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="cyber-input w-full rounded-xl py-2.5 pl-10 pr-10 text-sm text-center placeholder-[#5C5C72]"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="auth-email" className="text-[11px] font-medium text-[#A1A1B5] text-center">
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6E6E85] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  maxLength={120}
                  placeholder="voce@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="cyber-input w-full rounded-xl py-2.5 pl-10 pr-10 text-sm text-center placeholder-[#5C5C72]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="auth-password" className="text-[11px] font-medium text-[#A1A1B5] text-center">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6E6E85] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  maxLength={128}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="cyber-input w-full rounded-xl py-2.5 pl-10 pr-10 text-sm text-center placeholder-[#5C5C72]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E6E85] hover:text-[#F5F5FA] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#1D0D13] border border-[#FF4D6A]/45 px-3 py-2 text-xs text-[#FF9BAE] text-center"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1.5 w-full cyber-btn-neon rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Processando...'
                  : mode === 'register'
                    ? 'Criar conta e entrar'
                    : 'Entrar no painel'}
              </span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </section>

        <p className="text-[11px] text-[#8A8AA0] mt-1">
          13 corretoras monitoradas · Acesso protegido no servidor
        </p>
      </main>
    </div>
  );
}
