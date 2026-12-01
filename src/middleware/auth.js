function getConfiguredCredentials() {
  return {
    admin: {
      user: process.env.usuario_Admin || process.env.USUARIO_ADMIN,
      token: process.env.token_admin || process.env.TOKEN_ADMIN,
    },
    estandar: {
      user: process.env.user_estandar || process.env.USER_ESTANDAR,
      token: process.env.token_estandar || process.env.TOKEN_ESTANDAR,
    },
  };
}

function authenticate(user, token) {
  const credentials = getConfiguredCredentials();
  for (const [rol, account] of Object.entries(credentials)) {
    if (account.user && account.token && user === account.user && token === account.token) {
      return { user, rol };
    }
  }
  return null;
}

function requireAuth(req, res, next) {
  if (req.session.user) return next();
  return res.redirect(`/login?returnTo=${encodeURIComponent(req.originalUrl)}`);
}

function requireAdmin(req, res, next) {
  if (req.session.user?.rol === 'admin') return next();
  return res.status(403).render('error', {
    title: 'Acceso restringido',
    message: 'Esta sección solo está disponible para el usuario administrador.',
  });
}

module.exports = { authenticate, requireAuth, requireAdmin };
