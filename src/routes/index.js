const express = require('express');
const pool = require('../db/pool');
const { buildFolio } = require('../utils/folio');
const { authenticate, requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect(req.session.user.rol === 'admin' ? '/admin' : '/servicios/nuevo');
  res.render('login', { title: 'Ingresar', error: null, returnTo: req.query.returnTo || '' });
});

router.post('/login', (req, res) => {
  const account = authenticate(req.body.user?.trim(), req.body.token);
  if (!account) {
    return res.status(401).render('login', {
      title: 'Ingresar',
      error: 'Usuario o token incorrectos.',
      returnTo: req.body.returnTo || '',
    });
  }
  req.session = { user: account };
  const safeReturnTo = req.body.returnTo?.startsWith('/') && !req.body.returnTo.startsWith('//') ? req.body.returnTo : null;
  res.redirect(safeReturnTo || (account.rol === 'admin' ? '/admin' : '/servicios/nuevo'));
});

router.post('/logout', requireAuth, (req, res) => {
  req.session = null;
  res.redirect('/login');
});

router.use(requireAuth);

router.get('/', (req, res) => {
  res.redirect(req.session.user.rol === 'admin' ? '/admin' : '/servicios/nuevo');
});

router.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const [empresas, plantas, servicios] = await Promise.all([
      pool.query('SELECT id, nombre, rfc FROM empresas WHERE activo=true ORDER BY nombre'),
      pool.query('SELECT id, empresa_id, nombre, direccion FROM plantas WHERE activo=true ORDER BY nombre'),
      pool.query(`SELECT s.id, s.folio, s.cantidad_descripcion, s.fecha_servicio, e.nombre AS empresa
                  FROM servicios s JOIN empresas e ON e.id=s.empresa_id
                  ORDER BY s.fecha_servicio DESC LIMIT 100`),
    ]);
    res.render('admin', { title: 'Administración', empresas: empresas.rows, plantas: plantas.rows, servicios: servicios.rows, mensaje: req.query.mensaje || null, error: req.query.error || null });
  } catch (err) { next(err); }
});

router.post('/admin/empresas', requireAdmin, async (req, res, next) => {
  try {
    const { nombre, rfc } = req.body;
    if (!nombre?.trim()) return res.redirect('/admin?error=El nombre de la empresa es obligatorio.');
    await pool.query('INSERT INTO empresas (nombre, rfc) VALUES ($1, $2)', [nombre.trim(), rfc?.trim() || null]);
    res.redirect('/admin?mensaje=Empresa agregada correctamente.');
  } catch (err) { next(err); }
});

router.post('/admin/plantas', requireAdmin, async (req, res, next) => {
  try {
    const { empresa_id, nombre, direccion } = req.body;
    if (!empresa_id || !nombre?.trim()) return res.redirect('/admin?error=Selecciona una empresa y escribe el nombre de la planta.');
    await pool.query('INSERT INTO plantas (empresa_id, nombre, direccion) VALUES ($1, $2, $3)', [empresa_id, nombre.trim(), direccion?.trim() || null]);
    res.redirect('/admin?mensaje=Planta o ubicación agregada correctamente.');
  } catch (err) { next(err); }
});

router.post('/admin/empresas/:id/editar', requireAdmin, async (req, res, next) => {
  try {
    if (!req.body.nombre?.trim()) return res.redirect('/admin?error=El nombre de la empresa es obligatorio.');
    const result = await pool.query('UPDATE empresas SET nombre=$1, rfc=$2 WHERE id=$3 RETURNING id', [req.body.nombre.trim(), req.body.rfc?.trim() || null, req.params.id]);
    res.redirect(result.rowCount ? '/admin?mensaje=Empresa actualizada correctamente.' : '/admin?error=No se encontró la empresa.');
  } catch (err) { next(err); }
});

router.post('/admin/plantas/:id/editar', requireAdmin, async (req, res, next) => {
  try {
    if (!req.body.nombre?.trim()) return res.redirect('/admin?error=El nombre de la planta es obligatorio.');
    const result = await pool.query('UPDATE plantas SET nombre=$1, direccion=$2 WHERE id=$3 RETURNING id', [req.body.nombre.trim(), req.body.direccion?.trim() || null, req.params.id]);
    res.redirect(result.rowCount ? '/admin?mensaje=Planta o ubicación actualizada correctamente.' : '/admin?error=No se encontró la planta.');
  } catch (err) { next(err); }
});

