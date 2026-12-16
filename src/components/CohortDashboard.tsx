'use client';

import React, { useMemo, useState } from 'react';
import type { CohortRecord } from '@/types/dashboard';
import { fmt, pct } from '@/lib/data-utils';
import { filterCohorts, groupCohortsByPromotion, summarizeCohorts } from '@/lib/cohort-analytics';
import { normalizeCohortLabel } from '@/lib/cohort-utils';
import CohortTrendChart from '@/components/CohortTrendChart';

interface Props {
  records: CohortRecord[];
  facultyScope?: string;
  schoolScope?: string;
}

export default function CohortDashboard({ records, facultyScope, schoolScope }: Props) {
  const [faculty, setFaculty] = useState(facultyScope ?? 'ALL');
  const [school, setSchool] = useState(schoolScope ?? 'ALL');
  const [promotion, setPromotion] = useState('ALL');

  const faculties = useMemo(() => [...new Set(records.map((row) => row.facultad))].sort(), [records]);
  const schools = useMemo(() => [...new Set(records
    .filter((row) => faculty === 'ALL' || normalizeCohortLabel(row.facultad) === normalizeCohortLabel(faculty))
    .map((row) => row.escuela))].sort(), [records, faculty]);
  const promotions = useMemo(() => [...new Set(records.map((row) => row.promocion))].sort((a, b) => b - a), [records]);
  const filtered = useMemo(
    () => filterCohorts(records, { facultad: faculty, escuela: school, promocion: promotion }),
    [records, faculty, school, promotion],
  );
  const summary = useMemo(() => summarizeCohorts(filtered), [filtered]);
  const chartPoints = useMemo(() => groupCohortsByPromotion(filtered), [filtered]);

  const selectClass = 'min-h-10 rounded-lg border border-[var(--linea)] bg-white px-3 text-xs text-[var(--ink)]';
  const lockedFaculty = Boolean(facultyScope);
  const lockedSchool = Boolean(schoolScope);
  const facultySelection = lockedFaculty
    ? faculties.find((item) => normalizeCohortLabel(item) === normalizeCohortLabel(facultyScope!)) ?? faculty
    : faculty;
  const schoolSelection = lockedSchool
    ? schools.find((item) => normalizeCohortLabel(item) === normalizeCohortLabel(schoolScope!)) ?? school
    : school;

  if (!records.length) {
    return (
      <section className="dashboard-panel p-6 text-center sm:p-10">
        <h2 className="text-lg font-bold text-[var(--ink)]">Todavía no hay cohortes importadas</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[var(--texto-sec)]">Un administrador debe importar el Excel de egresados y regenerar el dataset para mostrar sus promociones aquí.</p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header>
        <p className="section-eyebrow">Egreso oportuno</p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-[var(--ink)] sm:text-2xl">Cohortes de egreso</h2>
        <p className="mt-1 text-sm text-[var(--texto-sec)]">Estudiantes que terminaron la carrera dentro de los años establecidos por el plan de estudios.</p>
      </header>

      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-sec)]">Facultad
          <select className={selectClass} value={facultySelection} disabled={lockedFaculty} onChange={(event) => { setFaculty(event.target.value); setSchool('ALL'); }}>
            {!lockedFaculty && <option value="ALL">Todas las facultades</option>}{faculties.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-sec)]">Escuela profesional
          <select className={selectClass} value={schoolSelection} disabled={lockedSchool} onChange={(event) => setSchool(event.target.value)}>
            {!lockedSchool && <option value="ALL">Todas las escuelas</option>}{schools.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-sec)]">Promoción
          <select className={selectClass} value={promotion} onChange={(event) => setPromotion(event.target.value)}>
            <option value="ALL">Todas las promociones</option>{promotions.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Cohortes incluidas', value: fmt(summary.cantidad) },
          { label: 'Ingresantes considerados', value: fmt(summary.ingresantes) },
          { label: 'Egreso oportuno agregado', value: pct(summary.indicador) },
        ].map((item) => <article key={item.label} className="dashboard-panel p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-sec)]">{item.label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-[var(--ink)]">{item.value}</p></article>)}
      </div>

      {filtered.length > 0 && (
        <article className="dashboard-panel chart-panel p-4 sm:p-6">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[var(--ink)] sm:text-base">Ingresantes y egresados por promoción</h3>
            <p className="mt-1 text-xs text-[var(--texto-sec)]">Las barras comparan cantidades; la línea muestra el porcentaje de egreso oportuno.</p>
          </div>
          <CohortTrendChart points={chartPoints} />
        </article>
      )}

      <div className="dashboard-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[var(--crema)] text-[10px] uppercase tracking-wide text-[var(--texto-sec)]">
              <tr>{['Facultad', 'Escuela profesional', 'Promoción', 'Ingresantes', 'Año de egreso', 'Egresados', 'Indicador', 'Años estudiados'].map((label) => <th key={label} className="px-3 py-3 font-semibold">{label}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={`${normalizeCohortLabel(row.escuela)}-${row.promocion}`} className="border-t border-[var(--linea)] hover:bg-slate-50/70">
                  <td className="max-w-56 px-3 py-3 text-[var(--texto-sec)]">{row.facultad}</td>
                  <td className="px-3 py-3 font-medium text-[var(--ink)]">{row.escuela}</td>
                  <td className="px-3 py-3 tabular-nums">{row.promocion}</td>
                  <td className="px-3 py-3 tabular-nums">{fmt(row.ingresantes)}</td>
                  <td className="px-3 py-3 tabular-nums">{row.anioEgreso}</td>
                  <td className="px-3 py-3 tabular-nums">{fmt(row.egresados)}</td>
                  <td className="px-3 py-3 font-semibold tabular-nums">{pct(row.indicador)}</td>
                  <td className="px-3 py-3 tabular-nums">{row.aniosEstudiados}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p className="p-6 text-center text-sm text-[var(--texto-sec)]">No hay cohortes para los filtros seleccionados.</p>}
      </div>
    </section>
  );
}
