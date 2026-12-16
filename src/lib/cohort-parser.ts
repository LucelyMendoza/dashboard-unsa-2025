import * as XLSX from 'xlsx';
import type { CohortRecord } from '@/types/dashboard';
export { cohortKey } from '@/lib/cohort-utils';

export interface CohortImportRow extends CohortRecord {
  _fila: number;
}

export interface CohortParseResult {
  filasValidas: CohortImportRow[];
  errores: { fila: number; motivo: string }[];
  totalFilas: number;
}

const HEADER_ALIASES: Record<string, string> = {
  FACULTAD: 'FACULTAD',
  ESCUELA_PROFESIONAL: 'ESCUELA',
  ESCUELA: 'ESCUELA',
  PROMOCION: 'PROMOCION',
  NRO_INGRESANTES: 'INGRESANTES',
  INGRESANTES: 'INGRESANTES',
  ANO_DE_EGRESO: 'ANIO_EGRESO',
  ANIO_DE_EGRESO: 'ANIO_EGRESO',
  EGRESADOS: 'EGRESADOS',
  INDICADOR: 'INDICADOR',
  INDICADOR_: 'INDICADOR',
  ANOS_ESTUDIADOS: 'ANIOS_ESTUDIADOS',
  ANIOS_ESTUDIADOS: 'ANIOS_ESTUDIADOS',
};

function normalizeHeader(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function numericValue(value: unknown): number {
  if (typeof value === 'number') return value;
  const raw = String(value ?? '').trim().replace(',', '.');
  return raw ? Number(raw) : Number.NaN;
}

export class CohortExcelError extends Error {}

export function parseCohortExcel(buffer: ArrayBuffer): CohortParseResult {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (!rawRows.length) throw new CohortExcelError('El Excel no contiene filas de datos.');

  const firstHeaders = Object.keys(rawRows[0]).map((header) => HEADER_ALIASES[normalizeHeader(header)] ?? normalizeHeader(header));
  const required = ['FACULTAD', 'ESCUELA', 'PROMOCION', 'INGRESANTES', 'ANIO_EGRESO', 'EGRESADOS', 'INDICADOR', 'ANIOS_ESTUDIADOS'];
  const missing = required.filter((header) => !firstHeaders.includes(header));
  if (missing.length) throw new CohortExcelError(`Faltan columnas: ${missing.join(', ')}`);

  const filasValidas: CohortImportRow[] = [];
  const errores: CohortParseResult['errores'] = [];
  rawRows.forEach((raw, index) => {
    const fila = index + 2;
    const normalized: Record<string, unknown> = {};
    for (const [header, value] of Object.entries(raw)) {
      normalized[HEADER_ALIASES[normalizeHeader(header)] ?? normalizeHeader(header)] = value;
    }
    const facultad = String(normalized.FACULTAD ?? '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('es');
    const escuela = String(normalized.ESCUELA ?? '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('es');
    const promocion = numericValue(normalized.PROMOCION);
    const ingresantes = numericValue(normalized.INGRESANTES);
    const anioEgreso = numericValue(normalized.ANIO_EGRESO);
    const egresados = numericValue(normalized.EGRESADOS);
    const indicador = numericValue(normalized.INDICADOR);
    const aniosEstudiados = numericValue(normalized.ANIOS_ESTUDIADOS);
    const nums = [promocion, ingresantes, anioEgreso, egresados, indicador, aniosEstudiados];
    if (!facultad || !escuela) { errores.push({ fila, motivo: 'Facultad o escuela vacía' }); return; }
    if (nums.some((value) => !Number.isFinite(value))) { errores.push({ fila, motivo: 'Hay valores numéricos vacíos o inválidos' }); return; }
    if (![promocion, ingresantes, anioEgreso, egresados, aniosEstudiados].every(Number.isInteger)) {
      errores.push({ fila, motivo: 'Promoción, cantidades, año de egreso y años estudiados deben ser enteros' }); return;
    }
    if (ingresantes < 0 || egresados < 0 || egresados > ingresantes || indicador < 0 || indicador > 100 || aniosEstudiados < 1) {
      errores.push({ fila, motivo: 'Cantidades o indicador fuera del rango permitido' }); return;
    }
    filasValidas.push({ facultad, escuela, promocion, ingresantes, anioEgreso, egresados, indicador, aniosEstudiados, _fila: fila });
  });

  return { filasValidas, errores, totalFilas: rawRows.length };
}

