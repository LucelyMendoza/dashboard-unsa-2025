import React from 'react';
import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import type { UserSession } from '@/types/dashboard';
import { ROLE_LABELS } from '@/lib/session';

export default function TopBar({
  session,
  onLogout,
  adminAction,
  mobileFilters,
  mobileOpen,
  onToggleMobile,
}: {
  session: UserSession;
  onLogout: () => void;
  adminAction?: React.ReactNode;
  mobileFilters?: React.ReactNode;
  mobileOpen: boolean;
  onToggleMobile: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onToggleMobile}
        className="mobile-menu-trigger md:hidden fixed top-4 left-4 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-white shadow-lg"
        aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={mobileOpen}
        aria-controls="mobile-menu"
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        <span className="text-xs font-semibold">{mobileOpen ? 'Cerrar' : 'Menú'}</span>
      </button>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Cerrar menú lateral"
          onClick={onToggleMobile}
          className="md:hidden fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px]"
        />
      )}

      <aside
        id="mobile-menu"
        aria-label="Menú y filtros del tablero"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        className={[
          'fixed md:hidden inset-y-0 left-0 z-50 h-full w-[90vw] max-w-sm',
          'transform transition-transform duration-300 ease-out',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        <div className="flex h-full flex-col overflow-hidden rounded-r-3xl border-r border-[var(--linea)] bg-[var(--papel)] shadow-2xl">
          <div className="flex items-center justify-between bg-[var(--granate-oscuro)] px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-[var(--dorado)]"><GraduationCap size={21} /></span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--dorado)]">Menú institucional</p>
                <p className="text-sm font-semibold">Tablero de Pregrado</p>
              </div>
            </div>
            <button type="button" onClick={onToggleMobile} className="grid h-10 w-10 place-items-center rounded-xl bg-white/10" aria-label="Cerrar menú lateral"><X size={18} /></button>
          </div>

          <div className="border-b border-white/10 bg-gradient-to-br from-[var(--granate-oscuro)] to-[var(--granate)] px-5 pb-5 text-white">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/70">Universidad Nacional de San Agustín de Arequipa</p>
            <h1 className="mt-1 text-lg font-bold tracking-tight">Tablero de Control - Pregrado</h1>
            <p className="mt-1 text-xs text-white/75">Rendimiento académico y seguimiento institucional</p>
            <p className="mt-3 text-[10px] font-semibold text-[var(--dorado)]">Elaborado por: Dirección de Servicios Académicos (DSA)</p>
            <div className="mt-4 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs">
              <p className="font-semibold">{session.name}</p>
              <p className="font-semibold text-[var(--dorado)]">{ROLE_LABELS[session.role]}</p>
              {session.facultad && <p className="mt-1 text-white/75">{session.facultad}</p>}
              {session.escuela && <p className="text-white/75">{session.escuela}</p>}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="mb-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--texto-sec)]">Filtros</p>
              <p className="text-xs font-semibold text-[var(--texto)]">Desliza y ajusta el tablero</p>
            </div>
            {mobileFilters}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--linea)] bg-[var(--crema)] px-4 py-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--texto-sec)]">Panel institucional · acceso restringido</span>
            <div className="flex shrink-0 items-center gap-2">
              {adminAction}
              <button type="button" onClick={onLogout} className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--granate)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--granate-oscuro)]">
                <LogOut size={14} /> Salir
              </button>
            </div>
          </div>
        </div>
      </aside>

      <header className="dashboard-header hidden overflow-hidden rounded-3xl border bg-white shadow-sm md:block" style={{ borderColor: 'var(--linea)' }}>
        <div className="flex flex-col gap-5 px-6 py-5 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--granate-oscuro)] to-[var(--granate)] text-[var(--dorado)] shadow-lg shadow-rose-950/10">
              <GraduationCap size={28} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--granate)]">Universidad Nacional de San Agustín de Arequipa</p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight text-[var(--ink)] lg:text-2xl">Tablero de Control - Pregrado</h1>
              <p className="mt-0.5 text-xs text-[var(--texto-sec)]">Rendimiento académico y seguimiento institucional</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:justify-end">
            <div className="min-w-48 rounded-2xl border border-[var(--linea)] bg-[var(--crema)] px-4 py-2.5">
              <p className="text-sm font-bold text-[var(--ink)]">{session.name}</p>
              <p className="text-[11px] font-semibold text-[var(--granate)]">{ROLE_LABELS[session.role]}</p>
              {(session.facultad || session.escuela) && <p className="mt-0.5 max-w-64 truncate text-[10px] text-[var(--texto-sec)]">{[session.facultad, session.escuela].filter(Boolean).join(' · ')}</p>}
            </div>
            {adminAction}
            <button type="button" onClick={onLogout} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--granate)] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[var(--granate-oscuro)]">
              <LogOut size={15} /> Salir
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--linea)] bg-[var(--crema)] px-6 py-2.5 text-[10px] sm:px-8">
          <span className="font-semibold uppercase tracking-[0.12em] text-[var(--texto-sec)]">Panel institucional · acceso restringido</span>
          <span className="font-semibold text-[var(--granate)]">Elaborado por: Dirección de Servicios Académicos (DSA)</span>
        </div>
      </header>
    </>
  );
}