router.post('/admin/empresas/:id/eliminar', requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM empresas WHERE id=$1', [req.params.id]);
    res.redirect('/admin?mensaje=Empresa eliminada correctamente.');
  } catch (err) {
    if (err.code === '23503') return res.redirect('/admin?error=No se puede eliminar la empresa porque tiene servicios registrados.');
    next(err);
  }
});

router.post('/admin/plantas/:id/eliminar', requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM plantas WHERE id=$1', [req.params.id]);
    res.redirect('/admin?mensaje=Planta o ubicación eliminada correctamente.');
  } catch (err) { next(err); }
});

router.post('/admin/servicios/:id/eliminar', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM servicios WHERE id=$1 RETURNING id', [req.params.id]);
    res.redirect(result.rowCount ? '/admin?mensaje=Servicio eliminado correctamente.' : '/admin?error=No se encontró el servicio.');
  } catch (err) { next(err); }
});

router.get('/entregas/nuevo', async (_req, res, next) => {
  try {
    const empresas = await pool.query('SELECT id, nombre FROM empresas WHERE activo=true ORDER BY nombre');
    const plantas = await pool.query('SELECT id, empresa_id, nombre FROM plantas WHERE activo=true ORDER BY nombre');
    res.render('entrega-form', { title: 'Entrega de material', empresas: empresas.rows, plantas: plantas.rows });
  } catch (err) { next(err); }
});

router.post('/entregas', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const {
      empresa_id, planta_id, material, cantidad, unidad, observaciones,
      fecha_hora_ingreso, requiere_devolucion, nombre_receptor, firma_data_url,
    } = req.body;
    if (!empresa_id || !material?.trim() || !cantidad || Number(cantidad) <= 0 || !unidad ||
        !nombre_receptor?.trim() || !firma_data_url?.trim()) {
      return res.status(400).render('error', {
        title: 'Faltan datos',
        message: 'Completa empresa, material, cantidad, unidad, persona que recibe y firma.',
      });
    }
    const firmaMatch = firma_data_url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!firmaMatch) return res.status(400).render('error', { title: 'Firma inválida', message: 'La firma no tiene un formato válido.' });
    const firmaData = Buffer.from(firmaMatch[2], 'base64');
    await client.query('BEGIN');
    const inserted = await client.query(`
      INSERT INTO entregas_material (
        empresa_id, planta_id, material, cantidad, unidad, observaciones,
        fecha_hora_ingreso, requiere_devolucion, nombre_receptor, firma_data,
        firma_mime_type, usuario_registro
      ) VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::timestamptz,NOW()),$8,$9,$10,$11,$12)
      RETURNING id, fecha_hora_ingreso
    `, [
      empresa_id, planta_id || null, material.trim(), Number(cantidad), unidad,
      observaciones?.trim() || null, fecha_hora_ingreso || null,
      requiere_devolucion === 'true', nombre_receptor.trim(), firmaData,
      firmaMatch[1], req.session.user.user,
    ]);
    const entrega = inserted.rows[0];
    const folio = `ENT-${new Date(entrega.fecha_hora_ingreso).getFullYear()}-${String(entrega.id).padStart(6, '0')}`;
    await client.query('UPDATE entregas_material SET folio=$1 WHERE id=$2', [folio, entrega.id]);
    await client.query('COMMIT');
    res.redirect(`/entregas/${entrega.id}?creado=1`);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally { client.release(); }
});

