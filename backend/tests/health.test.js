import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';

const originalJwtSecret = process.env.JWT_SECRET;
const originalDatabaseUrl = process.env.DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.DATABASE_URL = 'postgresql://test-only.invalid/caresynapse_test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'dotenv') {
      return {
        url: 'data:text/javascript,export function config() {}; export default { config() {} };',
        shortCircuit: true
      };
    }
    if (specifier === 'pg') {
      return {
        url: new URL('./support/fakeDatabase.js', import.meta.url).href,
        shortCircuit: true
      };
    }
    return nextResolve(specifier, context);
  }
});

const { default: app } = await import('../src/app.js');

const server = createServer(app);
let baseUrl;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
});

test('health endpoint returns the initial service status', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});

test('OpenAPI spec is served as JSON and Swagger UI is available', async () => {
  const spec = await fetch(`${baseUrl}/api/openapi.json`);
  assert.equal(spec.status, 200);
  assert.equal((await spec.json()).openapi, '3.1.0');

  const docs = await fetch(`${baseUrl}/api/docs/`);
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /swagger-ui/);
});
