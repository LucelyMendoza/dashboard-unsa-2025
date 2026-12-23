import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { AuthError, requireSession } from '@/lib/auth-verify';
import { STATIC_DATASET_ASSET, STATIC_SUBJECTS_ASSET, STATIC_TEACHERS_ASSET } from '@/lib/generated-dataset';
import type { DashboardDataset, CohortRecord } from '@/types/dashboard';

type AppEnv = CloudflareEnv & { ASSETS?: { fetch(request: Request): Promise<Response> } };
type DetailRow = number[];
type User = Awaited<ReturnType<typeof requireSession>>;

function indexMap(source: string[], allowed: string[]) {
  const nextIndexes = new Map(allowed.map((value, index) => [value, index]));
  return new Map(source.flatMap((value, index) => {
    const next = nextIndexes.get(value);
    return next === undefined ? [] : [[index, next] as const];
  }));
}

function isInScope(facultad: string, escuela: string, user: User) {
  if (user.role === 'ADMIN' || user.role === 'VICERRECTOR' || user.role === 'AUTORIDAD') return true;
  if (user.facultad !== facultad) return false;
  return user.role !== 'DIRECTOR' || user.escuela === escuela;
}

function canReadAsset(asset: string, role: User['role']) {
  if (asset === STATIC_DATASET_ASSET) return true;
  return role === 'ADMIN' || role === 'VICERRECTOR' || role === 'DIRECTOR';
}

function filterDashboard(data: DashboardDataset, user: User) {
  const allowedSchools = new Set<string>();
  const faculties = data.fs.filter((facultad) => user.role === 'ADMIN' || user.role === 'VICERRECTOR' || user.role === 'AUTORIDAD' || facultad === user.facultad);
  const schools = data.es.filter((escuela) => {
    const allowed = data.fs.some((faculty) => (data.fe[faculty] ?? []).includes(escuela) && isInScope(faculty, escuela, user));
    if (allowed) allowedSchools.add(escuela);
    return allowed;
  });
  const result: DashboardDataset = {
    ...data,
    fs: faculties,
    es: schools,
    fe: Object.fromEntries(faculties.map((faculty) => [faculty, (data.fe[faculty] ?? []).filter((school) => allowedSchools.has(school))])),
    ep: Object.fromEntries(schools.map((school) => [school, data.ep[school] ?? []])),
    pr: [...new Set(schools.flatMap((school) => data.ep[school] ?? []))],
    ag: data.ag.filter((row) => isInScope(row.FACULTAD, row.ESCUELA, user)),
    sc: data.sc.filter((row) => isInScope(row.f, row.e, user)),
    co: (data.co as CohortRecord[]).filter((row) => isInScope(row.facultad, row.escuela, user)),
    sa: [],
    dc: [],
    an: [],
    ac: [],
    dn: [],
  };
  return result;
}

function filterSubjectDetail(data: { an?: string[]; ac?: string[]; sa?: DetailRow[] }, source: DashboardDataset, allowed: DashboardDataset, user: User) {
  const faculties = indexMap(source.fs, allowed.fs);
  const schools = indexMap(source.es, allowed.es);
  const programs = indexMap(source.pr, allowed.pr);
  const rows = (data.sa ?? []).filter((row) => {
    const faculty = source.fs[row[1]];
    const school = source.es[row[2]];
    return typeof faculty === 'string' && typeof school === 'string' && isInScope(faculty, school, user);
  });
  const indexes = [...new Set(rows.map((row) => row[3]))].sort((a, b) => a - b);
  const remap = new Map(indexes.map((index, next) => [index, next]));
  return { an: indexes.map((index) => data.an?.[index] ?? ''), ac: indexes.map((index) => data.ac?.[index] ?? ''), sa: rows.flatMap((row) => {
    const faculty = faculties.get(row[1]); const school = schools.get(row[2]); const program = programs.get(row[4]);
    if (faculty === undefined || school === undefined || program === undefined) return [];
    const copy = [...row]; copy[1] = faculty; copy[2] = school; copy[3] = remap.get(row[3]) ?? 0; copy[4] = program;
    return [copy];
  }) };
}

