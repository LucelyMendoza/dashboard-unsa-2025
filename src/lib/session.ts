import type { UserSession } from '@/types/dashboard';

export interface RoleScope {
  facultad: string;
  escuela: string;
  lockFacultad: boolean;
  lockEscuela: boolean;
}

export function getRoleScope(session: UserSession): RoleScope {
  switch (session.role) {
    case 'DIRECTOR':
      return { facultad: session.facultad || 'ALL', escuela: session.escuela || 'ALL', lockFacultad: true, lockEscuela: true };
    case 'DECANO':
      return { facultad: session.facultad || 'ALL', escuela: 'ALL', lockFacultad: true, lockEscuela: false };
    default:
      return { facultad: 'ALL', escuela: 'ALL', lockFacultad: false, lockEscuela: false };
  }
}

export const ROLE_LABELS: Record<UserSession['role'], string> = {
  ADMIN: 'Administrador/a',
  VICERRECTOR: 'Vicerrectorado Académico',
  DECANO: 'Decanato',
  AUTORIDAD: 'Autoridad',
  DIRECTOR: 'Dirección de Escuela',
};