router.get('/entregas/:id', async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT e.*, c.nombre AS empresa, p.nombre AS planta,
             CASE WHEN e.firma_data IS NOT NULL
               THEN 'data:' || COALESCE(e.firma_mime_type, 'image/png') || ';base64,' || encode(e.firma_data, 'base64')
             END AS firma_src
      FROM entregas_material e
      JOIN empresas c ON c.id=e.empresa_id
      LEFT JOIN plantas p ON p.id=e.planta_id
      WHERE e.id=$1
    `, [req.params.id]);
    if (!result.rowCount) return res.status(404).render('error', { title: 'No encontrado', message: 'Entrega no encontrada.' });
    res.render('entrega-detalle', { title: result.rows[0].folio || 'Entrega', entrega: result.rows[0], creado: req.query.creado === '1' });
  } catch (err) { next(err); }
});

router.get('/admin/entregas', requireAdmin, async (req, res, next) => {
  try {
    const { empresa, estatus, desde, hasta } = req.query;
    const where = ['1=1'];
    const params = [];
    if (empresa) { params.push(empresa); where.push(`e.empresa_id=$${params.length}`); }
    if (estatus) { params.push(estatus); where.push(`e.estatus=$${params.length}`); }
    if (desde) { params.push(desde); where.push(`e.fecha_hora_ingreso::date >= $${params.length}::date`); }
    if (hasta) { params.push(hasta); where.push(`e.fecha_hora_ingreso::date <= $${params.length}::date`); }
    const [entregas, empresas] = await Promise.all([
      pool.query(`SELECT e.id, e.folio, e.material, e.cantidad, e.unidad, e.fecha_hora_ingreso,
                         e.estatus, e.requiere_devolucion, e.nombre_receptor,
                         c.nombre AS empresa, p.nombre AS planta
                  FROM entregas_material e
                  JOIN empresas c ON c.id=e.empresa_id
                  LEFT JOIN plantas p ON p.id=e.planta_id
                  WHERE ${where.join(' AND ')}
                  ORDER BY e.fecha_hora_ingreso DESC LIMIT 500`, params),
      pool.query('SELECT id, nombre FROM empresas WHERE activo=true ORDER BY nombre'),
    ]);
    res.render('admin-entregas', { title: 'Reporte de entregas', entregas: entregas.rows, empresas: empresas.rows, filtros: req.query, mensaje: req.query.mensaje || null, error: req.query.error || null });
  } catch (err) { next(err); }
});

router.post('/admin/entregas/:id/devuelta', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query("UPDATE entregas_material SET estatus='devuelto', fecha_hora_devolucion=NOW() WHERE id=$1 RETURNING id", [req.params.id]);
    res.redirect(result.rowCount ? '/admin/entregas?mensaje=Entrega marcada como devuelta.' : '/admin/entregas?error=No se encontró la entrega.');
  } catch (err) { next(err); }
});

router.post('/admin/entregas/:id/eliminar', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM entregas_material WHERE id=$1 RETURNING id', [req.params.id]);
    res.redirect(result.rowCount ? '/admin/entregas?mensaje=Entrega eliminada correctamente.' : '/admin/entregas?error=No se encontró la entrega.');
  } catch (err) { next(err); }
});

router.get('/dashboard', async (req, res, next) => {
  try {
    const statsQ = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE tipo_servicio='organica')::int AS organica,
        COUNT(*) FILTER (WHERE tipo_servicio='inorganica')::int AS inorganica,
        COUNT(*) FILTER (WHERE fecha_servicio::date = CURRENT_DATE)::int AS hoy
      FROM servicios
      WHERE estatus <> 'cancelado'
    `);

    const recentQ = await pool.query(`
      SELECT s.id, s.folio, s.tipo_servicio, s.cantidad_descripcion,
             s.operador_nombre, s.nombre_receptor, s.fecha_servicio,
             e.nombre AS empresa, p.nombre AS planta
      FROM servicios s
      JOIN empresas e ON e.id = s.empresa_id
      LEFT JOIN plantas p ON p.id = s.planta_id
      ORDER BY s.fecha_servicio DESC
      LIMIT 10
    `);

    res.render('dashboard', {
      title: 'Inicio',
      stats: statsQ.rows[0],
      servicios: recentQ.rows,
    });
  } catch (err) { next(err); }
});

router.get('/servicios/nuevo', async (_req, res, next) => {
  try {
    const empresas = await pool.query('SELECT id, nombre FROM empresas WHERE activo=true ORDER BY nombre');
    const plantas = await pool.query('SELECT id, empresa_id, nombre FROM plantas WHERE activo=true ORDER BY nombre');
    res.render('servicio-form', { title: 'Nuevo servicio', empresas: empresas.rows, plantas: plantas.rows });
  } catch (err) { next(err); }
});

