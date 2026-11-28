// El Graph API de Facebook no se llama en los tests: se reemplaza la estrategia 'facebook-token'
// por una de mentira que acepta un solo token y deja que el resto (modelo, JWT, ruta) corra de verdad.
const passport = require('passport');
const Usuario = require('../../models/usuario');

function estrategiaFalsa() {
  return {
    authenticate: function (req) {
      const token = req.body && req.body.access_token;
      if (!token) return this.fail({ message: 'You should provide access_token' });
      if (token !== 'token-valido-de-facebook') return this.error(new Error('Failed to fetch user profile'));
      const self = this;
      Usuario.findOneOrCreateByFacebook({ id: 'fb-777', displayName: 'Marta', emails: [{ value: 'marta@example.com' }] })
        .then(function (u) { self.success(u); })
        .catch(function (e) { self.error(e); });
    }
  };
}

function pedir(body) {
  return fetch(BASE + '/api/auth/facebook_token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
}

describe('API: POST /api/auth/facebook_token', function () {
  describe('sin Facebook configurado', function () {
    it('responde 501', async function () {
      const res = await pedir({ access_token: 'lo-que-sea' });
      expect(res.status).toBe(501);
    });
  });

  describe('con la estrategia registrada', function () {
    beforeAll(function () { passport.use('facebook-token', estrategiaFalsa()); });
    afterAll(function () { passport.unuse('facebook-token'); });

    it('con un token válido crea el usuario y devuelve un JWT que sirve en la API', async function () {
      const res = await pedir({ access_token: 'token-valido-de-facebook' });
      const cuerpo = await res.json();
      expect(res.status).toBe(200);
      expect(cuerpo.token).toBeDefined();
      expect(cuerpo.usuario.email).toBe('marta@example.com');
      expect(await Usuario.countDocuments({ facebookId: 'fb-777' })).toBe(1);

      const lista = await fetch(BASE + '/api/bicicletas', { headers: { 'x-access-token': cuerpo.token } });
      expect(lista.status).toBe(200);
    });

    it('con un token inválido responde 401 en JSON', async function () {
      const res = await pedir({ access_token: 'token-falso' });
      expect(res.status).toBe(401);
      expect((await res.json()).status).toBe('error');
      expect(await Usuario.countDocuments()).toBe(0);
    });

    it('sin token responde 401', async function () {
      const res = await pedir({});
      expect(res.status).toBe(401);
    });

    it('una cuenta creada con Facebook no puede entrar con /authenticate y contraseña', async function () {
      await pedir({ access_token: 'token-valido-de-facebook' });
      const res = await fetch(BASE + '/api/auth/authenticate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'marta@example.com', password: 'cualquier-clave-123' })
      });
      expect(res.status).toBe(401);
    });
  });
});
