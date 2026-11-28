// Igual que con Facebook: la estrategia 'google' se reemplaza por una falsa para no salir a internet.
const passport = require('passport');
const Usuario = require('../../models/usuario');
const { navegador } = require('../support/utils');

function estrategiaFalsa() {
  return {
    authenticate: function (req) {
      if (!req.query.code) return this.redirect('https://accounts.google.test/auth'); // paso 1: ir a Google
      if (req.query.code === 'cancelado') return this.fail({ message: 'No se pudo iniciar sesión con Google.' });
      const self = this;
      Usuario.findOneOrCreateByGoogle({ id: 'g-1', displayName: 'Ana', emails: [{ value: 'ana@example.com', verified: true }] })
        .then(function (u) { self.success(u); })
        .catch(function (e) { self.error(e); });
    }
  };
}

describe('Web: entrar con Google', function () {
  describe('sin Google configurado', function () {
    it('/auth/google no existe (404) y el login no muestra el botón', async function () {
      const n = navegador();
      expect((await n.pedir('/auth/google')).status).toBe(404);
      expect((await n.pedir('/auth/google/callback?code=x')).status).toBe(404);
      const html = await (await n.pedir('/login')).text();
      expect(html).not.toContain('Continuar con Google');
    });
  });

  describe('con la estrategia registrada', function () {
    beforeAll(function () { passport.use('google', estrategiaFalsa()); });
    afterAll(function () { passport.unuse('google'); });

    it('el login muestra el botón y /auth/google redirige a Google', async function () {
      const n = navegador();
      const html = await (await n.pedir('/login')).text();
      expect(html).toContain('Continuar con Google');
      const res = await n.pedir('/auth/google');
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toContain('accounts.google.test');
    });

    it('un callback exitoso crea el usuario, abre sesión y lleva al mapa', async function () {
      const n = navegador();
      const res = await n.pedir('/auth/google/callback?code=ok');
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('/');
      expect(await Usuario.countDocuments({ googleId: 'g-1' })).toBe(1);
      expect((await n.pedir('/')).status).toBe(200); // ya hay sesión: no redirige al login
    });

    it('un callback fallido vuelve al login con un mensaje y sin sesión', async function () {
      const n = navegador();
      const res = await n.pedir('/auth/google/callback?code=cancelado');
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('/login');
      const html = await (await n.pedir('/login')).text();
      expect(html).toContain('No se pudo iniciar sesión con Google.');
      expect((await n.pedir('/')).status).toBe(302);
    });
  });
});
