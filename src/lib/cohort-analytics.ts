import type { CohortRecord } from '@/types/dashboard';
import { normalizeCohortLabel } from '@/lib/cohort-utils';

export interface CohortFilters {
  facultad: string;
  escuela: string;
  promocion: string;
}

export interface CohortPromotionPoint {
  promocion: number;
  ingresantes: number;
  egresados: number;
  indicador: number;
}

export function filterCohorts(records: CohortRecord[], filters: CohortFilters): CohortRecord[] {
  return records
    .filter((row) => filters.facultad === 'ALL' || normalizeCohortLabel(row.facultad) === normalizeCohortLabel(filters.facultad))
    .filter((row) => filters.escuela === 'ALL' || normalizeCohortLabel(row.escuela) === normalizeCohortLabel(filters.escuela))
    .filter((row) => filters.promocion === 'ALL' || row.promocion === Number(filters.promocion))
    .sort((a, b) => a.escuela.localeCompare(b.escuela, 'es') || a.promocion - b.promocion);
}

export function summarizeCohorts(records: CohortRecord[]) {
  const totals = records.reduce(
    (sum, row) => ({ ingresantes: sum.ingresantes + row.ingresantes, egresados: sum.egresados + row.egresados }),
    { ingresantes: 0, egresados: 0 },
  );
  return {
    cantidad: records.length,
    ...totals,
    indicador: totals.ingresantes ? (totals.egresados / totals.ingresantes) * 100 : 0,
  };
}

export function groupCohortsByPromotion(records: CohortRecord[]): CohortPromotionPoint[] {
  const byPromotion = new Map<number, { ingresantes: number; egresados: number }>();
  for (const row of records) {
    const total = byPromotion.get(row.promocion) ?? { ingresantes: 0, egresados: 0 };
    total.ingresantes += row.ingresantes;
    total.egresados += row.egresados;
    byPromotion.set(row.promocion, total);
  }
  return Array.from(byPromotion, ([promocion, total]) => ({
    promocion,
    ...total,
    indicador: total.ingresantes ? (total.egresados / total.ingresantes) * 100 : 0,
  })).sort((a, b) => a.promocion - b.promocion);
}