router.post('/servicios', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const {
      empresa_id, planta_id, tipo_servicio, cantidad_descripcion,
      operador_nombre, nombre_receptor, observaciones, firma_data_url, fecha_servicio,
    } = req.body;

    if (!empresa_id || !tipo_servicio || !cantidad_descripcion?.trim() ||
        !operador_nombre?.trim() || !nombre_receptor?.trim() || !firma_data_url?.trim()) {
      return res.status(400).render('error', {
        title: 'Faltan datos',
        message: 'Completa empresa, tipo de servicio, cantidad, operador, receptor y firma.',
      });
    }

    const firmaMatch = firma_data_url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!firmaMatch) return res.status(400).render('error', { title: 'Firma inválida', message: 'La firma no tiene un formato válido.' });
    const firmaData = Buffer.from(firmaMatch[2], 'base64');
    const firmaMimeType = firmaMatch[1];

    await client.query('BEGIN');
    const inserted = await client.query(`
      INSERT INTO servicios (
        empresa_id, planta_id, tipo_servicio, cantidad_descripcion,
        operador_nombre, nombre_receptor, observaciones, firma_data, firma_mime_type, fecha_servicio
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10::timestamptz,NOW()))
      RETURNING id, fecha_servicio
    `, [
      empresa_id,
      planta_id || null,
      tipo_servicio,
      cantidad_descripcion.trim(),
      operador_nombre.trim(),
      nombre_receptor.trim(),
      observaciones?.trim() || null,
      firmaData,
      firmaMimeType,
      fecha_servicio || null,
    ]);

    const servicio = inserted.rows[0];
    const folio = buildFolio(servicio.id, new Date(servicio.fecha_servicio));
    await client.query('UPDATE servicios SET folio=$1 WHERE id=$2', [folio, servicio.id]);

    await client.query('COMMIT');
    res.redirect(`/servicios/${servicio.id}?creado=1`);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

router.get('/servicios', async (req, res, next) => {
  try {
    const { empresa, tipo, desde, hasta } = req.query;
    const where = ["s.estatus <> 'cancelado'"];
    const params = [];

    if (empresa) { params.push(empresa); where.push(`s.empresa_id = $${params.length}`); }
    if (tipo) { params.push(tipo); where.push(`s.tipo_servicio = $${params.length}`); }
    if (desde) { params.push(desde); where.push(`s.fecha_servicio::date >= $${params.length}::date`); }
    if (hasta) { params.push(hasta); where.push(`s.fecha_servicio::date <= $${params.length}::date`); }

    const servicios = await pool.query(`
      SELECT s.id, s.folio, s.tipo_servicio, s.cantidad_descripcion,
             s.operador_nombre, s.nombre_receptor, s.fecha_servicio,
             e.nombre AS empresa, p.nombre AS planta
      FROM servicios s
      JOIN empresas e ON e.id=s.empresa_id
      LEFT JOIN plantas p ON p.id=s.planta_id
      WHERE ${where.join(' AND ')}
      ORDER BY s.fecha_servicio DESC
      LIMIT 250
    `, params);

    const empresas = await pool.query('SELECT id, nombre FROM empresas WHERE activo=true ORDER BY nombre');
    res.render('servicios-lista', {
      title: 'Historial', servicios: servicios.rows, empresas: empresas.rows, filtros: req.query,
    });
  } catch (err) { next(err); }
});

router.get('/servicios/:id', async (req, res, next) => {
  try {
    const servicioQ = await pool.query(`
      SELECT s.*, e.nombre AS empresa, p.nombre AS planta,
             CASE WHEN s.firma_data IS NOT NULL
               THEN 'data:' || COALESCE(s.firma_mime_type, 'image/png') || ';base64,' || encode(s.firma_data, 'base64')
               ELSE s.firma_data_url
             END AS firma_src
      FROM servicios s
      JOIN empresas e ON e.id=s.empresa_id
      LEFT JOIN plantas p ON p.id=s.planta_id
      WHERE s.id=$1
    `, [req.params.id]);
    if (!servicioQ.rowCount) return res.status(404).render('error', { title: 'No encontrado', message: 'Servicio no encontrado.' });
    res.render('servicio-detalle', {
      title: servicioQ.rows[0].folio || 'Servicio', servicio: servicioQ.rows[0],
      creado: req.query.creado === '1',
    });
  } catch (err) { next(err); }
});

router.get('/firmas/:id', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT firma_data, firma_mime_type, firma_data_url FROM servicios WHERE id=$1', [req.params.id]);
    if (!result.rowCount) return res.sendStatus(404);
    const firma = result.rows[0];
    if (firma.firma_data) {
      res.type(firma.firma_mime_type || 'image/png');
      return res.send(firma.firma_data);
    }
    if (firma.firma_data_url) {
      const match = firma.firma_data_url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        res.type(match[1]);
        return res.send(Buffer.from(match[2], 'base64'));
      }
    }
    return res.sendStatus(404);
  } catch (err) { next(err); }
});

router.get('/api/plantas', async (req, res, next) => {
  try {
    const q = await pool.query('SELECT id, nombre FROM plantas WHERE empresa_id=$1 AND activo=true ORDER BY nombre', [req.query.empresa_id]);
    res.json(q.rows);
  } catch (err) { next(err); }
});

module.exports = router;




