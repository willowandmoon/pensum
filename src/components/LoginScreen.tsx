"use client";

import Image from "next/image";
import { useState } from "react";
import Dropdown from "@/components/Dropdown";
import { CAREERS, type DesignVersion, type User } from "@/lib/types";
import { Sparkle, Squiggle, Star } from "./doodles";
import Onboarding from "./Onboarding";

type Mode = "login" | "register";

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
        <path
          d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
      <path
        d="M3 3l18 18M10.6 10.6a2.5 2.5 0 0 0 3.4 3.4M6.5 6.8C4.1 8.5 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.9 0 3.6-.6 5-1.5M9.9 5.7A9.4 9.4 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a15.3 15.3 0 0 1-2.6 3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function LoginScreen({
  designVersion = "classic",
  onAuthenticated,
}: {
  designVersion?: DesignVersion;
  onAuthenticated: (user: User) => void;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [career, setCareer] = useState(CAREERS[0].value);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Tras registrarse (no al iniciar sesión), se muestra el onboarding antes
  // de entrar de lleno a la app.
  const [newUser, setNewUser] = useState<User | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "register" && name.trim().length < 2) {
      setError("Escribe tu nombre completo.");
      return;
    }
    if (!email.includes("@")) {
      setError("Escribe un correo válido.");
      return;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/login" : "/api/register";
      const body =
        mode === "login"
          ? { email, password }
          : { name, email, password, career };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error de servidor");
      if (mode === "register") {
        setNewUser(data.user);
      } else {
        onAuthenticated(data.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal.");
    } finally {
      setLoading(false);
    }
  }

  if (newUser) {
    return (
      <Onboarding name={newUser.name} onFinish={() => onAuthenticated(newUser)} />
    );
  }

  if (designVersion !== "folia") {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
        {/* Estrellas y destellos de las esquinas */}
        <Star className="pointer-events-none absolute left-6 top-8 h-8 w-8 text-tangerine sm:left-10 sm:top-10 sm:h-9 sm:w-9" />
        <Sparkle className="pointer-events-none absolute right-6 top-8 h-8 w-8 text-cobalt sm:right-10 sm:top-10 sm:h-9 sm:w-9" />
        <Sparkle className="pointer-events-none absolute bottom-8 left-6 h-8 w-8 text-bubblegum sm:bottom-10 sm:left-10 sm:h-9 sm:w-9" />
        <Star className="pointer-events-none absolute bottom-8 right-6 h-8 w-8 text-grass sm:bottom-10 sm:right-10 sm:h-9 sm:w-9" />

        <div className="relative w-full max-w-[392px]">
          {/* Pestañas de cuaderno arriba a la derecha */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-[18px] right-7 z-0 flex items-end gap-0.5"
          >
            <span className="h-6 w-9 -rotate-3 rounded-t-xl border-[2.5px] border-b-0 border-ink bg-cobalt" />
            <span className="h-6 w-9 rounded-t-xl border-[2.5px] border-b-0 border-ink bg-bubblegum" />
            <span className="h-[22px] w-9 rotate-3 rounded-t-xl border-[2.5px] border-b-0 border-ink bg-tangerine" />
          </div>

          {/* Garabato punteado a la izquierda */}
          <svg
            aria-hidden="true"
            viewBox="0 0 110 70"
            fill="none"
            className="pointer-events-none absolute -left-24 top-[39%] hidden h-16 w-24 text-ink sm:block"
          >
            <path
              d="M4 58 C26 56 54 44 58 24 C61 10 46 6 38 16 C31 26 42 42 64 42 C82 42 96 34 108 26"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="5 6"
            />
          </svg>

          {/* Libreta de espiral + destellos rosados + curva punteada a la derecha */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-[118px] top-[42%] hidden sm:block"
          >
            <svg viewBox="0 0 128 165" fill="none" className="h-[165px] w-32">
              {/* 3 rayitos rosados arriba */}
              <path
                d="M84 22 L90 6 M95 27 L107 15 M101 38 L116 34"
                stroke="#f06aa0"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              {/* Libreta inclinada sobresaliendo al lado derecho */}
              <g transform="translate(8 34) rotate(11)">
                <rect
                  x="0"
                  y="6"
                  width="70"
                  height="74"
                  rx="9"
                  fill="#fffaf0"
                  stroke="#1a1a1a"
                  strokeWidth="2.8"
                />
                {/* Espiral superior */}
                <path
                  d="M15 10 C15 0 24 0 24 10 M33 10 C33 0 42 0 42 10 M51 10 C51 0 60 0 60 10"
                  stroke="#1a1a1a"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="19.5" cy="15" r="2.3" fill="#1a1a1a" />
                <circle cx="37.5" cy="15" r="2.3" fill="#1a1a1a" />
                <circle cx="55.5" cy="15" r="2.3" fill="#1a1a1a" />
                {/* Líneas de la hoja */}
                <path
                  d="M13 32 H57 M13 46 H55 M13 60 H45"
                  stroke="#1a1a1a"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </g>
              {/* Curva punteada inferior */}
              <path
                d="M8 148 C48 146 82 132 108 104"
                stroke="#1a1a1a"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="5 6"
              />
            </svg>
          </div>

          {/* Tarjeta principal scrapbook */}
          <div className="relative z-10 rounded-[28px] border-[3px] border-ink bg-cream px-7 py-8 shadow-hard-lg sm:px-8">
            {/* Estrellas superpuestas en esquinas de la tarjeta */}
            <Star className="pointer-events-none absolute -left-4 -top-4 h-9 w-9 -rotate-12 text-tangerine" />
            <Star className="pointer-events-none absolute -bottom-4 -right-4 h-9 w-9 rotate-12 text-bubblegum" />

            {/* Encabezado de marca Folia */}
            <div className="mb-6 text-center">
              <div className="relative mx-auto mb-2.5 inline-flex">
                {/* 3 rayitos naranjas a la izquierda del ícono */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 42 40"
                  fill="none"
                  className="pointer-events-none absolute -left-11 -top-1 h-9 w-10"
                >
                  <path
                    d="M32 16 L28 4 M24 22 L12 12 M20 30 L6 26"
                    stroke="#f58231"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                </svg>

                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl border-[2.5px] border-ink shadow-hard-sm"
                  style={{ background: "var(--color-tangerine)" }}
                >
                  <Image
                    src="/folia-mark-dark.png"
                    alt=""
                    width={46}
                    height={46}
                    unoptimized
                    loading="eager"
                    className="h-11 w-11 object-contain"
                  />
                </div>
              </div>

              <div className="flex justify-center">
                <Image
                  src="/folia-wordmark-dark.png"
                  alt="Folia"
                  width={220}
                  height={102}
                  unoptimized
                  loading="eager"
                  className="h-auto w-32 object-contain"
                />
              </div>
              <h1 className="sr-only">Folia</h1>
              <Squiggle className="mx-auto mt-1 h-2.5 w-28 text-bubblegum" />
              <p className="mt-2.5 text-sm font-semibold text-ink/80">
                Lleva el control de tu carrera
              </p>
            </div>

            <div className="mb-5 flex rounded-full border-[2.5px] border-ink bg-[color:var(--color-paper-deep)] p-1">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`flex-1 rounded-full py-2 font-display text-sm font-bold transition ${
                  mode === "login"
                    ? "border-2 border-ink bg-cobalt text-cream shadow-hard-sm"
                    : "text-ink/75 hover:text-ink"
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`flex-1 rounded-full py-2 font-display text-sm font-bold transition ${
                  mode === "register"
                    ? "border-2 border-ink bg-cobalt text-cream shadow-hard-sm"
                    : "text-ink/75 hover:text-ink"
                }`}
              >
                Crear cuenta
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "register" && (
                <input
                  autoFocus
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre completo"
                  className="w-full rounded-2xl border-[2.5px] border-ink bg-cream px-4 py-3 font-semibold text-ink placeholder-ink/50 outline-none focus:bg-white"
                />
              )}
              <input
                type="email"
                autoFocus={mode === "login"}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Correo electrónico"
                className="w-full rounded-2xl border-[2.5px] border-ink bg-cream px-4 py-3 font-semibold text-ink placeholder-ink/50 outline-none focus:bg-white"
              />
              <input
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña"
                className="w-full rounded-2xl border-[2.5px] border-ink bg-cream px-4 py-3 font-semibold text-ink placeholder-ink/50 outline-none focus:bg-white"
              />
              {mode === "register" && (
                <div>
                  <Dropdown
                    label="Carrera"
                    search="Buscar carrera o institución"
                    value={career}
                    onChange={setCareer}
                    options={CAREERS.map((c) => ({
                      value: c.value,
                      label: `${c.label} — ${c.institution}`,
                    }))}
                  />
                  <p className="mt-1 text-xs font-semibold text-ink/50">
                    Universidad:{" "}
                    <span className="font-bold text-ink/70">
                      {CAREERS.find((c) => c.value === career)?.institution}
                    </span>
                  </p>
                </div>
              )}
              {error && (
                <p
                  role="alert"
                  className="rounded-xl border-2 border-tomato bg-tomato/10 px-3 py-2 text-sm font-semibold text-tomato"
                >
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full rounded-full border-[2.5px] border-ink bg-grass py-3.5 font-display text-base font-bold text-cream shadow-hard transition hover:-translate-y-0.5 hover:shadow-hard-lg disabled:opacity-50"
              >
                {loading
                  ? "Un momento..."
                  : mode === "login"
                    ? "Entrar"
                    : "Crear cuenta"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-[#5f7968] bg-[#faf5eb] px-4 py-3 text-[15px] font-medium text-[#113824] placeholder:text-[#5c7265] outline-none transition-all focus:border-[#113c26] focus:bg-[#fffdf8] focus:ring-2 focus:ring-[#113c26]/15";

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#faf5eb] lg:flex-row">
      {/* Panel izquierdo: identidad Folia con curva orgánica */}
      <aside className="relative flex flex-col items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#113c26_0%,#0c301e_100%)] px-8 py-12 text-[#f6f1e4] lg:w-[47%] lg:px-14 lg:py-16">
        {/* Formas botánicas sutiles de fondo */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 800"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path
            d="M-40,260 C20,120 130,30 280,-30 L140,-40 C40,40 -20,130 -60,240 Z"
            fill="#ffffff"
            fillOpacity="0.065"
          />
          <path
            d="M180,840 C260,690 410,600 620,565 L620,655 C445,685 335,755 275,850 Z"
            fill="#ffffff"
            fillOpacity="0.065"
          />
        </svg>

        {/* Curva orgánica divisoria hacia el panel crema en escritorio */}
        <svg
          aria-hidden="true"
          viewBox="0 0 90 900"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-16 lg:block xl:w-20"
        >
          <path d="M90,0 L90,900 L48,900 Q2,450 42,0 Z" fill="#faf5eb" />
        </svg>

        {/* Curva suave inferior en móvil/tablet */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 72"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-7 w-full lg:hidden"
        >
          <path d="M0,72 L1200,72 L1200,16 Q600,82 0,16 Z" fill="#faf5eb" />
        </svg>

        {/* Marca centrada */}
        <div className="relative z-10 flex max-w-md flex-col items-center text-center lg:pr-8">
          <div className="flex items-center justify-center gap-3.5 sm:gap-5">
            <Image
              src="/folia-mark-light.png"
              alt=""
              width={120}
              height={120}
              unoptimized
              loading="eager"
              className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20 xl:h-24 xl:w-24"
            />
            <Image
              src="/folia-wordmark-light.png"
              alt="Folia"
              width={448}
              height={208}
              unoptimized
              loading="eager"
              className="h-auto w-36 shrink-0 object-contain sm:w-44 xl:w-52"
            />
          </div>

          <p className="mt-5 font-serif text-2xl italic leading-snug tracking-tight text-[#f6f1e4] sm:text-[32px] xl:text-[36px]">
            Tu camino, a tu ritmo.
          </p>
          <p className="mt-2 text-sm font-medium text-[#d4e1d2] sm:text-base">
            Lleva el control de tu carrera.
          </p>
        </div>
      </aside>

      {/* Panel derecho: formulario */}
      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10 lg:px-14">
        <div className="w-full max-w-[420px]">
          <header className="mb-7 text-center">
            <h1 className="text-3xl font-extrabold tracking-tight text-[#103824] sm:text-[34px]">
              Bienvenido a Folia
            </h1>
            <p className="mt-2 text-sm font-medium text-[#2c4a39] sm:text-[15px]">
              Lleva el control de tu carrera.
            </p>
          </header>

          {/* Selector Iniciar sesión / Crear cuenta */}
          <div
            role="tablist"
            aria-label="Modo de acceso"
            className="mb-6 grid grid-cols-2 rounded-full border border-[#5f7968] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={`rounded-full py-2.5 text-sm transition-all ${
                mode === "login"
                  ? "bg-[#113c26] font-bold text-[#faf5eb] shadow-xs"
                  : "font-semibold text-[#234533] hover:text-[#113c26]"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
              className={`rounded-full py-2.5 text-sm transition-all ${
                mode === "register"
                  ? "bg-[#113c26] font-bold text-[#faf5eb] shadow-xs"
                  : "font-semibold text-[#234533] hover:text-[#113c26]"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label htmlFor="auth-name" className="sr-only">
                  Nombre completo
                </label>
                <input
                  id="auth-name"
                  autoFocus
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre completo"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="sr-only">
                Correo electrónico
              </label>
              <input
                id="auth-email"
                type="email"
                autoFocus={mode === "login"}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Correo electrónico"
                className={inputClass}
              />
            </div>

            <div className="relative">
              <label htmlFor="auth-password" className="sr-only">
                Contraseña
              </label>
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña"
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#456352] transition-colors hover:bg-[#e8eee4] hover:text-[#113c26]"
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>

            {mode === "register" && (
              <div>
                <Dropdown
                  variant="folia"
                  label="Carrera"
                  hideLabel
                  search="Buscar carrera o institución"
                  value={career}
                  onChange={setCareer}
                  options={CAREERS.map((c) => ({
                    value: c.value,
                    label: `${c.label} — ${c.institution}`,
                  }))}
                />
                <p className="mt-1.5 px-1 text-xs font-medium text-[#546e5e]">
                  Universidad:{" "}
                  <span className="font-bold text-[#2b4a38]">
                    {CAREERS.find((c) => c.value === career)?.institution}
                  </span>
                </p>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-[#d9a699] bg-[#f8e1d7] px-3.5 py-2.5 text-sm font-semibold text-[#8c3b2b]"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-full bg-[#113c26] py-3.5 text-[15px] font-bold text-[#faf5eb] transition-all hover:bg-[#194f33] active:scale-[0.99] disabled:opacity-50"
            >
              {loading
                ? "Un momento..."
                : mode === "login"
                  ? "Entrar"
                  : "Crear cuenta"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
