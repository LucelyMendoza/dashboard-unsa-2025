import { cohortKey } from '@/lib/cohort-utils';
import type { CohortImportRow } from '@/lib/cohort-parser';

export interface CohortDuplicateGroup {
  key: string;
  exists: boolean;
  rows: CohortImportRow[];
}

export interface CohortImportSummary {
  total: number;
  nuevos: number;
  actualizados: number;
  duplicados: number;
  errores: { fila: number; motivo: string }[];
  duplicateGroups: CohortDuplicateGroup[];
}

function groupRows(rows: CohortImportRow[]) {
  const groups = new Map<string, CohortImportRow[]>();
  for (const row of rows) groups.set(cohortKey(row), [...(groups.get(cohortKey(row)) ?? []), row]);
  return groups;
}

export async function previewCohortImport(db: D1Database, rows: CohortImportRow[]): Promise<CohortImportSummary> {
  const groups = groupRows(rows);
  const keysJson = JSON.stringify(Array.from(groups.keys()));
  const found = await db.prepare(
    'SELECT cohort_key FROM cohort_records WHERE cohort_key IN (SELECT value FROM json_each(?))'
  ).bind(keysJson).all<{ cohort_key: string }>();
  const existingKeys = new Set((found.results ?? []).map((row) => row.cohort_key));
  const duplicateGroups = Array.from(groups, ([key, group]) => ({ key, exists: existingKeys.has(key), rows: group }))
    .filter((group) => group.exists || group.rows.length > 1);

  return {
    total: rows.length,
    nuevos: Array.from(groups.keys()).filter((key) => !existingKeys.has(key)).length,
    actualizados: Array.from(groups.keys()).filter((key) => existingKeys.has(key)).length,
    duplicados: duplicateGroups.reduce((count, group) => count + (group.exists ? group.rows.length : group.rows.length - 1), 0),
    errores: [],
    duplicateGroups,
  };
}

export async function commitCohortImport(
  db: D1Database,
  rows: CohortImportRow[],
  sourceFile: string,
  adminEmail: string,
  replaceDuplicates: boolean,
) {
  const summary = await previewCohortImport(db, rows);
  const groups = groupRows(rows);
  const existingKeys = new Set(summary.duplicateGroups.filter((group) => group.exists).map((group) => group.key));
  const selected = Array.from(groups, ([key, group]) => ({ key, row: group[group.length - 1] }))
    .filter(({ key }) => !existingKeys.has(key) || replaceDuplicates);

  for (let offset = 0; offset < selected.length; offset += 50) {
    const statements = selected.slice(offset, offset + 50).map(({ key, row }) => db.prepare(
      `INSERT INTO cohort_records
       (cohort_key, facultad, escuela, promocion, ingresantes, anio_egreso, egresados, indicador, anios_estudiados, source_file)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(cohort_key) DO UPDATE SET
         facultad = excluded.facultad, escuela = excluded.escuela,
         ingresantes = excluded.ingresantes, anio_egreso = excluded.anio_egreso,
         egresados = excluded.egresados, indicador = excluded.indicador,
         anios_estudiados = excluded.anios_estudiados, source_file = excluded.source_file,
         imported_at = datetime('now')`
    ).bind(key, row.facultad, row.escuela, row.promocion, row.ingresantes, row.anioEgreso, row.egresados, row.indicador, row.aniosEstudiados, sourceFile));
    await db.batch(statements);
  }

  await db.prepare(
    `INSERT INTO import_log (admin_email, source_file, total_filas, nuevos, duplicados, errores)
     VALUES (?, ?, ?, ?, ?, 0)`
  ).bind(adminEmail, sourceFile, summary.total, summary.nuevos, summary.duplicados).run();

  return {
    ...summary,
    actualizados: replaceDuplicates ? summary.actualizados : 0,
  };
}
