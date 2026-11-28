const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const Schema = mongoose.Schema;

const validarEmail = function (email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
};

const usuarioSchema = new Schema({
  nombre: { type: String, trim: true, required: [true, 'El nombre es obligatorio'], maxlength: 60 },
  email: {
    type: String, trim: true, lowercase: true, unique: true,
    required: [true, 'El email es obligatorio'],
    validate: [validarEmail, 'Ingresa un email válido']
  },
  // Quien entra solo con Google o Facebook no tiene contraseña propia.
  password: {
    type: String,
    required: [function () { return !this.googleId && !this.facebookId; }, 'La contraseña es obligatoria'],
    minlength: [8, 'La contraseña debe tener al menos 8 caracteres'],
    maxlength: [72, 'La contraseña no puede superar 72 caracteres'] // límite de bcrypt
  },
  // Id del usuario en cada proveedor. `sparse` permite que muchos usuarios no tengan ninguno.
  googleId: { type: String, unique: true, sparse: true },
  facebookId: { type: String, unique: true, sparse: true },
  // Se guarda el HASH (sha256) del token de recuperación, nunca el token en claro.
  passwordResetToken: String,
  passwordResetTokenExpires: Date,
  verificado: { type: Boolean, default: false }
}, { timestamps: true });

// La validación de minlength corre sobre el texto plano; después se hashea al guardar.
// Solo se hashea si el password cambió (y existe), para no hashear un hash en cada save().
usuarioSchema.pre('save', async function () {
  if (this.password && this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

usuarioSchema.methods.validPassword = function (password) {
  if (!this.password) return Promise.resolve(false); // cuenta creada solo con Google/Facebook
  return bcrypt.compare(password, this.password);
};

// Genera un token de recuperación: devuelve el token en claro (va en el correo)
// y deja guardado su hash con 1 hora de vida.
usuarioSchema.methods.generarTokenRecuperacion = function () {
  const token = crypto.randomBytes(32).toString('hex');
  this.passwordResetToken = Usuario.hashToken(token);
  this.passwordResetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
  return token;
};

usuarioSchema.statics.hashToken = function (token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
};

usuarioSchema.statics.porTokenRecuperacion = function (token) {
  return this.findOne({
    passwordResetToken: this.hashToken(token),
    passwordResetTokenExpires: { $gt: new Date() }
  });
};

// ---------- Login social ----------
// Busca al usuario por el id del proveedor; si no existe lo enlaza con una cuenta de ese mismo
// email, y si tampoco hay, crea una nueva (ya verificada: el proveedor confirmó el email).
async function findOneOrCreateBySocial(Modelo, campoId, proveedor, profile, emailVerificado) {
  const existente = await Modelo.findOne({ [campoId]: profile.id });
  if (existente) return existente;

  const crudo = profile.emails && profile.emails[0] && profile.emails[0].value;
  const email = typeof crudo === 'string' ? crudo.trim().toLowerCase() : '';
  if (!email) throw new Error(proveedor + ' no entregó un email. Autoriza el acceso al email e inténtalo de nuevo.');
  if (!emailVerificado) throw new Error('El email de ' + proveedor + ' no está verificado.');

  const porEmail = await Modelo.findOne({ email });
  if (porEmail) {
    // Cuenta local que nunca se verificó: pudo crearla otra persona con este email.
    // Se le borra la contraseña para que quien la registró no conserve el acceso.
    if (!porEmail.verificado) porEmail.password = undefined;
    porEmail[campoId] = profile.id;
    porEmail.verificado = true;
    return porEmail.save();
  }
  return Modelo.create({
    nombre: String(profile.displayName || email.split('@')[0]).trim().slice(0, 60),
    email, verificado: true, [campoId]: profile.id
  });
}

usuarioSchema.statics.findOneOrCreateByGoogle = function (profile) {
  const e = profile.emails && profile.emails[0];
  return findOneOrCreateBySocial(this, 'googleId', 'Google', profile, !!e && e.verified !== false);
};

usuarioSchema.statics.findOneOrCreateByFacebook = function (profile) {
  // Facebook solo devuelve el email cuando está confirmado en la cuenta.
  return findOneOrCreateBySocial(this, 'facebookId', 'Facebook', profile, true);
};

const Usuario = mongoose.model('Usuario', usuarioSchema);
module.exports = Usuario;
