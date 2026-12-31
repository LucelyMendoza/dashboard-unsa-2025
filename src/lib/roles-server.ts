import 'server-only';

import { UserSession, UserRole, DashboardTab } from '@/types/dashboard';

export const ADMIN_EMAILS = [
  'lmendoza@unsa.edu.pe',
  'wvaldez@unsa.edu.pe',
  'esiug@unsa.edu.pe',
  'jleonq@unsa.edu.pe',
];

/**
 * Registro de correos habilitados y su rol / alcance.
 * Solo los correos listados aquÃ­ pueden entrar al panel tras autenticarse
 * (cualquier correo de Google se autentica, pero se le deja entrar sÃ³lo si
 * aparece en este mapa con un rol asignado).
 */
export const ROLE_MAP: Record<string, Omit<UserSession, 'email'>> = {
  // Administradores: ven todas las vistas de TODO el sistema.
  'lmendoza@unsa.edu.pe': { name: 'Administrador', role: 'ADMIN' },
  'rbellidod@unsa.edu.pe':  { name: 'Administrador', role: 'ADMIN' },
  'vrosas@unsa.edu.pe':  { name: 'Administrador', role: 'ADMIN' },
  'esiug@unsa.edu.pe':    { name: 'Administrador', role: 'ADMIN' },
  'jleonq@unsa.edu.pe':   { name: 'Administrador', role: 'ADMIN' },

  // Rol AUTORIDAD: ve sÃ³lo el Resumen general de TODO (filtros libres).
  'vrac@unsa.edu.pe': { name: 'Autoridad', role: 'AUTORIDAD' },
  'rectorado@unsa.edu.pe': { name: 'Autoridad', role: 'AUTORIDAD' },
  'vrai@unsa.edu.pe': { name: 'Autoridad', role: 'AUTORIDAD' },

  // Decanos: ve Resumen + Escuelas de su facultad (filtro de facultad bloqueado).
  // Los valores de `facultad` deben coincidir EXACTAMENTE con los del dataset
  // (public/data/dashboard-<hash>.json) para que el filtro funcione.
  'fad@unsa.edu.pe':        { name: 'Decano', role: 'DECANO', facultad: 'ADMINISTRACIÃ“N' },
  'fagronomia@unsa.edu.pe': { name: 'Decano', role: 'DECANO', facultad: 'AGRONOMÃA' },
  'fau@unsa.edu.pe':        { name: 'Decano', role: 'DECANO', facultad: 'ARQUITECTURA Y URBANISMO' },
  'fcb@unsa.edu.pe':        { name: 'Decano', role: 'DECANO', facultad: 'CIENCIAS BIOLÃ“GICAS' },
  'fccf@unsa.edu.pe':       { name: 'Decano', role: 'DECANO', facultad: 'CIENCIAS CONTABLES \u00a0Y FINANCIERAS' },
  'educacion@unsa.edu.pe':  { name: 'Decano', role: 'DECANO', facultad: 'CIENCIAS DE LA EDUCACIÃ“N' },
  'fchs@unsa.edu.pe':       { name: 'Decano', role: 'DECANO', facultad: 'CIENCIAS HISTÃ“RICO SOCIALES' },
  'fcnf@unsa.edu.pe':       { name: 'Decano', role: 'DECANO', facultad: 'CIENCIAS NATURALES Y FORMALES' },
  'fderecho@unsa.edu.pe':   { name: 'Decano', role: 'DECANO', facultad: 'DERECHO' },
  'feconomia@unsa.edu.pe':  { name: 'Decano', role: 'DECANO', facultad: 'ECONOMÃA' },
  'fen@unsa.edu.pe':        { name: 'Decano', role: 'DECANO', facultad: 'ENFERMERÃA' },
  'ffh@unsa.edu.pe':        { name: 'Decano', role: 'DECANO', facultad: 'FILOSOFÃA Y HUMANIDADES' },
  'fggm@unsa.edu.pe':       { name: 'Decano', role: 'DECANO', facultad: 'INGENIERÃA GEOLÃ“GICA, GEOFÃSICA Y MINAS' },
  'fic@unsa.edu.pe':        { name: 'Decano', role: 'DECANO', facultad: 'INGENIERÃA CIVIL' },
  'fip@unsa.edu.pe':        { name: 'Decano', role: 'DECANO', facultad: 'INGENIERÃA DE PROCESOS' },
  'fips@unsa.edu.pe':       { name: 'Decano', role: 'DECANO', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS' },
  'facmed@unsa.edu.pe':     { name: 'Decano', role: 'DECANO', facultad: 'MEDICINA' },
  'fprriicc@unsa.edu.pe':   { name: 'Decano', role: 'DECANO', facultad: 'PSICOLOGÃA, RR.II. Y CS. DE LA COMUNICACIÃ“N' },

  // Director de Escuela: fijado a su facultad y escuela (sÃ³lo ve Asignaturas + Docentes).
  // Los valores de `facultad` y `escuela` deben coincidir EXACTAMENTE con los del
  // dataset estÃ¡tico, incluidos acentos y caracteres especiales.
  'administracion@unsa.edu.pe':      { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'ADMINISTRACIÃ“N', escuela: 'ADMINISTRACIÃ“N' },
  'alimentaria@unsa.edu.pe':         { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PROCESOS', escuela: 'INGENIERÃA DE INDUSTRIAS ALIMENTARIAS' },
  'ambiental@unsa.edu.pe':           { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PROCESOS', escuela: 'INGENIERÃA AMBIENTAL' },
  'antropologia@unsa.edu.pe':        { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS HISTÃ“RICO SOCIALES', escuela: 'ANTROPOLOGÃA' },
  'artes@unsa.edu.pe':               { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'FILOSOFÃA Y HUMANIDADES', escuela: 'ARTES' },
  'bancayseguros@unsa.edu.pe':       { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'ADMINISTRACIÃ“N', escuela: 'BANCA Y SEGUROS' },
  'biologia@unsa.edu.pe':            { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS BIOLÃ“GICAS', escuela: 'BIOLOGÃA' },
  'ccomunicacion@unsa.edu.pe':       { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'PSICOLOGÃA, RR.II. Y CS. DE LA COMUNICACIÃ“N', escuela: 'CIENCIAS DE LA COMUNICACIÃ“N' },
  'civil@unsa.edu.pe':               { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA CIVIL', escuela: 'INGENIERÃA CIVIL' },
  'contabilidad@unsa.edu.pe':        { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS CONTABLES \u00a0Y FINANCIERAS', escuela: 'CONTABILIDAD' },
  'dadp@unsa.edu.pe':                { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'DERECHO', escuela: 'DERECHO' },
  'dadpub@unsa.edu.pe':              { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'DERECHO', escuela: 'DERECHO' },
  'dae@unsa.edu.pe':                 { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'ECONOMÃA', escuela: 'ECONOMÃA' },
  'damed@unsa.edu.pe':               { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'MEDICINA', escuela: 'MEDICINA' },
  'enfermeria@unsa.edu.pe':          { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'ENFERMERÃA', escuela: 'ENFERMERÃA' },
  'epcc@unsa.edu.pe':                { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS', escuela: 'CIENCIA DE LA COMPUTACIÃ“N' },
  'epf@unsa.edu.pe':                 { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS NATURALES Y FORMALES', escuela: 'FÃSICA' },
  'epie@unsa.edu.pe':                { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS', escuela: 'INGENIERÃA ELECTRÃ“NICA' },
  'epiel@unsa.edu.pe':               { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS', escuela: 'INGENIERÃA ELÃ‰CTRICA' },
  'epii@unsa.edu.pe':                { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS', escuela: 'INGENIERÃA INDUSTRIAL' },
  'epis@unsa.edu.pe':                { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS', escuela: 'INGENIERÃA DE SISTEMAS' },
  'epit@unsa.edu.pe':                { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS', escuela: 'INGENIERÃA EN TELECOMUNIICACIONES' },
  'fagronomia_secacad@unsa.edu.pe':  { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'AGRONOMÃA', escuela: 'INGENIERÃA AGRONÃ“MICA' },
  'fau_epa@unsa.edu.pe':             { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'ARQUITECTURA Y URBANISMO', escuela: 'ARQUITECTURA' },
  'filosofia@unsa.edu.pe':           { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'FILOSOFÃA Y HUMANIDADES', escuela: 'FILOSOFÃA' },
  'finanzas@unsa.edu.pe':            { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS CONTABLES \u00a0Y FINANCIERAS', escuela: 'FINANZAS' },
  'geofisica@unsa.edu.pe':           { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA GEOLÃ“GICA, GEOFÃSICA Y MINAS', escuela: 'INGENIERÃA GEOFÃSICA' },
  'geologia@unsa.edu.pe':            { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA GEOLÃ“GICA, GEOFÃSICA Y MINAS', escuela: 'INGENIERÃA GEOLÃ“GICA' },
  'gestion@unsa.edu.pe':             { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'ADMINISTRACIÃ“N', escuela: 'GESTIÃ“N' },
  'historia@unsa.edu.pe':            { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS HISTÃ“RICO SOCIALES', escuela: 'HISTORIA' },
  'iquimica@unsa.edu.pe':            { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PROCESOS', escuela: 'INGENIERÃA QUÃMICA' },
  'literatura@unsa.edu.pe':          { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'FILOSOFÃA Y HUMANIDADES', escuela: 'LITERATURA Y LINGÃœÃSTICA' },
  'marketing@unsa.edu.pe':           { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'ADMINISTRACIÃ“N', escuela: 'MARKETING' },
  'matematicas@unsa.edu.pe':         { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS NATURALES Y FORMALES', escuela: 'MATEMÃTICAS' },
  'materiales@unsa.edu.pe':          { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PROCESOS', escuela: 'INGENIERÃA DE MATERIALES' },
  'mecanica@unsa.edu.pe':            { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PRODUCCIÃ“N Y SERVICIOS', escuela: 'INGENIERÃA MECÃNICA' },
  'metalurgia@unsa.edu.pe':          { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA DE PROCESOS', escuela: 'INGENIERÃA METALÃšRGICA' },
  'minas@unsa.edu.pe':               { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA GEOLÃ“GICA, GEOFÃSICA Y MINAS', escuela: 'INGENIERÃA  DE MINAS' },
  'nutricion@unsa.edu.pe':           { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS BIOLÃ“GICAS', escuela: 'CIENCIAS DE LA NUTRICIÃ“N' },
  'pesquera@unsa.edu.pe':            { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS BIOLÃ“GICAS', escuela: 'INGENIERÃA PESQUERA' },
  'psicologia@unsa.edu.pe':          { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'PSICOLOGÃA, RR.II. Y CS. DE LA COMUNICACIÃ“N', escuela: 'PSICOLOGÃA' },
  'quimica@unsa.edu.pe':             { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS NATURALES Y FORMALES', escuela: 'QUÃMICA' },
  'rrii@unsa.edu.pe':                { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'PSICOLOGÃA, RR.II. Y CS. DE LA COMUNICACIÃ“N', escuela: 'RELACIONES INDUSTRIALES' },
  'sanitaria@unsa.edu.pe':           { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'INGENIERÃA CIVIL', escuela: 'INGENIERÃA SANITARIA' },
  'sociologia@unsa.edu.pe':          { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS HISTÃ“RICO SOCIALES', escuela: 'SOCIOLOGÃA' },
  'trabajo_social@unsa.edu.pe':      { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS HISTÃ“RICO SOCIALES', escuela: 'TRABAJO SOCIAL' },
  'turismo@unsa.edu.pe':             { name: 'Director de Escuela', role: 'DIRECTOR', facultad: 'CIENCIAS HISTÃ“RICO SOCIALES', escuela: 'TURISMO Y HOTELERÃA' },
};

export function getUserByEmail(email: string): UserSession | null {
  const normalizedEmail = email.toLowerCase().trim();
  const role = ROLE_MAP[normalizedEmail];
  if (!role) return null;
  return {
    email: normalizedEmail,
    ...role,
  };
}

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.includes(email.toLowerCase().trim());
}

export const TAB_PERMISSIONS: Record<UserRole, DashboardTab[]> = {
  ADMIN: ['resumen', 'comparativas', 'escuelas', 'asignaturas', 'docentes', 'cohortes'],
  VICERRECTOR: ['resumen', 'comparativas', 'escuelas', 'asignaturas', 'docentes', 'cohortes'],
  DECANO: ['resumen', 'comparativas', 'escuelas', 'cohortes'],
  AUTORIDAD: ['resumen', 'comparativas', 'escuelas', 'cohortes'],
  DIRECTOR: ['asignaturas', 'docentes', 'cohortes'],
};

/** Â¿Este rol puede ver la pestaÃ±a indicada? */
export function canViewTab(role: UserRole, tab: DashboardTab): boolean {
  return TAB_PERMISSIONS[role]?.includes(tab) ?? false;
}

/** Devuelve las pestaÃ±as permitidas para el rol, en el orden canÃ³nico del tablero. */
export function getAllowedTabs(role: UserRole): DashboardTab[] {
  const canonical: DashboardTab[] = ['resumen', 'comparativas', 'escuelas', 'asignaturas', 'docentes', 'cohortes'];
  const allowed = TAB_PERMISSIONS[role] ?? [];
  return canonical.filter((t) => allowed.includes(t));
}

