const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { predictionBucket, predictionPoints, scoreCompletedOver } = require('../scoring');

test('prediction buckets and scoring follow exact/adjacent rules', () => {
  assert.deepEqual([predictionBucket(5), predictionBucket(6), predictionBucket(11)], ['0-5', '6-10', '11+']);
  assert.equal(predictionPoints('6-10', '6-10'), 10);
  assert.equal(predictionPoints('0-5', '6-10'), 3);
  assert.equal(predictionPoints('11+', '6-10'), 3);
  assert.equal(predictionPoints('0-5', '11+'), 0);
});

test('completed over writes exact, adjacent and distant points to predictions', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE predictions(id INTEGER PRIMARY KEY, innings INTEGER, over_no INTEGER, bucket TEXT, points INTEGER DEFAULT 0)');
  const add = db.prepare('INSERT INTO predictions(innings,over_no,bucket) VALUES(1,7,?)');
  for (const bucket of ['0-5', '6-10', '11+']) add.run(bucket);
  assert.equal(scoreCompletedOver(db, 1, 7, 12), 3);
  assert.deepEqual(db.prepare('SELECT bucket,points FROM predictions ORDER BY id').all().map(row => ({ bucket: row.bucket, points: row.points })), [
    { bucket: '0-5', points: 0 },
    { bucket: '6-10', points: 3 },
    { bucket: '11+', points: 10 }
  ]);
  db.close();
});

test('prediction locks when an over starts with an illegal delivery', async t => {
  const port = 4300 + Math.floor(Math.random() * 500);
  const file = path.join(__dirname, `prediction-${Date.now()}-${port}.sqlite`);
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(port), DB_PATH: file, JWT_SECRET: 'prediction-test-key' },
    stdio: 'ignore'
  });
  t.after(async () => {
    child.kill();
    await once(child, 'exit');
    for (const suffix of ['', '-shm', '-wal']) try { fs.unlinkSync(file + suffix); } catch {}
  });

  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://localhost:${port}/api/health`)).ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'server starts');

  const signup = await fetch(`http://localhost:${port}/api/auth/signup`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'predictor@example.test', password: 'secure-password', name: 'Predictor' })
  });
  const { token } = await signup.json();

  const db = new DatabaseSync(file);
  const seq = db.prepare('SELECT COALESCE(MAX(seq),0)+1 seq FROM balls').get().seq;
  db.prepare('INSERT INTO balls VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run('demo', seq, 1, 9000, 0, 1, 0, 'wide', 0, new Date().toISOString());
  db.close();

  const prediction = await fetch(`http://localhost:${port}/api/matches/demo/predictions`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ innings: 1, over: 9000, bucket: '0-5' })
  });
  assert.equal(prediction.status, 409, 'a wide starts and locks the over too');
});
