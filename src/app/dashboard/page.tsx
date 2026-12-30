'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { DashboardDataset, UserSession } from '@/types/dashboard';
import { getRoleScope } from '@/lib/session';
import { getAllowedTabs, canViewTab } from '@/lib/roles';
import type { DashboardTab } from '@/types/dashboard';
import { DEFAULT_FILTERS, FilterState, buildScorecard, filterAgg, groupBy, matchesSelection } from '@/lib/data-utils';
import { recomputeDerived } from '@/lib/recompute';
import { STATIC_DATASET_URL, STATIC_SUBJECTS_URL, STATIC_TEACHERS_URL } from '@/lib/generated-dataset';
import TopBar from '@/components/TopBar';
import FiltersBar from '@/components/FiltersBar';
import Tabs, { TabDef } from '@/components/Tabs';
import KpiGrid from '@/components/KpiGrid';
import TrendChart from '@/components/TrendChart';
import IndicatorCards from '@/components/IndicatorCards';
import SchoolScorecard from '@/components/SchoolScorecard';
import AdminUploadButton from '@/components/AdminUploadButton';
import CohortUploadButton from '@/components/CohortUploadButton';

const GroupedBarChart = dynamic(() => import('@/components/GroupedBarChart'));
const SchoolComparison = dynamic(() => import('@/components/SchoolComparison'));
const SubjectHeatmap = dynamic(() => import('@/components/SubjectHeatmap'));
const TeacherSearch = dynamic(() => import('@/components/TeacherSearch'));
const CohortDashboard = dynamic(() => import('@/components/CohortDashboard'));

interface DatasetDetailResponse {
  sa?: DashboardDataset['sa'];
  dc?: DashboardDataset['dc'];
  an?: string[];
  ac?: string[];
  dn?: string[];
}

function applyProgramFilter(dataset: DashboardDataset, facultades: string[], escuelas: string[], programa: string): DashboardDataset {
  if (
    facultades.length !== 1 ||
    facultades[0] !== 'CIENCIAS DE LA EDUCACIÓN' ||
    escuelas.length !== 1 ||
    programa === 'ALL'
  ) {
    return dataset;
  }

  const programIdx = dataset.pr.indexOf(programa);
  if (programIdx === -1) return dataset;

  const sa = dataset.sa.filter((row) => row[4] === programIdx);
  const dc = dataset.dc.filter((row) => row[5] === programIdx);
  return recomputeDerived({ ...dataset, sa, dc });
}

const TABS: TabDef<DashboardTab>[] = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'comparativas', label: 'Comparativas' },
  { key: 'escuelas', label: 'Escuelas' },
  { key: 'asignaturas', label: 'Asignaturas' },
  { key: 'docentes', label: 'Docentes' },
  { key: 'cohortes', label: 'Cohortes' },
];

const IDLE_WARNING_MS = 30 * 60 * 1000;
const IDLE_GRACE_MS = 5 * 60 * 1000;

