import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exportPath = path.join(os.tmpdir(), `dashboard-unsa-${process.pid}.sql`);
const cohortExportPath = path.join(os.tmpdir(), `dashboard-unsa-cohorts-${process.pid}.sql`);
const dataDirectory = path.join(root, 'public', 'data');
const modulePath = path.join(root, 'src', 'lib', 'generated-dataset.ts');
const temporaryModulePath = `${modulePath}.${process.pid}.tmp`;
const wranglerPath = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
let database;
let temporaryOutputPath;

try {
  execFileSync(
    process.execPath,
    [
      wranglerPath,
      'd1',
      'export',
      'academic-db-produccion',
      '--local',
      '--output',
      exportPath,
      '--table',
      'academic_records',
      '--skip-confirmation',
    ],
    { cwd: root, stdio: 'inherit' }
  );
  execFileSync(
    process.execPath,
    [wranglerPath, 'd1', 'export', 'academic-db-produccion', '--local', '--output', cohortExportPath, '--table', 'cohort_records', '--skip-confirmation'],
    { cwd: root, stdio: 'inherit' }
  );
  database = new DatabaseSync(':memory:');
  database.exec(readFileSync(exportPath, 'utf8'));
  database.exec(readFileSync(cohortExportPath, 'utf8'));
  const rows = database
    .prepare(
      `SELECT id, periodo, anio, facultad, escuela, COALESCE(programa, '') AS programa,
              codigo, cod_asig, digito, nro, asignatura, grupo, docente,
              matriculados, aprobados, desaprobados, abandonos, retiros,
              aprob_11_13, aprob_14_16, aprob_17_20, anio_estudios, promedio
       FROM academic_records
       ORDER BY id`
    )
    .all();
  const cohortRows = database.prepare(
    `SELECT facultad, escuela, promocion, ingresantes, anio_egreso AS anioEgreso,
            egresados, indicador, anios_estudiados AS aniosEstudiados
     FROM cohort_records ORDER BY escuela, promocion`
  ).all();

  if (!rows.length) {
    throw new Error('La D1 local no contiene registros; no se reemplazó el dataset estático.');
  }

  const bundledBuilder = await build({
    entryPoints: [path.join(root, 'src', 'lib', 'dataset-builder.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    tsconfig: path.join(root, 'tsconfig.json'),
    alias: { '@': path.join(root, 'src') },
  });
  const builderUrl = `data:text/javascript;base64,${Buffer.from(bundledBuilder.outputFiles[0].text).toString('base64')}`;
  const { buildDataset } = await import(builderUrl);

  const importRows = rows.map((row, index) => ({
    ...row,
    codAsig: row.cod_asig || row.codigo,
    digito: row.digito || '',
    nro: row.nro || '',
    aprob1113: row.aprob_11_13 || 0,
    aprob1416: row.aprob_14_16 || 0,
    aprob1720: row.aprob_17_20 || 0,
    anioEstudios: row.anio_estudios || '',
    _fila: index,
  }));
  const dataset = { ...buildDataset(importRows), co: cohortRows };
  const subjects = `${JSON.stringify({ an: dataset.an, ac: dataset.ac, sa: dataset.sa })}\n`;
  // El buscador de docentes también necesita los nombres/códigos de asignaturas.
  const teachers = `${JSON.stringify({ an: dataset.an, ac: dataset.ac, dn: dataset.dn, dc: dataset.dc })}\n`;
  const coreDataset = { ...dataset, an: [], ac: [], dn: [], sa: [], dc: [] };
  const content = `${JSON.stringify(coreDataset)}\n`;
  const hash = createHash('sha256').update(content).update(subjects).update(teachers).digest('hex').slice(0, 16);
  const assetName = `dashboard-${hash}.json`;
  const subjectsName = `dashboard-${hash}-subjects.json`;
  const teachersName = `dashboard-${hash}-teachers.json`;
  const outputs = [
    [assetName, content],
    [subjectsName, subjects],
    [teachersName, teachers],
  ];

  for (const [name, value] of outputs) {
    const outputPath = path.join(dataDirectory, name);
    temporaryOutputPath = `${outputPath}.${process.pid}.tmp`;
    writeFileSync(temporaryOutputPath, value, 'utf8');
    renameSync(temporaryOutputPath, outputPath);
  }
  writeFileSync(
    temporaryModulePath,
    `export const STATIC_DATASET_ASSET = '/data/${assetName}';\n` +
      `export const STATIC_SUBJECTS_ASSET = '/data/${subjectsName}';\n` +
      `export const STATIC_TEACHERS_ASSET = '/data/${teachersName}';\n` +
      `export const STATIC_DATASET_URL = STATIC_DATASET_ASSET.replace('/data/', '/api/dashboard-data/');\n` +
      `export const STATIC_SUBJECTS_URL = STATIC_SUBJECTS_ASSET.replace('/data/', '/api/dashboard-data/');\n` +
      `export const STATIC_TEACHERS_URL = STATIC_TEACHERS_ASSET.replace('/data/', '/api/dashboard-data/');\n`,
    'utf8'
  );
  renameSync(temporaryModulePath, modulePath);

  for (const name of readdirSync(dataDirectory)) {
    if (/^dashboard-[a-f0-9]{16}(?:-(?:subjects|teachers))?\.json$/.test(name) && !outputs.some(([outputName]) => outputName === name)) {
      unlinkSync(path.join(dataDirectory, name));
    }
  }

  console.log(
    `Dataset generado: ${rows.length.toLocaleString('es-PE')} registros D1, ` +
      `${dataset.sa.length.toLocaleString('es-PE')} filas de asignaturas, ` +
      `${Buffer.byteLength(content).toLocaleString('es-PE')} bytes iniciales, ` +
      `${Buffer.byteLength(subjects).toLocaleString('es-PE')} bytes de asignaturas y ` +
      `${Buffer.byteLength(teachers).toLocaleString('es-PE')} bytes de docentes.`
  );
} catch (error) {
  console.error('No se pudo generar el dataset estático:', error);
  process.exitCode = 1;
} finally {
  database?.close();
  for (const temporaryPath of [exportPath, cohortExportPath, temporaryOutputPath, temporaryModulePath]) {
    if (!temporaryPath) continue;
    try {
      unlinkSync(temporaryPath);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
}
