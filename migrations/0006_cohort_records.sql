CREATE TABLE IF NOT EXISTS cohort_records (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  cohort_key       TEXT    NOT NULL UNIQUE,
  facultad         TEXT    NOT NULL,
  escuela          TEXT    NOT NULL,
  promocion        INTEGER NOT NULL,
  ingresantes      INTEGER NOT NULL,
  anio_egreso      INTEGER NOT NULL,
  egresados        INTEGER NOT NULL,
  indicador        REAL    NOT NULL,
  anios_estudiados INTEGER NOT NULL,
  source_file      TEXT,
  imported_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cohort_facultad ON cohort_records(facultad);
CREATE INDEX IF NOT EXISTS idx_cohort_escuela ON cohort_records(escuela);
CREATE INDEX IF NOT EXISTS idx_cohort_promocion ON cohort_records(promocion);