export default function DashboardPage() {
  const router = useRouter();
  // Lazy init: lee la sesión una sola vez al montar (no requiere efecto).
  const [session, setSession] = useState<UserSession | null>(null);
  const [dataset, setDataset] = useState<DashboardDataset | null>(null);
  const [subjectRows, setSubjectRows] = useState<DashboardDataset['sa']>([]);
  const [teacherRows, setTeacherRows] = useState<DashboardDataset['dc']>([]);
  const [loadedDetails, setLoadedDetails] = useState<Partial<Record<'asignaturas' | 'docentes', boolean>>>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailRetry, setDetailRetry] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [datasetRetry, setDatasetRetry] = useState(0);
  // Arranca en la primera pestaña permitida para el rol (cada rol ve sólo las suyas).
  const [tab, setTab] = useState<DashboardTab>('resumen');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [subjectMetric, setSubjectMetric] = useState<'apr' | 'des' | 'ret' | 'abn'>('apr');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [idleWarningAt, setIdleWarningAt] = useState<number | null>(null);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState(IDLE_GRACE_MS / 1000);
  const lastActivityAt = useRef(0);
  const idleWarningAtRef = useRef<number | null>(null);

  // 1. Verificar sesión (guard). Sin sesión → login. Es navegación, no setState.
  useEffect(() => {
    let active = true;
    window.localStorage.removeItem('unsa_user_session');
    void fetch('/api/auth/session', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('No hay una sesión válida.');
        return response.json() as Promise<{ user: UserSession }>;
      })
      .then(({ user }) => {
        if (!active) return;
        setSession(user);
        setTab(getAllowedTabs(user.role)[0] ?? 'resumen');
        const roleScope = getRoleScope(user);
        setFilters({
          ...DEFAULT_FILTERS,
          facultad: roleScope.facultad === 'ALL' ? [] : [roleScope.facultad],
          escuela: roleScope.escuela === 'ALL' ? [] : [roleScope.escuela],
        });
      })
      .catch(() => { if (active) router.replace('/login'); });
    return () => { active = false; };
  }, [router]);

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/session', { method: 'DELETE', cache: 'no-store' });
    } catch {
      // Firebase is signed out below even if the session endpoint is unavailable.
    }
    try {
      const [{ signOut }, { firebaseAuth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase'),
      ]);
      await signOut(firebaseAuth);
    } catch {
      // Protected data endpoints still require a valid server session.
    }
    router.replace('/login');
  }, [router]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    const renewSession = async () => {
      try {
        const { firebaseAuth } = await import('@/lib/firebase');
        const firebaseUser = firebaseAuth.currentUser;
        if (!firebaseUser) throw new Error('La cuenta de Firebase ya no está autenticada.');
        const token = await firebaseUser.getIdToken(true);
        const response = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token },
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('La sesión ya no está autorizada.');
      } catch {
        if (!active) return;
        setSession(null);
        setDataset(null);
        setSubjectRows([]);
        setTeacherRows([]);
        try {
          const [{ firebaseAuth }, { signOut }] = await Promise.all([
            import('@/lib/firebase'),
            import('firebase/auth'),
          ]);
          await signOut(firebaseAuth);
        } catch { /* The server session expires on its own. */ }
        router.replace('/login');
      }
    };
    const timer = window.setInterval(() => { void renewSession(); }, 10 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [session, router]);

  useEffect(() => {
    if (!session) return;
    lastActivityAt.current = Date.now();
    let warningShown = false;
    let warningAt: number | null = null;
    const activityEvents: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    const recordActivity = () => {
      if (warningShown) return;
      lastActivityAt.current = Date.now();
    };
    activityEvents.forEach((eventName) => window.addEventListener(eventName, recordActivity, { passive: true }));

    const timer = window.setInterval(() => {
      const idleFor = Date.now() - lastActivityAt.current;
      if (idleFor >= IDLE_WARNING_MS && !warningShown) {
        warningShown = true;
        warningAt = Date.now();
        idleWarningAtRef.current = warningAt;
        setIdleWarningAt(warningAt);
      }
      if (warningShown) {
        if (idleWarningAtRef.current === null) {
          warningShown = false;
          warningAt = null;
          lastActivityAt.current = Date.now();
          return;
        }
        const remaining = Math.max(0, IDLE_GRACE_MS - (Date.now() - (warningAt ?? Date.now())));
        setIdleSecondsLeft(Math.ceil(remaining / 1000));
        if (warningAt && Date.now() - warningAt >= IDLE_GRACE_MS) void handleLogout();
      }
    }, 1000);
    return () => {
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, recordActivity));
      window.clearInterval(timer);
    };
  }, [handleLogout, session]);

  // El dataset precomputado se sirve como archivo estático desde Cloudflare.
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    let active = true;

    const loadDataset = async () => {
      setErrorMsg('');
      try {
        const res = await fetch(STATIC_DATASET_URL, { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) {
          const responseText = await res.text();
          let message = `El archivo de datos respondió con error ${res.status}.`;
          try {
            const body = JSON.parse(responseText) as { error?: string };
            if (body.error) message = body.error;
          } catch {
            if (responseText) message = `${message} ${responseText.slice(0, 300)}`;
          }
          if (active) setErrorMsg(`No se pudieron cargar los datos. ${message}`);
          return;
        }
        const data = (await res.json()) as DashboardDataset;
        if (active) {
          setDataset(data);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? `No se pudieron cargar los datos. ${err.message}`
              : 'No se pudieron cargar los datos. Comprueba tu conexión e inténtalo de nuevo.'
          );
        }
      }
    };

    void loadDataset();
    return () => {
      active = false;
      controller.abort();
    };
  }, [datasetRetry, session]);

  // Los archivos pesados de detalle se descargan al abrir su pestaña.
  useEffect(() => {
    const needsSubjectsForProgram = filters.programa !== 'ALL';
    const detailTab = needsSubjectsForProgram && !loadedDetails.asignaturas
      ? 'asignaturas'
      : tab === 'docentes'
        ? 'docentes'
        : 'asignaturas';
    if (
      !session || !dataset ||
      (tab !== 'asignaturas' && tab !== 'docentes' && !needsSubjectsForProgram) ||
      loadedDetails[detailTab]
    ) return;
    const controller = new AbortController();
    const url = detailTab === 'asignaturas' ? STATIC_SUBJECTS_URL : STATIC_TEACHERS_URL;
    let active = true;

    const loadDetails = async () => {
      setDetailLoading(true);
      setDetailError('');
      try {
        const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error(`El archivo respondió con error ${response.status}.`);
        const details = await response.json() as DatasetDetailResponse;
        if (!active) return;
        if (detailTab === 'asignaturas') {
          setSubjectRows(details.sa ?? []);
          setDataset((current) => current ? { ...current, an: details.an ?? [], ac: details.ac ?? [] } : current);
        } else {
          setTeacherRows(details.dc ?? []);
          setDataset((current) => current
            ? { ...current, an: details.an ?? current.an, ac: details.ac ?? current.ac, dn: details.dn ?? [] }
            : current);
        }
        setLoadedDetails((current) => ({ ...current, [detailTab]: true }));
      } catch (err) {
        if (controller.signal.aborted) return;
        if (active) setDetailError(err instanceof Error ? err.message : 'No se pudieron cargar los datos detallados.');
      } finally {
        if (active) setDetailLoading(false);
      }
    };

    void loadDetails();
    return () => {
      active = false;
      controller.abort();
    };
  }, [dataset, tab, loadedDetails, detailRetry, filters.programa, session]);

  const extendSession = async () => {
    try {
      const { firebaseAuth } = await import('@/lib/firebase');
      const firebaseUser = firebaseAuth.currentUser;
      if (!firebaseUser) throw new Error('La cuenta ya no está autenticada.');
      const token = await firebaseUser.getIdToken(true);
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('No se pudo extender la sesión.');
      lastActivityAt.current = Date.now();
      idleWarningAtRef.current = null;
      setIdleWarningAt(null);
    } catch {
      await handleLogout();
    }
  };

  const scope = session ? getRoleScope(session) : null;
  // Pestañas que este rol puede ver (las demás se ocultan de la barra).
  const visibleTabs = useMemo(
    () => (session ? TABS.filter((t) => canViewTab(session.role, t.key)) : TABS),
    [session]
  );
  // Defensa en profundidad: si por algún motivo la pestaña activa no está
  // permitida para el rol, no renderizamos su contenido.
  const currentTabAllowed = session ? canViewTab(session.role, tab) : false;

  const viewDataset = useMemo(() => {
    if (!dataset) return null;
    const withDetails = { ...dataset, sa: subjectRows, dc: teacherRows };
    return applyProgramFilter(withDetails, filters.facultad, filters.escuela, filters.programa);
  }, [dataset, subjectRows, teacherRows, filters.facultad, filters.escuela, filters.programa]);
  const filteredAgg = useMemo(
    () =>
      viewDataset
        ? filterAgg(viewDataset.ag, {
            facultad: filters.facultad,
            escuela: filters.escuela,
            anio: filters.anio,
            periodo: filters.periodo,
          })
        : [],
    [viewDataset, filters.facultad, filters.escuela, filters.anio, filters.periodo]
  );
  const groups = useMemo(
    () => (viewDataset ? groupBy(filteredAgg, filters.agrupacion === 'sem' ? (r) => r.PERIODO : (r) => String(r.AÑO)) : []),
    [viewDataset, filteredAgg, filters.agrupacion]
  );
  const scorecardRows = useMemo(
    () => buildScorecard(filteredAgg),
    [filteredAgg]
  );
  const comparisonSchools = useMemo(() => {
    if (!viewDataset) return [];
    const schools = new Map<string, { faculty: string; school: string }>();
    viewDataset.ag.forEach((row) => {
      if (!matchesSelection(filters.facultad, row.FACULTAD)) return;
      if (!matchesSelection(filters.escuela, row.ESCUELA)) return;
      const key = JSON.stringify([row.FACULTAD, row.ESCUELA]);
      if (!schools.has(key)) schools.set(key, { faculty: row.FACULTAD, school: row.ESCUELA });
    });
    return [...schools.values()];
  }, [viewDataset, filters.facultad, filters.escuela]);
  const comparisonPeriods = useMemo(() => {
    if (!viewDataset) return [];
    const selectedPeriods = viewDataset.ps
      .filter((period) => filters.anio.length === 0 || filters.anio.includes(period.slice(0, 4)))
      .filter(
        (period) =>
          filters.agrupacion === 'anio' ||
          filters.periodo.length === 0 ||
          filters.periodo.includes(period)
      );
    const periods = filters.agrupacion === 'anio'
      ? [...new Set(selectedPeriods.map((period) => period.slice(0, 4)))]
      : selectedPeriods;
    return periods.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [viewDataset, filters.anio, filters.periodo, filters.agrupacion]);
  const chScope = filters.facultad.length === 0
    ? 'UNSA'
    : filters.facultad.length === 1
      ? filters.facultad[0]
      : `${filters.facultad.length} facultades seleccionadas`;
  const schoolScope = filters.escuela.length === 1
    ? ` / ${filters.escuela[0]}`
    : filters.escuela.length > 1
      ? ` / ${filters.escuela.length} escuelas`
      : '';

  if (errorMsg) {
    return (
      <div className="p-8 text-center text-[var(--rojo)] bg-[var(--rojo-bg)] rounded-lg max-w-lg mx-auto mt-10 border border-[var(--linea)]">
        <p className="font-bold text-sm">{errorMsg}</p>
        <button
          type="button"
          onClick={() => {
            setDataset(null);
            setDatasetRetry((attempt) => attempt + 1);
          }}
          className="mt-3 rounded-lg bg-[var(--granate)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--granate-oscuro)]"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!dataset || !session || !scope) {
    return <div className="p-8 text-center text-xs text-slate-500 font-medium">Cargando datos del sistema...</div>;
  }

  const mobileFilters = tab === 'cohortes' ? null : (
    <div className="space-y-3">
      <FiltersBar
        dataset={dataset}
        filters={filters}
        onChange={setFilters}
        scope={scope}
      />
    </div>
  );

  return (
    <div className="dashboard-shell mx-auto w-full max-w-[1440px] space-y-5 px-4 pb-10 pt-16 sm:px-6 md:space-y-6 md:pt-7 xl:px-8">
      <TopBar
        session={session}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onToggleMobile={() => setMobileMenuOpen((v) => !v)}
        mobileFilters={mobileFilters}
        adminAction={
          session.role === 'ADMIN' && process.env.NODE_ENV === 'development'
            ? <div className="flex items-center gap-2"><AdminUploadButton /><CohortUploadButton /></div>
            : undefined
        }
      />

      <Tabs
        tabs={visibleTabs}
        active={tab}
        onChange={(k) => {
          setTab(k as DashboardTab);
          setMobileMenuOpen(false);
        }}
      />

      {tab !== 'cohortes' && (
        <div className="hidden md:block">
          <FiltersBar dataset={dataset} filters={filters} onChange={setFilters} scope={scope} />
        </div>
      )}

      {currentTabAllowed && tab === 'resumen' && (
        <div className="view-enter space-y-5 md:space-y-6">
          <div className="section-heading flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[var(--ink)] sm:text-2xl">Resumen académico</h2>
              <p className="section-eyebrow">Panel de rendimiento</p>
              <p className="mt-1 text-sm text-[var(--texto-sec)]">Indicadores generales de los periodos seleccionados.</p>
            </div>
            {canViewTab(session.role, 'comparativas') && (
              <button
                type="button"
                onClick={() => setTab('comparativas')}
                className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg bg-[var(--granate)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--granate-oscuro)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dorado-oscuro)] sm:self-auto"
              >
                Comparar facultades y escuelas
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </div>
          <KpiGrid groups={groups} />

          <div className="grid grid-cols-1 gap-4">
            <div className="dashboard-panel chart-panel w-full p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="mt-1 text-base font-bold tracking-tight text-[var(--ink)] sm:text-lg">Evolución de Tasas</h3>
                <span className="scope-badge text-[11px] font-semibold text-[var(--texto-sec)]">
                  {chScope}
                  {schoolScope}
                </span>
              </div>
              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--texto-sec)]">Indicador</label>
                <select
                  value={filters.indicador}
                  onChange={(e) => setFilters({ ...filters, indicador: e.target.value as typeof filters.indicador })}
                  className="dashboard-control text-xs border rounded-lg px-2.5 py-2"
                >
                  <option value="apr">Aprobados</option>
                  <option value="des">Desaprobados</option>
                  <option value="ret">Retiro</option>
                  <option value="abn">Abandono</option>
                  <option value="all">Todas</option>
                </select>
              </div>
              <TrendChart groups={groups} indicador={filters.indicador} />
              {filters.indicador === 'all' && (
                <div className="mt-5 border-t border-[var(--linea)] pt-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-xs font-bold text-[var(--ink)]">Desglose en barras</h4>
                    <span className="text-[11px] text-slate-400">Aprobados, desaprobados, retiro y abandono</span>
                  </div>
                  <GroupedBarChart groups={groups} />
                </div>
              )}
            </div>
          </div>

          <IndicatorCards groups={groups} />
        </div>
      )}

      {currentTabAllowed && tab === 'comparativas' && (
        <div className="view-enter space-y-5 md:space-y-6">
          <div>
            <p className="section-eyebrow">Analisis comparativo</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-[var(--ink)] sm:text-2xl">Comparativas por facultad y escuela</h2>
            <p className="mt-1 text-sm text-[var(--texto-sec)]">
              Explora primero las tendencias de cada facultad y luego compara las escuelas con los filtros seleccionados.
            </p>
          </div>
          <SchoolComparison
            rows={filteredAgg}
            schools={comparisonSchools}
            periods={comparisonPeriods}
            grouping={filters.agrupacion}
          />
        </div>
      )}

      {currentTabAllowed && tab === 'escuelas' && (
        <div className="view-enter dashboard-panel p-3 sm:p-4">
          <h3 className="text-sm font-bold text-[var(--ink)] mb-3">Scorecard por escuela</h3>
          <SchoolScorecard rows={scorecardRows} />
        </div>
      )}

      {currentTabAllowed && tab === 'asignaturas' && (
        <div className="view-enter dashboard-panel p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="mt-1 text-base font-bold tracking-tight text-[var(--ink)] sm:text-lg">Resultados por asignatura y periodo</h3>
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Estado</label>
              <select
                value={subjectMetric}
                onChange={(e) => setSubjectMetric(e.target.value as typeof subjectMetric)}
                className="dashboard-control text-xs border rounded-lg px-2.5 py-2"
              >
                <option value="apr">Aprobados</option>
                <option value="des">Desaprobados</option>
                <option value="ret">Retiro</option>
                <option value="abn">Abandono</option>
              </select>
            </div>
          </div>
          {detailError ? (
            <div className="p-6 text-center text-sm text-[var(--rojo)]">
              <p>No se pudieron cargar las asignaturas. {detailError}</p>
              <button type="button" className="mt-3 underline" onClick={() => setDetailRetry((attempt) => attempt + 1)}>Reintentar</button>
            </div>
          ) : detailLoading || !loadedDetails.asignaturas ? (
            <p className="p-6 text-center text-xs text-slate-500">Cargando datos de asignaturas...</p>
          ) : (
            <SubjectHeatmap dataset={viewDataset ?? dataset} filters={filters} metric={subjectMetric} />
          )}
        </div>
      )}

      {currentTabAllowed && tab === 'docentes' && (
        <div className="view-enter dashboard-panel p-3 sm:p-4">
          <h3 className="text-sm font-bold text-[var(--ink)] mb-3">Buscador de docentes</h3>
          {detailError ? (
            <div className="p-6 text-center text-sm text-[var(--rojo)]">
              <p>No se pudieron cargar los docentes. {detailError}</p>
              <button type="button" className="mt-3 underline" onClick={() => setDetailRetry((attempt) => attempt + 1)}>Reintentar</button>
            </div>
          ) : detailLoading || !loadedDetails.docentes ? (
            <p className="p-6 text-center text-xs text-slate-500">Cargando datos de docentes...</p>
          ) : (
            <TeacherSearch dataset={viewDataset ?? dataset} filters={filters} />
          )}
        </div>
      )}

      {currentTabAllowed && tab === 'cohortes' && (
        <div className="view-enter">
          <CohortDashboard
            records={dataset.co ?? []}
            facultyScope={scope.facultad === 'ALL' ? undefined : scope.facultad}
            schoolScope={scope.escuela === 'ALL' ? undefined : scope.escuela}
          />
        </div>
      )}

      {idleWarningAt !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-idle-title"
            aria-describedby="session-idle-description"
          >
            <h2 id="session-idle-title" className="text-lg font-bold text-[var(--ink)]">¿Deseas extender tu sesión?</h2>
            <p id="session-idle-description" className="mt-2 text-sm text-[var(--texto-sec)]">
              Llevas 30 minutos sin actividad. La sesión se cerrará en {Math.floor(idleSecondsLeft / 60)}:{String(idleSecondsLeft % 60).padStart(2, '0')} si no la extiendes.
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => void extendSession()}
                className="rounded-lg bg-[var(--granate)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--granate-oscuro)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dorado-oscuro)]"
              >
                Extender sesión
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
