'use strict';
// Configuración de New Relic. La licencia NO va aquí: se lee de la variable NEW_RELIC_LICENSE_KEY.
// El agente solo está activo en producción; en desarrollo y en los tests no envía nada.
exports.config = {
  app_name: [process.env.NEW_RELIC_APP_NAME || 'red-bicicletas'],
  license_key: process.env.NEW_RELIC_LICENSE_KEY,
  agent_enabled: process.env.NODE_ENV === 'production',
  // En Heroku los logs se leen con `heroku logs`: se escribe a la salida estándar, no a un archivo.
  logging: { level: 'info', filepath: 'stdout' },
  allow_all_headers: false,
  attributes: {
    // Cabeceras sensibles que nunca deben llegar a New Relic.
    exclude: ['request.headers.cookie', 'request.headers.authorization', 'request.headers.x-access-token',
      'request.headers.proxyAuthorization', 'request.headers.setCookie*', 'request.headers.x*', 'response.headers.cookie',
      'response.headers.authorization', 'response.headers.proxyAuthorization', 'response.headers.setCookie*', 'response.headers.x*']
  }
};
