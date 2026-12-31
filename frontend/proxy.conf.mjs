// `ng serve` draws the app without its server: what is not the app's comes from FastAPI, the page editor's assistant from its own.
const STOREFRONT = process.env.API_GATEWAY_ORIGIN ?? 'http://127.0.0.1:3000';
const AGENT_GATEWAY = process.env.AGENT_GATEWAY_URL ?? 'http://127.0.0.1:8080';

export default {
  ...Object.fromEntries(['/api', '/auth', '/_ipx', '/_fonts'].map((path) => [path, { target: STOREFRONT }])),
  '/chat': { target: AGENT_GATEWAY },
};
