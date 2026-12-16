import { getCloudflareContext } from '@opennextjs/cloudflare';
import { requireAdmin, AuthError } from '@/lib/auth-verify';
import { cohortKey } from '@/lib/cohort-utils';
import type { CohortImportRow } from '@/lib/cohort-parser';

interface ImportBody {
  rows: CohortImportRow[];
  sourceFile: string;
  mode: 'preview' | 'commit';
  replaceDuplicates?: boolean;
}

type AppEnv = CloudflareEnv & { DB?: D1Database };

function groupRows(rows: CohortImportRow[]) {
  const groups = new Map<string, CohortImportRow[]>();
  for (const row of rows) groups.set(cohortKey(row), [...(groups.get(cohortKey(row)) ?? []), row]);
  return groups;
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === 'production') {
    return Response.json({ error: 'La importación se procesa localmente y se publica en el dataset estático.' }, { status: 410 });
  }

  let admin: { email: string };
  try {
    admin = await requireAdmin(request);
  } catch (error) {
    const authError = error as AuthError;
    return Response.json({ error: authError.message }, { status: authError.status ?? 401 });
  }

  let body: ImportBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'JSON inválido en la solicitud.' }, { status: 400 });
  }
  if (!Array.isArray(body.rows) || !body.rows.length) return Response.json({ error: 'No se recibieron cohortes.' }, { status: 400 });
  if (body.rows.length > 2000) return Response.json({ error: 'El archivo supera el límite de 2000 filas.' }, { status: 413 });
  if (body.mode !== 'preview' && body.mode !== 'commit') return Response.json({ error: 'Modo de importación inválido.' }, { status: 400 });
  const invalidRow = body.rows.find((row) =>
    !row || typeof row.facultad !== 'string' || !row.facultad.trim() ||
    typeof row.escuela !== 'string' || !row.escuela.trim() ||
    !Number.isInteger(row.promocion) || !Number.isInteger(row.ingresantes) || row.ingresantes < 0 ||
    !Number.isInteger(row.anioEgreso) || !Number.isInteger(row.egresados) || row.egresados < 0 || row.egresados > row.ingresantes ||
    !Number.isFinite(row.indicador) || row.indicador < 0 || row.indicador > 100 ||
    !Number.isInteger(row.aniosEstudiados) || row.aniosEstudiados < 1
  );
  if (invalidRow) return Response.json({ error: 'El archivo contiene un registro con datos inválidos.' }, { status: 400 });

  const { env } = getCloudflareContext();
  const db = (env as AppEnv).DB;
  if (!db) return Response.json({ error: 'No está configurada la base D1 local.' }, { status: 500 });

  const groups = groupRows(body.rows);
  const keysJson = JSON.stringify(Array.from(groups.keys()));
  let existingKeys: Set<string>;
  try {
    const found = await db.prepare(
      'SELECT cohort_key FROM cohort_records WHERE cohort_key IN (SELECT value FROM json_each(?))'
    ).bind(keysJson).all<{ cohort_key: string }>();
    existingKeys = new Set((found.results ?? []).map((row) => row.cohort_key));
  } catch {
    return Response.json({ error: 'No existe la tabla de cohortes. Ejecuta las migraciones D1 locales primero.' }, { status: 500 });
  }

  const duplicateGroups = Array.from(groups, ([key, rows]) => ({ key, exists: existingKeys.has(key), rows }))
    .filter((group) => group.exists || group.rows.length > 1);
  const duplicados = duplicateGroups.reduce((count, group) => count + (group.exists ? group.rows.length : group.rows.length - 1), 0);
  const nuevos = Array.from(groups.keys()).filter((key) => !existingKeys.has(key)).length;
  const actualizados = Array.from(groups.keys()).filter((key) => existingKeys.has(key)).length;

  if (body.mode === 'preview') {
    return Response.json({ total: body.rows.length, nuevos, actualizados, duplicados, errores: [], duplicateGroups });
  }

  const selected = Array.from(groups, ([key, rows]) => ({ key, row: rows[rows.length - 1] }))
    .filter(({ key }) => !existingKeys.has(key) || body.replaceDuplicates !== false);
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
    ).bind(key, row.facultad, row.escuela, row.promocion, row.ingresantes, row.anioEgreso, row.egresados, row.indicador, row.aniosEstudiados, body.sourceFile ?? ''));
    await db.batch(statements);
  }

  await db.prepare(
    `INSERT INTO import_log (admin_email, source_file, total_filas, nuevos, duplicados, errores)
     VALUES (?, ?, ?, ?, ?, 0)`
  ).bind(admin.email, body.sourceFile ?? '', body.rows.length, nuevos, duplicados).run();

  return Response.json({ total: body.rows.length, nuevos, actualizados: body.replaceDuplicates === false ? 0 : actualizados, duplicados });
}
