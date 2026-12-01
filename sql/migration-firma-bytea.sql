ALTER TABLE servicios ADD COLUMN IF NOT EXISTS firma_data BYTEA;
ALTER TABLE servicios ADD COLUMN IF NOT EXISTS firma_mime_type VARCHAR(100) DEFAULT 'image/png';
ALTER TABLE servicios ALTER COLUMN firma_data_url DROP NOT NULL;

UPDATE servicios
SET firma_data = decode(substring(firma_data_url from ',(.*)$'), 'base64'),
    firma_mime_type = substring(firma_data_url from '^data:([^;]+)')
WHERE firma_data IS NULL
  AND firma_data_url IS NOT NULL
  AND firma_data_url LIKE 'data:%;base64,%';

ALTER TABLE servicios ALTER COLUMN firma_mime_type SET DEFAULT 'image/png';
