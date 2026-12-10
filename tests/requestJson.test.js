import test from 'node:test';
import assert from 'node:assert/strict';
import { loadStudents, saveStudent } from '../src/api/students.js';

// src/api/students.js uses relative URLs, so fetch is replaced with a stub that returns a real Response.
async function withResponse(body, init, run) {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(body, init);
  try { await run(); } finally { globalThis.fetch = original; }
}

const technical = /JSON|Unexpected|token|SyntaxError|Failed to execute/;

test('non-JSON error bodies from a proxy become a readable Vietnamese message', async () => {
  const cases = [
    ['<html><body>502 Bad Gateway</body></html>', { status: 502, headers: { 'Content-Type': 'text/html' } }],
    ['', { status: 500, headers: { 'Content-Type': 'text/plain' } }], // Vite dev proxy when backend is down
    ['<h1>Internal Server Error</h1>', { status: 500, headers: { 'Content-Type': 'text/html' } }],
  ];
  for (const [body, init] of cases) {
    await withResponse(body, init, async () => {
      for (const call of [() => loadStudents(), () => saveStudent({ name: 'A', email: 'a@b.co', className: '24C11' })]) {
        await assert.rejects(call(), (error) => {
          assert.doesNotMatch(error.message, technical);
          assert.match(error.message, /backend/);
          assert.match(error.message, new RegExp(`HTTP ${init.status}`));
          return true;
        });
      }
    });
  }
});

test('JSON API errors keep the server message', async () => {
  await withResponse(JSON.stringify({ error: 'Email không hợp lệ.' }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } }, async () => {
    await assert.rejects(saveStudent({}), { message: 'Email không hợp lệ.' });
  });
});

test('a successful response that is not JSON is rejected with a readable message', async () => {
  await withResponse('<!doctype html><title>index</title>', { status: 200, headers: { 'Content-Type': 'text/html' } }, async () => {
    await assert.rejects(loadStudents(), (error) => { assert.doesNotMatch(error.message, technical); assert.match(error.message, /định dạng/); return true; });
  });
});

test('a successful JSON response is returned as data', async () => {
  const students = [{ id: '1', name: 'A', email: 'a@b.co', className: '24C11' }];
  await withResponse(JSON.stringify(students), { status: 200, headers: { 'Content-Type': 'application/json' } }, async () => {
    assert.deepEqual(await loadStudents(), students);
  });
});
