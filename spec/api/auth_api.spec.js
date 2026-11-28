const { crearUsuario, PASSWORD } = require('../support/utils');
const url = BASE + '/api/auth/authenticate';
const post = function (cuerpo) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
};

describe('POST /api/auth/authenticate', function () {
  it('con credenciales correctas devuelve 200 y un token', async function () {
    await crearUsuario();
    const res = await post({ email: 'tester@example.com', password: PASSWORD });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.status).toBe('success');
    expect(body.token.split('.').length).toBe(3); // un JWT tiene 3 partes
    expect(body.usuario.password).toBeUndefined();
  });

  it('con password incorrecto devuelve 401', async function () {
    await crearUsuario();
    expect((await post({ email: 'tester@example.com', password: 'mala-clave-123' })).status).toBe(401);
  });

  it('con un email que no existe devuelve 401 (mismo mensaje)', async function () {
    const res = await post({ email: 'nadie@example.com', password: PASSWORD });
    expect(res.status).toBe(401);
    expect((await res.json()).message).toBe('Credenciales inválidas.');
  });

  it('con una cuenta sin verificar devuelve 403', async function () {
    await crearUsuario({ verificado: false });
    expect((await post({ email: 'tester@example.com', password: PASSWORD })).status).toBe(403);
  });

  it('rechaza objetos en lugar de texto (inyección NoSQL)', async function () {
    await crearUsuario();
    const res = await post({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });
});
