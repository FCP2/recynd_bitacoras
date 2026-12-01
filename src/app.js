require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieSession = require('cookie-session');
const methodOverride = require('method-override');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;
const projectRootCandidates = [
  path.join(__dirname, '..'),
  path.join(__dirname, '../..'),
  process.cwd(),
  path.resolve(process.cwd(), '..'),
];
const projectRoot = projectRootCandidates.find((root) => fs.existsSync(path.join(root, 'views'))) || path.join(__dirname, '..');

app.set('view engine', 'ejs');
app.set('views', path.join(projectRoot, 'views'));
app.disable('x-powered-by');

app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(express.json({ limit: '15mb' }));
app.use(methodOverride('_method'));
app.use(express.static(path.join(projectRoot, 'public')));
app.use(cookieSession({
  name: 'recyind_session',
  keys: [process.env.SESSION_SECRET || 'cambia-esta-clave'],
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 8 * 60 * 60 * 1000,
}));

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

app.locals.appName = process.env.APP_NAME || 'RECYIND BitÃ¡cora';
app.locals.formatDate = (date) => new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Mexico_City',
}).format(new Date(date));

app.use(routes);

app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).render('error', {
    title: 'Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'OcurriÃ³ un error inesperado.',
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`RECYIND Bitácora disponible en http://localhost:${PORT}`);
  });
}

module.exports = app;

