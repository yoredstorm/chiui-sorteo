import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveApiUrl, resolveSocketUrl} from '../src/api-config-core.mjs';

test('same-origin fallback keeps relative API and websocket paths',()=>{
  assert.equal(resolveApiUrl('', '/api/admin/check'), '/api/admin/check');
  assert.equal(resolveApiUrl('', 'api/health'), 'api/health');
  assert.equal(resolveSocketUrl('', 'viewer', 'abc 123', 'https:', 'chiui.vercel.app'), 'wss://chiui.vercel.app/ws/live?visitor=abc%20123&mode=viewer');
  assert.equal(resolveSocketUrl('', 'screen', 'v1', 'http:', '127.0.0.1:8000'), 'ws://127.0.0.1:8000/ws/live?visitor=v1&mode=screen');
});

test('separate backend base is used for REST and converted to websocket',()=>{
  assert.equal(resolveApiUrl('https://chiui-api.onrender.com/', '/api/admin/check'), 'https://chiui-api.onrender.com/api/admin/check');
  assert.equal(resolveApiUrl('http://127.0.0.1:8000', 'api/health'), 'http://127.0.0.1:8000/api/health');
  assert.equal(resolveSocketUrl('https://chiui-api.onrender.com', 'viewer', 'uuid-1', 'https:', 'chiui.vercel.app'), 'wss://chiui-api.onrender.com/ws/live?visitor=uuid-1&mode=viewer');
  assert.equal(resolveSocketUrl('http://127.0.0.1:8000', 'host', 'uuid-2', 'http:', 'localhost:5173'), 'ws://127.0.0.1:8000/ws/live?visitor=uuid-2&mode=host');
});
