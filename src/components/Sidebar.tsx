"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/AppContext";
import { CAREERS, isDynamicStickerSrc, type StickerOption } from "@/lib/types";
import {
  IconBoard,
  IconBook,
  IconCalendar,
  IconChart,
  IconLogout,
  IconPlanner,
  IconSettings,
} from "./doodles";

const ACADEMIC_NAV = [
  { href: "/", label: "Pensum", shortLabel: "Pensum", icon: IconBoard },
  { href: "/materias", label: "Mis materias", shortLabel: "Materias", icon: IconBook },
  { href: "/estadisticas", label: "Estadísticas", shortLabel: "Stats", icon: IconChart },
  { href: "/calendario", label: "Calendario", shortLabel: "Horario", icon: IconCalendar },
  { href: "/planificador", label: "Planificador", shortLabel: "Plan", icon: IconPlanner },
];
const SETTINGS_NAV = { href: "/ajustes", label: "Ajustes", shortLabel: "Ajustes", icon: IconSettings };
const NAV = [...ACADEMIC_NAV, SETTINGS_NAV];
const FOLIA_DESKTOP_NAV = ACADEMIC_NAV.filter((item) => item.href !== "/estadisticas");

function DesktopNavLink({ item, pathname }: { item: (typeof NAV)[number]; pathname: string }) {
  const { href, label, icon: Icon } = item;
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={[
        "sidebar-nav-link flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 font-display text-sm font-semibold transition",
        active
          ? "border-ink bg-cobalt text-cream shadow-hard-sm"
          : "border-transparent text-ink/70 hover:border-ink/30 hover:bg-[color:var(--color-paper-deep)]",
      ].join(" ")}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {label}
    </Link>
  );
}

function ProgressCard({ sticker, pct, completedCredits, totalCredits, active }: {
  sticker: StickerOption;
  pct: number;
  completedCredits: number;
  totalCredits: number;
  active: boolean;
}) {
  return (
    <Link
      href="/estadisticas"
      aria-current={active ? "page" : undefined}
      title="Ver estadísticas"
      className={`block rounded-2xl p-3 text-[#153626] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d6bc79] ${active ? "bg-[#e4ecd7] ring-2 ring-[#98b088]" : "bg-[#f4eddb] hover:bg-[#fff4df]"}`}
    >
      <div className="flex items-center gap-2.5">
        <div className="relative size-[72px] shrink-0 rounded-xl bg-[#e4e9d5]">
          <Image
            src={sticker.src}
            alt=""
            fill
            sizes="72px"
            unoptimized={isDynamicStickerSrc(sticker.src)}
            className="object-contain p-1"
          />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center justify-between gap-1">
            <p className="text-sm font-extrabold">Tu avance</p>
            <span aria-hidden="true" className="text-sm font-bold text-[#427653]">↗</span>
          </div>
          <p className="mt-1 text-xs font-semibold text-[#5b6d52]">Sigue a tu ritmo</p>
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#5f705b]">{completedCredits} / {totalCredits} créditos</span>
        <span className="text-sm font-extrabold tabular-nums">{pct}%</span>
      </div>
      <div role="progressbar" aria-label="Avance del pensum" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#d8ddc5]">
        <div className="h-full rounded-full bg-[#427653]" style={{ width: `${pct}%` }} />
      </div>
    </Link>
  );
}

function ClassicProgressCard({ sticker, pct, completedCredits, totalCredits, active }: {
  sticker: StickerOption;
  pct: number;
  completedCredits: number;
  totalCredits: number;
  active: boolean;
}) {
  return (
    <Link
      href="/estadisticas"
      aria-current={active ? "page" : undefined}
      title="Ver estadísticas"
      className={`block rounded-2xl border border-[#dfd1b0] p-3 text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt ${active ? "bg-paper-deep ring-2 ring-cobalt/40" : "bg-paper-deep/85 hover:bg-paper-deep"}`}
    >
      <div className="flex items-center gap-2.5">
        <div className="relative size-[72px] shrink-0 rounded-xl bg-cream">
          <Image
            src={sticker.src}
            alt=""
            fill
            sizes="72px"
            unoptimized={isDynamicStickerSrc(sticker.src)}
            className="object-contain p-1"
          />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center justify-between gap-1">
            <p className="font-display text-sm font-extrabold text-ink">Tu avance</p>
            <span aria-hidden="true" className="text-sm font-bold text-cobalt">↗</span>
          </div>
          <p className="mt-1 text-xs font-semibold text-ink/60">Sigue a tu ritmo</p>
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold text-ink/65">{completedCredits} / {totalCredits} créditos</span>
        <span className="font-display text-sm font-extrabold tabular-nums text-ink">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Avance del pensum"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cream"
      >
        <div
          className="h-full rounded-full bg-grass transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </Link>
  );
}

