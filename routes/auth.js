const express = require('express');
const router = express.Router();
const auth = require('../controllers/authController');
const limites = require('../middleware/limites');

router.get('/login', auth.loginForm);
router.post('/login', limites.login, auth.login);
router.post('/logout', auth.logout);

// Entrar con Google (OAuth 2.0 con redirección). Son links GET, no formularios.
router.get('/auth/google', auth.requiereGoogle, limites.login, auth.google);
router.get('/auth/google/callback', auth.requiereGoogle, auth.googleCallback);

router.get('/registro', auth.registroForm);
router.post('/registro', limites.correos, auth.registro);

router.get('/token/confirmation/:token', auth.confirmar);
router.get('/token/resend', auth.reenviarForm);
router.post('/token/resend', limites.correos, auth.reenviar);

router.get('/forgot-password', auth.olvideForm);
router.post('/forgot-password', limites.correos, auth.olvide);
router.get('/reset-password/:token', auth.resetForm);
router.post('/reset-password/:token', limites.login, auth.reset);

module.exports = router;
