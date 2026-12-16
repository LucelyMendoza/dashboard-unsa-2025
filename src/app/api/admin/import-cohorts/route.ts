import { getCloudflareContext } from '@opennextjs/cloudflare';
import { requireAdmin, AuthError } from '@/lib/auth-verify';
import { commitCohortImport, previewCohortImport } from '@/lib/cohort-import-service';
import type { CohortImportRow } from '@/lib/cohort-parser';

interface ImportBody {
  rows: CohortImportRow[];
  sourceFile: string;
  mode: 'preview' | 'commit';
  replaceDuplicates?: boolean;
}

type AppEnv = CloudflareEnv & { DB?: D1Database };

function isValidRow(row: CohortImportRow) {
  return Boolean(row) &&
    typeof row.facultad === 'string' && Boolean(row.facultad.trim()) &&
    typeof row.escuela === 'string' && Boolean(row.escuela.trim()) &&
    Number.isInteger(row.promocion) && Number.isInteger(row.ingresantes) && row.ingresantes >= 0 &&
    Number.isInteger(row.anioEgreso) && Number.isInteger(row.egresados) && row.egresados >= 0 && row.egresados <= row.ingresantes &&
    Number.isFinite(row.indicador) && row.indicador >= 0 && row.indicador <= 100 &&
    Number.isInteger(row.aniosEstudiados) && row.aniosEstudiados >= 1;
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
  if (body.rows.some((row) => !isValidRow(row))) return Response.json({ error: 'El archivo contiene un registro con datos inválidos.' }, { status: 400 });

  const { env } = getCloudflareContext();
  const db = (env as AppEnv).DB;
  if (!db) return Response.json({ error: 'No está configurada la base D1 local.' }, { status: 500 });

  try {
    if (body.mode === 'preview') return Response.json(await previewCohortImport(db, body.rows));
    return Response.json(await commitCohortImport(
      db,
      body.rows,
      body.sourceFile ?? '',
      admin.email,
      body.replaceDuplicates !== false,
    ));
  } catch {
    return Response.json({ error: 'No se pudieron procesar cohortes. Verifica que estén aplicadas las migraciones D1 locales.' }, { status: 500 });
  }
}
