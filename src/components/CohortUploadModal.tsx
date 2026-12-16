'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle, FileSpreadsheet, Upload, X } from 'lucide-react';
import { CohortExcelError, parseCohortExcel, type CohortImportRow } from '@/lib/cohort-parser';
import { getIdToken } from '@/lib/firebase';

type Step = 'idle' | 'reading' | 'preview' | 'saving' | 'done' | 'error';
type Preview = {
  total: number;
  nuevos: number;
  actualizados: number;
  duplicados: number;
  errores: { fila: number; motivo: string }[];
  duplicateGroups: { key: string; exists: boolean; rows: CohortImportRow[] }[];
};
type PreviewResponse = Omit<Preview, 'errores'> & { error?: string };

export default function CohortUploadModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>('idle');
  const [rows, setRows] = useState<CohortImportRow[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [fileName, setFileName] = useState('');
  const [replaceDuplicates, setReplaceDuplicates] = useState(true);
  const [error, setError] = useState('');

  const postRows = async (mode: 'preview' | 'commit', rowsToSend: CohortImportRow[]) => {
    const token = await getIdToken();
    if (!token) throw new Error('No hay una sesión administrativa activa.');
    const response = await fetch('/api/admin/import-cohorts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ rows: rowsToSend, sourceFile: fileName, mode, replaceDuplicates }),
    });
    const result = await response.json() as PreviewResponse;
    if (!response.ok) throw new Error(result.error ?? `Error del servidor (${response.status}).`);
    return result;
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setStep('reading');
    setError('');
    setFileName(file.name);
    try {
      const parsed = parseCohortExcel(await file.arrayBuffer());
      if (!parsed.filasValidas.length) throw new Error('No hay filas válidas para importar. Revisa las cabeceras y errores del Excel.');
      setRows(parsed.filasValidas);
      const serverPreview = await postRows('preview', parsed.filasValidas);
      setPreview({ ...serverPreview, errores: parsed.errores });
      setStep('preview');
    } catch (cause) {
      setError(cause instanceof CohortExcelError || cause instanceof Error ? cause.message : 'No se pudo leer el Excel.');
      setStep('error');
    }
  };

  const confirmImport = async () => {
    setStep('saving');
    setError('');
    try {
      await postRows('commit', rows);
      setStep('done');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la importación.');
      setStep('error');
    }
  };

  const reset = () => {
    setStep('idle');
    setRows([]);
    setPreview(null);
    setFileName('');
    setReplaceDuplicates(true);
    setError('');
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/50 px-3 pb-4 pt-4 sm:px-6 sm:pb-6 sm:pt-8">
      <section className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-xl bg-white p-5 shadow-xl sm:max-h-[calc(100dvh-3.5rem)] sm:p-6" role="dialog" aria-modal="true" aria-labelledby="cohort-upload-title">
        <header className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="text-[var(--accent)]" size={19} />
            <div>
              <h2 id="cohort-upload-title" className="text-base font-bold text-slate-800">Importar cohortes de egreso</h2>
              <p className="text-[11px] text-slate-500">Egreso dentro de los años previstos por el plan de estudios</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:text-slate-700" aria-label="Cerrar"><X size={19} /></button>
        </header>

        {step === 'idle' && (
          <div className="space-y-4">
            <p className="text-xs leading-5 text-slate-600">Selecciona el Excel con Facultad, Escuela Profesional, Promoción, Nro. Ingresantes, Año de Egreso, Egresados, Indicador (%) y Años Estudiados.</p>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-5 text-sm font-semibold text-slate-600 hover:border-[var(--accent)] hover:text-[var(--accent)]">
              <Upload size={17} /> Seleccionar archivo Excel
              <input type="file" accept=".xlsx,.xls" onChange={handleFile} className="sr-only" />
            </label>
            <p className="text-[11px] text-slate-400">Los duplicados se comparan por escuela y promoción; se ignoran tildes y espacios.</p>
          </div>
        )}

        {(step === 'reading' || step === 'saving') && <p className="py-10 text-center text-sm text-slate-600">{step === 'reading' ? 'Leyendo y comparando el Excel...' : 'Guardando en D1 local...'}</p>}

        {step === 'preview' && preview && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">Archivo: <strong>{fileName}</strong></p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Filas válidas', rows.length], ['Nuevas', preview.nuevos], ['Para actualizar', preview.actualizados], ['Duplicadas', preview.duplicados],
              ].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-slate-800">{value}</p></div>)}
            </div>
            {preview.duplicateGroups.length > 0 && (
              <div className="max-h-44 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="mb-2 text-xs font-semibold text-amber-900">Cohortes repetidas ({preview.duplicateGroups.length} grupos)</p>
                {preview.duplicateGroups.slice(0, 15).map((group) => <p key={group.key} className="text-[11px] text-amber-800">{group.rows[0].escuela} · promoción {group.rows[0].promocion}{group.exists ? ' · ya existe en D1 local' : ' · repetida en el archivo'}</p>)}
              </div>
            )}
            {preview.errores.length > 0 && <p className="text-xs text-rose-700">{preview.errores.length} filas inválidas se omitirán. Primera: fila {preview.errores[0].fila}, {preview.errores[0].motivo}.</p>}
            <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={replaceDuplicates} onChange={(event) => setReplaceDuplicates(event.target.checked)} className="mt-0.5" />Actualizar las cohortes existentes al confirmar</label>
            <div className="flex justify-end gap-2 border-t pt-4">
              <button type="button" onClick={reset} className="rounded-md px-4 py-2 text-xs text-slate-600 hover:bg-slate-100">Volver</button>
              <button type="button" onClick={confirmImport} className="rounded-md bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90">Confirmar importación</button>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"><CheckCircle size={19} /><p className="text-xs leading-5">Importación guardada en D1 local. Ejecuta <code>npm run data:build</code> para incorporarla al dataset estático; Cloudflare recibirá los archivos JSON y no consultará D1 al abrir el tablero.</p></div>
            <div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-md bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white">Cerrar</button></div>
          </div>
        )}

        {step === 'error' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertCircle size={17} className="shrink-0" />{error}</div>
            <div className="flex justify-end gap-2"><button type="button" onClick={reset} className="rounded-md px-4 py-2 text-xs text-slate-600 hover:bg-slate-100">Volver</button><button type="button" onClick={onClose} className="rounded-md bg-slate-600 px-4 py-2 text-xs font-semibold text-white">Cerrar</button></div>
          </div>
        )}
      </section>
    </div>
  );
}
