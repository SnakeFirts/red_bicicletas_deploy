const Usuario = require('../../models/usuario');

exports.PASSWORD = 'clave-de-prueba-123';

exports.crearUsuario = function (extra) {
  return Usuario.create(Object.assign(
    { nombre: 'Tester', email: 'tester@example.com', password: exports.PASSWORD, verificado: true }, extra));
};

// Crea un usuario verificado y devuelve un JWT real pidiéndolo a la API, igual que haría Postman.
exports.obtenerToken = async function () {
  await exports.crearUsuario();
  const res = await fetch(BASE + '/api/auth/authenticate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@example.com', password: exports.PASSWORD })
  });
  return (await res.json()).token;
};

// Cliente mínimo que conserva la cookie de sesión y extrae el token CSRF del HTML.
exports.navegador = function () {
  let cookie = '';
  async function pedir(ruta, opciones) {
    const res = await fetch(BASE + ruta, Object.assign({ redirect: 'manual' }, opciones, {
      headers: Object.assign({}, opciones && opciones.headers, cookie ? { Cookie: cookie } : {})
    }));
    const nueva = res.headers.getSetCookie().map(function (c) { return c.split(';')[0]; });
    if (nueva.length) {
      const mapa = new Map(cookie ? cookie.split('; ').map(function (p) { return p.split(/=(.*)/s).slice(0, 2); }) : []);
      nueva.forEach(function (c) { const i = c.indexOf('='); mapa.set(c.slice(0, i), c.slice(i + 1)); });
      cookie = Array.from(mapa).map(function (e) { return e[0] + '=' + e[1]; }).join('; ');
    }
    return res;
  }
  async function csrf(ruta) {
    const html = await (await pedir(ruta)).text();
    return /name="_csrf" value="([a-f0-9]+)"/.exec(html)[1];
  }
  function form(ruta, campos) {
    return pedir(ruta, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(campos).toString()
    });
  }
  return { pedir, csrf, form };
};
