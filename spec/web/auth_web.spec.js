const Usuario = require('../../models/usuario');
const Token = require('../../models/token');
const mailer = require('../../config/mailer');
const { crearUsuario, navegador, PASSWORD } = require('../support/utils');

describe('Flujo web con Passport', function () {
  let nav;
  beforeEach(function () { nav = navegador(); mailer.bandeja.length = 0; });

  describe('rutas protegidas', function () {
    it('escribir la URL del mapa sin sesión redirige al login', async function () {
      const res = await nav.pedir('/');
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('/login');
    });

    it('la lista de bicicletas tampoco es accesible sin sesión', async function () {
      expect((await nav.pedir('/bicicletas/datos')).status).toBe(302);
      expect((await nav.pedir('/bicicletas/datos', { headers: { Accept: 'application/json' } })).status).toBe(401);
    });

    it('las vistas de login, registro y recuperación son públicas', async function () {
      for (const ruta of ['/login', '/registro', '/forgot-password', '/token/resend']) {
        expect((await nav.pedir(ruta)).status).toBe(200);
      }
    });
  });

  describe('login', function () {
    it('con credenciales correctas entra y ve el mapa', async function () {
      await crearUsuario();
      const csrf = await nav.csrf('/login');
      const res = await nav.form('/login', { _csrf: csrf, email: 'tester@example.com', password: PASSWORD });
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('/');
      expect((await nav.pedir('/')).status).toBe(200);
    });

    it('con password incorrecto muestra el error y no entra', async function () {
      await crearUsuario();
      const csrf = await nav.csrf('/login');
      const res = await nav.form('/login', { _csrf: csrf, email: 'tester@example.com', password: 'incorrecta-123' });
      expect(res.status).toBe(401);
      expect(await res.text()).toContain('Email o contraseña incorrectos');
      expect((await nav.pedir('/')).status).toBe(302);
    });

    it('con cuenta sin verificar no entra', async function () {
      await crearUsuario({ verificado: false });
      const csrf = await nav.csrf('/login');
      const res = await nav.form('/login', { _csrf: csrf, email: 'tester@example.com', password: PASSWORD });
      expect(res.status).toBe(401);
      expect(await res.text()).toContain('no está verificada');
    });

    it('sin token CSRF el POST es rechazado con 403', async function () {
      await crearUsuario();
      await nav.csrf('/login');
      const res = await nav.form('/login', { email: 'tester@example.com', password: PASSWORD });
      expect(res.status).toBe(403);
    });

    it('logout cierra la sesión', async function () {
      await crearUsuario();
      let csrf = await nav.csrf('/login');
      await nav.form('/login', { _csrf: csrf, email: 'tester@example.com', password: PASSWORD });
      csrf = await nav.csrf('/');
      await nav.form('/logout', { _csrf: csrf });
      expect((await nav.pedir('/')).status).toBe(302);
    });
  });

  describe('registro y verificación por correo', function () {
    it('registra, envía el correo con el link, verifica y permite entrar', async function () {
      let csrf = await nav.csrf('/registro');
      const res = await nav.form('/registro', { _csrf: csrf, nombre: 'Ana', email: 'ana@example.com', password: PASSWORD, confirmacion: PASSWORD });
      expect(res.status).toBe(200);

      let u = await Usuario.findOne({ email: 'ana@example.com' });
      expect(u.verificado).toBeFalse();
      expect(mailer.bandeja.length).toBe(1);
      const link = /\/token\/confirmation\/([a-f0-9]+)/.exec(mailer.bandeja[0].text);
      expect(link).not.toBeNull();
      expect(await Token.countDocuments({ _userId: u._id })).toBe(1);

      expect((await nav.pedir(link[0])).status).toBe(302);
      u = await Usuario.findOne({ email: 'ana@example.com' });
      expect(u.verificado).toBeTrue();
      expect(await Token.countDocuments({ _userId: u._id })).toBe(0);

      csrf = await nav.csrf('/login');
      const login = await nav.form('/login', { _csrf: csrf, email: 'ana@example.com', password: PASSWORD });
      expect(login.status).toBe(302);
    });

    it('un link de verificación inventado devuelve 400', async function () {
      expect((await nav.pedir('/token/confirmation/' + 'a'.repeat(64))).status).toBe(400);
    });

    it('no revela si un email ya está registrado', async function () {
      await crearUsuario();
      const csrf = await nav.csrf('/registro');
      const res = await nav.form('/registro', { _csrf: csrf, nombre: 'X', email: 'tester@example.com', password: PASSWORD, confirmacion: PASSWORD });
      expect(res.status).toBe(200);
      expect(await Usuario.countDocuments({ email: 'tester@example.com' })).toBe(1);
    });

    it('valida que las contraseñas coincidan', async function () {
      const csrf = await nav.csrf('/registro');
      const res = await nav.form('/registro', { _csrf: csrf, nombre: 'Ana', email: 'ana@example.com', password: PASSWORD, confirmacion: 'distinta-123' });
      expect(res.status).toBe(400);
      expect(await Usuario.countDocuments()).toBe(0);
    });
  });

  describe('recuperar contraseña', function () {
    it('envía el link, permite cambiarla y el link no se puede reutilizar', async function () {
      await crearUsuario();
      let csrf = await nav.csrf('/forgot-password');
      await nav.form('/forgot-password', { _csrf: csrf, email: 'tester@example.com' });
      expect(mailer.bandeja.length).toBe(1);
      const ruta = /\/reset-password\/[a-f0-9]+/.exec(mailer.bandeja[0].text)[0];

      csrf = await nav.csrf(ruta);
      const nueva = 'nueva-clave-456';
      expect((await nav.form(ruta, { _csrf: csrf, password: nueva, confirmacion: nueva })).status).toBe(302);

      const u = await Usuario.findOne({ email: 'tester@example.com' });
      expect(await u.validPassword(nueva)).toBeTrue();
      expect(u.passwordResetToken).toBeUndefined();
      expect((await nav.pedir(ruta)).status).toBe(400);
    });

    it('un email inexistente da la misma respuesta y no envía correo', async function () {
      const csrf = await nav.csrf('/forgot-password');
      const res = await nav.form('/forgot-password', { _csrf: csrf, email: 'nadie@example.com' });
      expect(res.status).toBe(200);
      expect(mailer.bandeja.length).toBe(0);
    });
  });
});
