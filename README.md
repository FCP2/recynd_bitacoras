# RECYIND BitÃƒÆ’Ã‚Â¡cora V1

Sistema web mÃƒÆ’Ã‚Â³vil para registrar servicios de recolecciÃƒÆ’Ã‚Â³n de basura orgÃƒÆ’Ã‚Â¡nica e inorgÃƒÆ’Ã‚Â¡nica.

## Stack
- Node.js + Express
- PostgreSQL
- EJS / HTML5
- Tailwind CSS (CDN)
- Bootstrap Icons
- Signature Pad para firma tÃƒÆ’Ã‚Â¡ctil

## 1. Instalar dependencias
```bash
npm install
```

## 2. Configurar `.env`
Edita `.env` y coloca tu External Database URL:
```env
DATABASE_URL=postgresql://...
usuario_Admin=admin
token_admin=coloca-un-token-seguro
user_estandar=usuario_captura_recyind
token_estandar=coloca-un-token-seguro
```
Si tu proveedor exige SSL, conserva `?sslmode=require` al final de la URL.

El usuario administrador entra al panel `/admin` para agregar empresas, plantas/ubicaciones y eliminar servicios. El usuario estÃƒÆ’Ã‚Â¡ndar entra directamente a `/servicios/nuevo` para registrar servicios.


## 3. Crear tablas
```bash
npm run db:init
```
El SQL completo tambiÃƒÆ’Ã‚Â©n estÃƒÆ’Ã‚Â¡ disponible en `sql/schema.sql`.

## 4. Ejecutar pruebas locales
```bash
npm run dev
```
Abre:
`http://localhost:3000`

## Flujo V1
1. Elegir empresa y planta.
2. Elegir basura orgÃƒÆ’Ã‚Â¡nica o inorgÃƒÆ’Ã‚Â¡nica.
3. Capturar cantidad como texto libre.
4. Capturar nombre del operador.
5. Agregar observaciones.
6. Capturar nombre del receptor y firma con el dedo.\n7. Enviar la fotografÃƒÂ­a al grupo de WhatsApp de RECYIND.
8. Finalizar; se genera el folio automÃƒÆ’Ã‚Â¡ticamente.
9. Consultar historial e imprimir/guardar el comprobante como PDF desde el navegador.

## Privacidad
`.env` estÃƒÆ’Ã‚Â¡ excluido por `.gitignore`. No subas credenciales a GitHub.

## ProducciÃƒÆ’Ã‚Â³n