function filterTeacherDetail(data: { an?: string[]; ac?: string[]; dn?: string[]; dc?: DetailRow[] }, source: DashboardDataset, allowed: DashboardDataset, user: User) {
  const faculties = indexMap(source.fs, allowed.fs);
  const schools = indexMap(source.es, allowed.es);
  const programs = indexMap(source.pr, allowed.pr);
  const rows = (data.dc ?? []).filter((row) => {
    const faculty = source.fs[row[2]];
    const school = source.es[row[3]];
    return typeof faculty === 'string' && typeof school === 'string' && isInScope(faculty, school, user);
  });
  const teacherIndexes = [...new Set(rows.map((row) => row[0]))].sort((a, b) => a - b);
  const subjectIndexes = [...new Set(rows.map((row) => row[4]))].sort((a, b) => a - b);
  const teacherMap = new Map(teacherIndexes.map((index, next) => [index, next]));
  const subjectMap = new Map(subjectIndexes.map((index, next) => [index, next]));
  return {
    an: subjectIndexes.map((index) => data.an?.[index] ?? ''),
    ac: subjectIndexes.map((index) => data.ac?.[index] ?? ''),
    dn: teacherIndexes.map((index) => data.dn?.[index] ?? ''),
    dc: rows.flatMap((row) => {
      const faculty = faculties.get(row[2]); const school = schools.get(row[3]); const program = programs.get(row[5]);
      if (faculty === undefined || school === undefined || program === undefined) return [];
      const copy = [...row]; copy[0] = teacherMap.get(row[0]) ?? 0; copy[2] = faculty; copy[3] = school;
      copy[4] = subjectMap.get(row[4]) ?? 0; copy[5] = program;
      return [copy];
    }),
  };
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

async function loadAsset(pathname: string, requestUrl: string, assets?: AppEnv['ASSETS']) {
  if (process.env.NODE_ENV === 'development') {
    const filePath = path.join(process.cwd(), 'public', pathname.replace(/^\/+/, ''));
    return JSON.parse(await readFile(filePath, 'utf8')) as DashboardDataset & {
      an?: string[]; ac?: string[]; dn?: string[];
      sa?: DetailRow[]; dc?: DetailRow[];
    };
  }
  if (!assets) throw new Error('Cloudflare Assets is unavailable.');
  const response = await assets.fetch(new Request(new URL(pathname, requestUrl), { method: 'GET' }));
  if (!response.ok) throw new Error(`Cloudflare Assets returned ${response.status}.`);
  return await response.json() as DashboardDataset & {
    an?: string[]; ac?: string[]; dn?: string[];
    sa?: DetailRow[]; dc?: DetailRow[];
  };
}

export async function getProtectedDashboardData(request: Request) {
  let user: Awaited<ReturnType<typeof requireSession>>;
  try {
    user = await requireSession(request);
  } catch (error) {
    const authError = error as AuthError;
    return json({ error: authError.message }, authError.status ?? 401);
  }

  const fileName = new URL(request.url).pathname.split('/').at(-1);
  const path = `/data/${fileName}`;
  const paths = new Set([STATIC_DATASET_ASSET, STATIC_SUBJECTS_ASSET, STATIC_TEACHERS_ASSET]);
  if (!fileName || !paths.has(path)) return json({ error: 'Archivo no encontrado.' }, 404);
  if (!canReadAsset(path, user.role)) return json({ error: 'Tu rol no tiene permiso para consultar este conjunto de datos.' }, 403);

  try {
    const assets = process.env.NODE_ENV === 'development'
      ? undefined
      : (getCloudflareContext().env as AppEnv).ASSETS;
    const data = await loadAsset(path, request.url, assets);

    if (path === STATIC_DATASET_ASSET) {
      const scoped = filterDashboard(data, user);
      if (user.role === 'DIRECTOR') {
        scoped.ag = [];
        scoped.sc = [];
      }
      return json(scoped);
    }

    // The detail tables store faculty/school as indexes. Resolve them using the
    // same catalog in the protected summary asset before applying the role.
    const summary = await loadAsset(STATIC_DATASET_ASSET, request.url, assets) as DashboardDataset;
    const allowed = filterDashboard(summary, user);
    return json(path === STATIC_SUBJECTS_ASSET
      ? filterSubjectDetail(data, summary, allowed, user)
      : filterTeacherDetail(data, summary, allowed, user));
  } catch {
    return json({ error: 'No se pudo procesar el conjunto de datos.' }, 500);
  }
}
