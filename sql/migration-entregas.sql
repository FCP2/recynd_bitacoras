CREATE TABLE IF NOT EXISTS entregas_material (
  id                    BIGSERIAL PRIMARY KEY,
  folio                 VARCHAR(40) UNIQUE,
  empresa_id            BIGINT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
  planta_id             BIGINT REFERENCES plantas(id) ON DELETE SET NULL,
  material              VARCHAR(150) NOT NULL,
  cantidad              NUMERIC(12,2) NOT NULL CHECK (cantidad > 0),
  unidad                VARCHAR(40) NOT NULL,
  observaciones         TEXT,
  fecha_hora_ingreso    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  requiere_devolucion   BOOLEAN NOT NULL DEFAULT TRUE,
  estatus               VARCHAR(30) NOT NULL DEFAULT 'pendiente'
                        CHECK (estatus IN ('pendiente','devuelto')),
  fecha_hora_devolucion TIMESTAMPTZ,
  nombre_receptor       VARCHAR(150) NOT NULL,
  firma_data            BYTEA NOT NULL,
  firma_mime_type       VARCHAR(100) NOT NULL DEFAULT 'image/png',
  usuario_registro      VARCHAR(150),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entregas_empresa ON entregas_material(empresa_id);
CREATE INDEX IF NOT EXISTS idx_entregas_fecha ON entregas_material(fecha_hora_ingreso DESC);
CREATE INDEX IF NOT EXISTS idx_entregas_estatus ON entregas_material(estatus);

DROP TRIGGER IF EXISTS trg_entregas_updated_at ON entregas_material;
CREATE TRIGGER trg_entregas_updated_at BEFORE UPDATE ON entregas_material
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
