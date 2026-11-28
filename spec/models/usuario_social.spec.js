const Usuario = require('../../models/usuario');
const { crearUsuario, PASSWORD } = require('../support/utils');

const perfilGoogle = function (extra) {
  return Object.assign({
    id: 'google-123', displayName: 'Ana Pérez',
    emails: [{ value: 'Ana@Example.com', verified: true }]
  }, extra);
};

describe('Usuario: login social', function () {
  describe('findOneOrCreateByGoogle', function () {
    it('crea un usuario nuevo, verificado y sin contraseña', async function () {
      const u = await Usuario.findOneOrCreateByGoogle(perfilGoogle());
      expect(u.googleId).toBe('google-123');
      expect(u.email).toBe('ana@example.com');
      expect(u.nombre).toBe('Ana Pérez');
      expect(u.verificado).toBeTrue();
      expect(u.password).toBeUndefined();
      expect(await u.validPassword('cualquier-cosa')).toBeFalse();
    });

    it('si el usuario ya entró con Google lo reutiliza (no duplica)', async function () {
      const a = await Usuario.findOneOrCreateByGoogle(perfilGoogle());
      const b = await Usuario.findOneOrCreateByGoogle(perfilGoogle());
      expect(String(b._id)).toBe(String(a._id));
      expect(await Usuario.countDocuments()).toBe(1);
    });

    it('enlaza con una cuenta local verificada del mismo email y conserva su contraseña', async function () {
      const local = await crearUsuario({ email: 'ana@example.com' });
      const u = await Usuario.findOneOrCreateByGoogle(perfilGoogle());
      expect(String(u._id)).toBe(String(local._id));
      expect(u.googleId).toBe('google-123');
      expect(await u.validPassword(PASSWORD)).toBeTrue();
      expect(await Usuario.countDocuments()).toBe(1);
    });

    it('si la cuenta local nunca se verificó, la verifica y le borra la contraseña', async function () {
      await crearUsuario({ email: 'ana@example.com', verificado: false });
      const u = await Usuario.findOneOrCreateByGoogle(perfilGoogle());
      expect(u.verificado).toBeTrue();
      expect(u.password).toBeUndefined();
      expect(await u.validPassword(PASSWORD)).toBeFalse();
    });

    it('rechaza un perfil sin email o con el email sin verificar', async function () {
      const sinEmail = await Usuario.findOneOrCreateByGoogle(perfilGoogle({ emails: [] })).catch(function (e) { return e; });
      expect(sinEmail instanceof Error).toBeTrue();
      const sinVerificar = await Usuario.findOneOrCreateByGoogle(
        perfilGoogle({ emails: [{ value: 'ana@example.com', verified: false }] })).catch(function (e) { return e; });
      expect(sinVerificar instanceof Error).toBeTrue();
      expect(await Usuario.countDocuments()).toBe(0);
    });

    it('recorta nombres de más de 60 caracteres', async function () {
      const u = await Usuario.findOneOrCreateByGoogle(perfilGoogle({ displayName: 'N'.repeat(100) }));
      expect(u.nombre.length).toBe(60);
    });
  });

  describe('findOneOrCreateByFacebook', function () {
    const perfilFb = function (extra) {
      return Object.assign({ id: 'fb-999', displayName: 'Luis Gómez', emails: [{ value: 'luis@example.com' }] }, extra);
    };

    it('crea y luego reutiliza al usuario por facebookId', async function () {
      const a = await Usuario.findOneOrCreateByFacebook(perfilFb());
      const b = await Usuario.findOneOrCreateByFacebook(perfilFb());
      expect(a.facebookId).toBe('fb-999');
      expect(a.verificado).toBeTrue();
      expect(String(b._id)).toBe(String(a._id));
      expect(await Usuario.countDocuments()).toBe(1);
    });

    it('rechaza si Facebook no entrega el email (viene vacío)', async function () {
      const err = await Usuario.findOneOrCreateByFacebook(perfilFb({ emails: [{ value: '' }] })).catch(function (e) { return e; });
      expect(err instanceof Error).toBeTrue();
    });
  });

  it('sigue exigiendo contraseña a las cuentas locales', async function () {
    const err = await Usuario.create({ nombre: 'X', email: 'x@example.com' }).catch(function (e) { return e; });
    expect(err.errors.password).toBeDefined();
  });
});
