import { getIdToken } from '@/lib/firebase';
import type { CohortImportRow } from '@/lib/cohort-parser';

export interface CohortImportResponse {
  total: number;
  nuevos: number;
  actualizados: number;
  duplicados: number;
  errores: { fila: number; motivo: string }[];
  duplicateGroups: { key: string; exists: boolean; rows: CohortImportRow[] }[];
  error?: string;
}

export async function requestCohortImport(input: {
  rows: CohortImportRow[];
  sourceFile: string;
  mode: 'preview' | 'commit';
  replaceDuplicates: boolean;
}): Promise<CohortImportResponse> {
  const token = await getIdToken();
  if (!token) throw new Error('No hay una sesión administrativa activa.');

  const response = await fetch('/api/admin/import-cohorts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  const result = await response.json() as CohortImportResponse;
  if (!response.ok) throw new Error(result.error ?? `Error del servidor (${response.status}).`);
  return result;
}
