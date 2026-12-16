import type { DashboardTab, UserRole } from '@/types/dashboard';

export const TAB_PERMISSIONS: Record<UserRole, DashboardTab[]> = {
  ADMIN: ['resumen', 'comparativas', 'escuelas', 'asignaturas', 'docentes', 'cohortes'],
  VICERRECTOR: ['resumen', 'comparativas', 'escuelas', 'asignaturas', 'docentes', 'cohortes'],
  DECANO: ['resumen', 'comparativas', 'escuelas', 'cohortes'],
  AUTORIDAD: ['resumen', 'comparativas', 'escuelas', 'cohortes'],
  DIRECTOR: ['asignaturas', 'docentes', 'cohortes'],
};

export function canViewTab(role: UserRole, tab: DashboardTab): boolean {
  return TAB_PERMISSIONS[role]?.includes(tab) ?? false;
}

export function getAllowedTabs(role: UserRole): DashboardTab[] {
  const canonical: DashboardTab[] = ['resumen', 'comparativas', 'escuelas', 'asignaturas', 'docentes', 'cohortes'];
  const allowed = TAB_PERMISSIONS[role] ?? [];
  return canonical.filter((tab) => allowed.includes(tab));
}
