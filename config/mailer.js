// Envío de correos.
//  - test: no envía nada, guarda los mensajes en `bandeja` para que los tests los lean.
//  - con MAIL_HOST: SMTP real.
//  - sin MAIL_HOST: cuenta de prueba de Ethereal; la consola imprime el link de vista previa.
const nodemailer = require('nodemailer');
const config = require('./index');

const bandeja = [];
let transporte;

async function obtenerTransporte() {
  if (transporte) return transporte;
  if (config.esTest) {
    transporte = nodemailer.createTransport({ jsonTransport: true });
  } else if (config.mail.host) {
    transporte = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined
    });
  } else {
    const cuenta = await nodemailer.createTestAccount();
    transporte = nodemailer.createTransport({
      host: cuenta.smtp.host, port: cuenta.smtp.port, secure: cuenta.smtp.secure,
      auth: { user: cuenta.user, pass: cuenta.pass }
    });
  }
  return transporte;
}

async function enviarCorreo({ to, subject, text, html }) {
  const t = await obtenerTransporte();
  const info = await t.sendMail({ from: config.mail.from, to, subject, text, html });
  if (config.esTest) bandeja.push({ to, subject, text, html });
  const vista = nodemailer.getTestMessageUrl(info);
  if (vista) console.log('[mail] Vista previa del correo: ' + vista);
  return info;
}

module.exports = { enviarCorreo, bandeja };
