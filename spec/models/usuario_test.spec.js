const Usuario = require('../../models/usuario');
const Token = require('../../models/token');
const { crearUsuario, PASSWORD } = require('../support/utils');

describe('Modelo Usuario', function () {
  it('guarda el password hasheado y valida el correcto', async function () {
    const u = await crearUsuario();
    expect(u.password).not.toBe(PASSWORD);
    expect(u.password.startsWith('$2')).toBeTrue(); // formato bcrypt
    expect(await u.validPassword(PASSWORD)).toBeTrue();
    expect(await u.validPassword('otra-clave')).toBeFalse();
  });

  it('no vuelve a hashear el password al guardar otros cambios', async function () {
    const u = await crearUsuario();
    const hash = u.password;
    u.nombre = 'Otro nombre';
    await u.save();
    expect(u.password).toBe(hash);
  });

  it('por defecto verificado es false', async function () {
    const u = await crearUsuario({ verificado: undefined });
    expect(u.verificado).toBeFalse();
  });

  it('rechaza email inválido, password corto y email duplicado', async function () {
    const malEmail = await Usuario.create({ nombre: 'A', email: 'no-es-email', password: PASSWORD }).catch(function (e) { return e; });
    expect(malEmail.errors.email).toBeDefined();

    const corto = await Usuario.create({ nombre: 'A', email: 'a@example.com', password: '123' }).catch(function (e) { return e; });
    expect(corto.errors.password).toBeDefined();

    await crearUsuario();
    const duplicado = await crearUsuario().catch(function (e) { return e; });
    expect(duplicado.code).toBe(11000);
  });

  it('el token de recuperación se guarda hasheado y expira', async function () {
    const u = await crearUsuario();
    const token = u.generarTokenRecuperacion();
    await u.save();
    expect(u.passwordResetToken).not.toBe(token);
    expect(await Usuario.porTokenRecuperacion(token)).not.toBeNull();

    u.passwordResetTokenExpires = new Date(Date.now() - 1000);
    await u.save();
    expect(await Usuario.porTokenRecuperacion(token)).toBeNull();
  });

  it('Token referencia al usuario y guarda token y fecha de creación', async function () {
    const u = await crearUsuario();
    const t = await Token.crearPara(u);
    expect(String(t._userId)).toBe(String(u._id));
    expect(t.token.length).toBe(64);
    expect(t.createdAt instanceof Date).toBeTrue();
  });
});