function ClassicBrand({ career, compact = false }: { career: string; compact?: boolean }) {
  return (
    <div className={compact ? "text-ink" : "text-ink lg:text-center"}>
      <Image
        src="/folia-wordmark-dark.png"
        alt="Folia"
        width={448}
        height={208}
        unoptimized
        className={compact ? "block h-auto w-20 object-contain" : "block h-auto w-24 object-contain lg:mx-auto lg:w-[116px]"}
      />
      <p className={compact ? "mt-0.5 text-[11px] font-semibold leading-tight text-ink/65" : "mt-1 text-[11px] font-semibold leading-tight text-ink/65 lg:text-xs"}>
        {career}
      </p>
    </div>
  );
}

function FoliaBrand({ career }: { career: string }) {
  return (
    <div className="text-[#faf4e5] lg:text-center">
      <Image
        src="/folia-logo.png"
        alt="Folia"
        width={448}
        height={208}
        unoptimized
        className="folia-logo -ml-1.5 block h-auto w-24 lg:mx-auto lg:w-[120px]"
      />
      <p className="mt-1 text-[11px] font-semibold leading-tight text-[#c3d4c0] lg:text-xs">{career}</p>
    </div>
  );
}

function IconSidebarToggle({ collapsed }: { collapsed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-4.5" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
      <path d="M9 4v16" stroke="currentColor" strokeWidth="1.9" />
      {collapsed ? (
        <path d="M13.5 9.5 16 12l-2.5 2.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M15.5 9.5 13 12l2.5 2.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { user, designVersion, sidebarOpen, toggleSidebar, progressSticker, pct, completedCredits, totalCredits, logout } = useApp();
  const isFolia = designVersion === "folia";
  const isStatistics = pathname.startsWith("/estadisticas");
  const careerLabel = CAREERS.find((c) => c.value === user.career)?.label ?? user.career;
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("");

  return (
    <>
      {/* botón flotante para volver a mostrar la barra lateral en escritorio */}
      {!sidebarOpen && (
        <button
          type="button"
          onClick={toggleSidebar}
          title="Mostrar barra lateral"
          aria-label="Mostrar barra lateral"
          aria-expanded={false}
          className={
            isFolia
              ? "fixed left-3 top-4 z-40 hidden size-10 items-center justify-center rounded-xl border border-[#315741] bg-[#0b2f1d] text-[#faf4e5] shadow-md transition-colors hover:bg-[#1b4932] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d6bc79] lg:inline-flex"
              : "fixed left-3 top-4 z-40 hidden size-10 items-center justify-center rounded-xl border border-[#d9caa8] bg-cream text-ink shadow-md transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt lg:inline-flex"
          }
        >
          <IconSidebarToggle collapsed />
        </button>
      )}

      {/* barra lateral en escritorio */}
      {sidebarOpen && (
      <aside className={`${isFolia ? "folia-sidebar border-r-[3px] border-ink bg-cream" : "classic-sidebar"} sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto lg:flex`}>
        <div className={`relative ${isFolia ? "sidebar-brand border-b-2 border-dashed border-ink/30 px-5 py-5" : "mx-4 border-b border-[#dfd1b0] px-1 pb-4 pt-5"}`}>
          <button
            type="button"
            onClick={toggleSidebar}
            title="Ocultar barra lateral"
            aria-label="Ocultar barra lateral"
            aria-expanded={true}
            className={
              isFolia
                ? "absolute -right-1 top-3 flex size-8 items-center justify-center rounded-lg text-[#c3d4c0] transition-colors hover:bg-[#1b4932] hover:text-[#faf4e5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d6bc79]"
                : "absolute -right-1 top-3 flex size-8 items-center justify-center rounded-lg text-ink/55 transition-colors hover:bg-paper-deep hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            }
          >
            <IconSidebarToggle collapsed={false} />
          </button>
          {isFolia ? <FoliaBrand career={careerLabel} /> : <ClassicBrand career={careerLabel} />}
        </div>

        <nav aria-label="Navegación principal" className="flex shrink-0 flex-col gap-1 px-4 py-4">
          {FOLIA_DESKTOP_NAV.map((item) => (
            <DesktopNavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>

        <div className="flex min-h-fit flex-1 flex-col justify-center px-4 py-5">
          {isFolia ? (
            <ProgressCard sticker={progressSticker} pct={pct} completedCredits={completedCredits} totalCredits={totalCredits} active={isStatistics} />
          ) : (
            <ClassicProgressCard sticker={progressSticker} pct={pct} completedCredits={completedCredits} totalCredits={totalCredits} active={isStatistics} />
          )}
        </div>

        <div className={isFolia ? "sidebar-footer shrink-0 border-t-2 border-dashed border-ink/30 px-3 py-4" : "mx-4 shrink-0 border-t border-[#dfd1b0] pb-4 pt-3"}>
          <nav aria-label="Preferencias" className="mb-3">
            <DesktopNavLink item={SETTINGS_NAV} pathname={pathname} />
          </nav>
          {isFolia ? (
            <>
              <div className="sidebar-account mb-2 rounded-xl border-2 border-ink bg-[color:var(--color-paper-deep)] px-3 py-2">
                <span aria-hidden={!user.avatarUrl} className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#dbe6d1] text-xs font-extrabold text-[#194d31]">
                  {user.avatarUrl ? (
                    <Image src={user.avatarUrl} alt="" fill sizes="36px" unoptimized className="object-cover" />
                  ) : (
                    initials
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p title={user.name} className="sidebar-account-name truncate text-xs font-bold text-ink">{user.name}</p>
                  <p title={user.email} className="sidebar-account-email truncate text-[11px] font-semibold text-ink/50">{user.email}</p>
                </div>
              </div>
              <button
                onClick={logout}
                className="sidebar-logout flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 font-display text-sm font-bold text-ink shadow-hard-sm transition hover:-translate-y-0.5"
              >
                <IconLogout className="h-4 w-4" />
                Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-[#dfd1b0] bg-paper-deep/75 px-2.5 py-2">
                <span aria-hidden={!user.avatarUrl} className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-tangerine text-xs font-extrabold text-ink">
                  {user.avatarUrl ? (
                    <Image src={user.avatarUrl} alt="" fill sizes="36px" unoptimized className="object-cover" />
                  ) : (
                    initials
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p title={user.name} className="text-xs font-bold leading-snug text-ink break-words">{user.name}</p>
                  <p title={user.email} className="mt-0.5 truncate text-[11px] font-semibold text-ink/55">{user.email}</p>
                </div>
              </div>
              <button
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 font-display text-sm font-bold text-ink/70 transition hover:bg-paper-deep hover:text-ink"
              >
                <IconLogout className="h-4 w-4" />
                Cerrar sesión
              </button>
            </>
          )}
        </div>
      </aside>
      )}

      {/* barra superior en móvil/tablet: solo carrera + salir */}
      <header className="sidebar-mobile-bar sticky top-0 z-30 border-b-[3px] border-ink bg-cream/95 shadow-hard-sm backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          {isFolia ? <FoliaBrand career={careerLabel} /> : <ClassicBrand career={careerLabel} compact />}
          <button
            onClick={logout}
            className={isFolia
              ? "sidebar-logout flex items-center gap-1.5 rounded-full border-2 border-ink bg-[color:var(--color-paper-deep)] px-3 py-1.5 text-xs font-bold text-ink shadow-hard-sm"
              : "flex items-center gap-1.5 rounded-full border border-[#dfd1b0] bg-paper-deep px-3 py-1.5 text-xs font-bold text-ink hover:bg-paper"}
          >
            <IconLogout className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      </header>

      {/* barra de navegación fija abajo en móvil/tablet */}
      <nav className="sidebar-mobile-bar fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t-[3px] border-ink bg-cream/95 shadow-hard backdrop-blur lg:hidden">
        {NAV.map(({ href, label, shortLabel, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className="sidebar-mobile-link flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-bold"
            >
              <span
                className={[
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 transition",
                  active
                    ? "border-ink bg-cobalt text-cream shadow-hard-sm"
                    : "border-transparent text-ink/50",
                ].join(" ")}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className={active ? "text-ink" : "text-ink/50"}>{shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
