import client from 'prom-client';

const globalForMetrics = globalThis as unknown as {
  promRegister?: client.Registry;
};

export const register = globalForMetrics.promRegister ?? new client.Registry();

if (!globalForMetrics.promRegister) {
  client.collectDefaultMetrics({ register });
  globalForMetrics.promRegister = register;
}

export const httpRequestsTotal =
  (register.getSingleMetric('http_requests_total') as client.Counter) ||
  new client.Counter({
    name: 'http_requests_total',
    help: 'Nombre total de requêtes HTTP',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
  });