export function normalizeCohortLabel(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('es');
}

export function cohortKey(row: { escuela: string; promocion: number }) {
  const school = normalizeCohortLabel(row.escuela).replace(/[^A-Z0-9]/g, '');
  return `${school}|${row.promocion}`;
}
