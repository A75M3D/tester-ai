import test from 'node:test';
import assert from 'node:assert/strict';
import { methodNotAllowed } from '../api/_security.js';

function responseMock() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    end() { this.ended = true; },
  };
}

test('allows preflight only for an explicitly permitted origin and expected request headers', () => {
  process.env.APP_ALLOWED_ORIGINS = 'https://client.example';
  const res = responseMock();
  const handled = methodNotAllowed({
    method: 'OPTIONS',
    headers: {
      origin: 'https://client.example',
      host: 'api.example',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type',
    },
  }, res);
  assert.equal(handled, true);
  assert.equal(res.statusCode, 204);
  assert.equal(res.headers['Access-Control-Allow-Origin'], 'https://client.example');
  assert.equal(res.headers['Access-Control-Allow-Headers'], 'Authorization, Content-Type');
});

test('rejects unapproved origins and unexpected preflight headers', () => {
  process.env.APP_ALLOWED_ORIGINS = 'https://client.example';
  const unapproved = responseMock();
  methodNotAllowed({ method: 'OPTIONS', headers: { origin: 'https://attacker.example', host: 'api.example' } }, unapproved);
  assert.equal(unapproved.statusCode, 403);

  const unexpectedHeader = responseMock();
  methodNotAllowed({
    method: 'OPTIONS',
    headers: {
      origin: 'https://client.example', host: 'api.example',
      'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,x-untrusted',
    },
  }, unexpectedHeader);
  assert.equal(unexpectedHeader.statusCode, 403);
});

test('allows actual POST requests from approved origins without allowing arbitrary origins', () => {
  process.env.APP_ALLOWED_ORIGINS = 'https://client.example';
  const res = responseMock();
  assert.equal(methodNotAllowed({ method: 'POST', headers: { origin: 'https://client.example', host: 'api.example' } }, res), false);
  assert.equal(res.headers['Access-Control-Allow-Origin'], 'https://client.example');
});
