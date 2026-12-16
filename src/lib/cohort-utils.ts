export function cohortKey(row: { escuela: string; promocion: number }) {
  const school = row.escuela.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  return `${school}|${row.promocion}`;
}
