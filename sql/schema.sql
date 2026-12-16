-- RECYIND Bitácora V1
-- Codificación recomendada de la base: UTF8

CREATE TABLE IF NOT EXISTS empresas (
  id              BIGSERIAL PRIMARY KEY,
  nombre          VARCHAR(150) NOT NULL,
  rfc             VARCHAR(20),
  contacto        VARCHAR(150),
  telefono        VARCHAR(30),
  direccion       TEXT,
  activo          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS plantas (
  id              BIGSERIAL PRIMARY KEY,
  empresa_id      BIGINT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  nombre          VARCHAR(150) NOT NULL,
  direccion       TEXT,
  activo          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usuarios (
  id              BIGSERIAL PRIMARY KEY,
  nombre          VARCHAR(150) NOT NULL,
  correo          VARCHAR(180) UNIQUE,
  rol             VARCHAR(30) NOT NULL DEFAULT 'operador'
                  CHECK (rol IN ('admin','operador','consulta')),
  activo          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS servicios (
  id                    BIGSERIAL PRIMARY KEY,
  folio                 VARCHAR(40) UNIQUE,
  empresa_id            BIGINT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
  planta_id             BIGINT REFERENCES plantas(id) ON DELETE SET NULL,
  tipo_servicio         VARCHAR(30) NOT NULL
                        CHECK (tipo_servicio IN ('organica','inorganica')),
  cantidad_descripcion  TEXT NOT NULL,
  operador_nombre       VARCHAR(150) NOT NULL,
  nombre_receptor       VARCHAR(150) NOT NULL,
  observaciones         TEXT,
  firma_data_url       TEXT,
  firma_data           BYTEA NOT NULL,
  firma_mime_type      VARCHAR(100) NOT NULL DEFAULT 'image/png',
  estatus               VARCHAR(30) NOT NULL DEFAULT 'finalizado'
                        CHECK (estatus IN ('borrador','finalizado','cancelado','corregido')),
  fecha_servicio        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_plantas_empresa ON plantas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_servicios_empresa ON servicios(empresa_id);
CREATE INDEX IF NOT EXISTS idx_servicios_fecha ON servicios(fecha_servicio DESC);
CREATE INDEX IF NOT EXISTS idx_servicios_tipo ON servicios(tipo_servicio);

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
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_empresas_updated_at ON empresas;
CREATE TRIGGER trg_empresas_updated_at BEFORE UPDATE ON empresas
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_plantas_updated_at ON plantas;
CREATE TRIGGER trg_plantas_updated_at BEFORE UPDATE ON plantas
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_usuarios_updated_at ON usuarios;
CREATE TRIGGER trg_usuarios_updated_at BEFORE UPDATE ON usuarios
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_servicios_updated_at ON servicios;
CREATE TRIGGER trg_servicios_updated_at BEFORE UPDATE ON servicios
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_entregas_updated_at ON entregas_material;
CREATE TRIGGER trg_entregas_updated_at BEFORE UPDATE ON entregas_material
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Datos iniciales opcionales. Puedes modificarlos o eliminarlos.
INSERT INTO empresas (nombre)
SELECT 'Empresa de prueba'
WHERE NOT EXISTS (SELECT 1 FROM empresas);

INSERT INTO plantas (empresa_id, nombre)
SELECT e.id, 'Planta principal'
FROM empresas e
WHERE e.nombre = 'Empresa de prueba'
  AND NOT EXISTS (SELECT 1 FROM plantas);
