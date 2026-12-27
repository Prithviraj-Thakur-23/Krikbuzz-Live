const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const port = 3400 + Math.floor(Math.random() * 500);
const file = path.join(__dirname, `test-match-${Date.now()}-${port}.sqlite`);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function launch(testPort, testFile, extraEnv = {}) {
  return spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(testPort), DB_PATH: testFile, JWT_SECRET: 'test-key', ...extraEnv },
    stdio: 'ignore'
  });
}
async function waitForServer(testPort) {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${testPort}/api/health`)).ok) return; } catch {}
    await sleep(100);
  }
  assert.fail('server starts');
}
async function cleanup(child, testFile) {
  child.kill();
  await once(child, 'exit');
  for (const suffix of ['', '-shm', '-wal']) try { fs.unlinkSync(testFile + suffix); } catch {}
}
const jsonRequest = (url, method = 'GET', token, body) => fetch(url, {
  method,
  headers: {'content-type':'application/json', ...(token ? {authorization:`Bearer ${token}`} : {})},
  ...(body === undefined ? {} : {body:JSON.stringify(body)})
});

test('health, fan/admin auth, prediction, moderation, chat and WebSocket replay', async t => {
  const child = launch(port, file, {ADMIN_EMAIL:'admin@example.test', ADMIN_PASSWORD:'secure-admin-password'});
  t.after(() => cleanup(child, file));
  await waitForServer(port);
  const base = `http://localhost:${port}`;
  assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), {status:'ok'});
  const matches = await (await fetch(`${base}/api/matches`)).json();
  assert.equal(matches[0].id, 'demo');

  const signup = await jsonRequest(`${base}/api/auth/signup`, 'POST', null, {email:'fan@example.test', password:'secure-password', name:'Fan'});
  assert.equal(signup.status, 201);
  const fan = await signup.json();
  assert.equal(fan.user.role, 'fan');
  const fanMe = await jsonRequest(`${base}/api/auth/me`, 'GET', fan.token);
  assert.equal((await fanMe.json()).role, 'fan');

  const pred = await jsonRequest(`${base}/api/matches/demo/predictions`, 'POST', fan.token, {innings:1, over:100, bucket:'6-10'});
  assert.equal(pred.status, 201);
  const duplicate = await jsonRequest(`${base}/api/matches/demo/predictions`, 'POST', fan.token, {innings:1, over:100, bucket:'0-5'});
  assert.equal(duplicate.status, 409);
  const bad = await jsonRequest(`${base}/api/matches/demo/chat`, 'POST', fan.token, {text:'you are a shit player'});
  assert.equal(bad.status, 422);
  const denied = await jsonRequest(`${base}/api/matches/demo/simulate`, 'POST', fan.token, {});
  assert.equal(denied.status, 403);

  const adminLogin = await jsonRequest(`${base}/api/auth/login`, 'POST', null, {email:'admin@example.test', password:'secure-admin-password'});
  assert.equal(adminLogin.status, 200);
  const admin = await adminLogin.json();
  const adminMe = await jsonRequest(`${base}/api/auth/me`, 'GET', admin.token);
  assert.equal((await adminMe.json()).role, 'admin');
  const allowed = await jsonRequest(`${base}/api/matches/demo/simulate`, 'POST', admin.token, {});
  assert.equal(allowed.status, 202);

  for (let i = 0; i < 5; i++) assert.equal((await jsonRequest(`${base}/api/matches/demo/chat`, 'POST', fan.token, {text:`friendly message ${i}`})).status, 201);
  assert.equal((await jsonRequest(`${base}/api/matches/demo/chat`, 'POST', fan.token, {text:'too many messages'})).status, 429);
  const unknown = await (await jsonRequest(`${base}/api/matches/demo/ask`, 'POST', null, {question:'who is the captain?'})).json();
  assert.match(unknown.answer, /unavailable/);
  await sleep(100);
  const balls = await (await fetch(`${base}/api/matches/demo/balls?since=0`)).json();
  assert.ok(balls.length >= 1);
  assert.ok(balls.every((ball, i) => i === 0 || ball.seq > balls[i-1].seq));
  const collectBalls = (ws, count) => new Promise((resolve, reject) => {
    const got = [];
    const timer = setTimeout(() => reject(Error('WebSocket ball timeout')), 7000);
    ws.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.type === 'ball') {
        got.push({seq:message.seq, received:Date.now()});
        if (got.length >= count) { clearTimeout(timer); resolve(got); }
      }
    });
  });
  const ws1 = new WebSocket(`ws://localhost:${port}/ws?matchId=demo&since=0`);
  const ws2 = new WebSocket(`ws://localhost:${port}/ws?matchId=demo&since=0`);
  const [first, second] = await Promise.all([collectBalls(ws1, 2), collectBalls(ws2, 2)]);
  assert.deepEqual(first.map(x => x.seq), second.map(x => x.seq));
  assert.ok(first[1].seq > first[0].seq);
  assert.ok(Math.abs(first[1].received - second[1].received) < 1000);
  const replaySocket = new WebSocket(`ws://localhost:${port}/ws?matchId=demo&since=0`);
  const replay = await collectBalls(replaySocket, 2);
  assert.deepEqual(replay.map(x => x.seq), first.map(x => x.seq));
  ws1.close(); ws2.close(); replaySocket.close();
  const ask = await (await jsonRequest(`${base}/api/matches/demo/ask`, 'POST', null, {question:'current score'})).json();
  assert.match(ask.answer, /stored demo score/);
});

test('migration caps wickets independently and repairs synthetic extras', async t => {
  const { DatabaseSync } = require('node:sqlite');
  const testPort = 3900 + Math.floor(Math.random() * 400);
  const testFile = path.join(__dirname, `migration-${Date.now()}-${testPort}.sqlite`);
  const db = new DatabaseSync(testFile);
  db.exec('CREATE TABLE balls(match_id TEXT NOT NULL,seq INTEGER NOT NULL,innings INTEGER NOT NULL,over_no INTEGER NOT NULL,ball_no INTEGER NOT NULL,runs INTEGER NOT NULL,wickets INTEGER NOT NULL,extra TEXT,legal INTEGER NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(match_id,seq))');
  const insert = db.prepare('INSERT INTO balls VALUES(?,?,?,?,?,?,?,?,?,?)');
  for (let seq = 1; seq <= 12; seq++) insert.run('demo',seq,1,Math.floor((seq-1)/6),(seq-1)%6+1,0,1,null,1,new Date().toISOString());
  for (let ball = 1; ball <= 10; ball++) insert.run('demo',12+ball,2,Math.floor((ball-1)/6),(ball-1)%6+1,0,1,null,1,new Date().toISOString());
  insert.run('demo',23,2,1,0,0,0,'wide',0,new Date().toISOString());
  insert.run('demo',24,2,1,0,0,0,'no-ball',0,new Date().toISOString());
  insert.run('demo',25,2,1,1,0,0,'bye',1,new Date().toISOString());
  insert.run('demo',26,2,1,2,0,0,'leg-bye',1,new Date().toISOString());
  db.close();
  const child = launch(testPort, testFile);
  t.after(() => cleanup(child, testFile));
  await waitForServer(testPort);
  const match = (await (await fetch(`http://localhost:${testPort}/api/matches`)).json())[0];
  assert.equal(match.state, 'complete');
  const balls = await (await fetch(`http://localhost:${testPort}/api/matches/demo/balls?since=10`)).json();
  assert.equal(balls.filter(ball => ball.innings === 2 && ball.wickets === 1).length, 10);
  assert.equal(balls.find(ball => ball.extra === 'wide').runs, 1);
  assert.equal(balls.find(ball => ball.extra === 'no-ball').legal, 0);
  assert.equal(balls.find(ball => ball.extra === 'bye').legal, 1);
});

test('stops emitting balls after the second innings is all out', async t => {
  const { DatabaseSync } = require('node:sqlite');
  const testPort = 3900 + Math.floor(Math.random() * 400);
  const testFile = path.join(__dirname, `complete-match-${Date.now()}-${testPort}.sqlite`);
  const db = new DatabaseSync(testFile);
  db.exec('CREATE TABLE balls(match_id TEXT NOT NULL,seq INTEGER NOT NULL,innings INTEGER NOT NULL,over_no INTEGER NOT NULL,ball_no INTEGER NOT NULL,runs INTEGER NOT NULL,wickets INTEGER NOT NULL,extra TEXT,legal INTEGER NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(match_id,seq))');
  const insert = db.prepare('INSERT INTO balls VALUES(?,?,?,?,?,?,?,?,?,?)');
  for (let innings = 1; innings <= 2; innings++) for (let ball = 1; ball <= 10; ball++) insert.run('demo',(innings-1)*10+ball,innings,Math.floor((ball-1)/6),(ball-1)%6+1,0,1,null,1,new Date().toISOString());
  db.close();
  const child = launch(testPort, testFile, {ADMIN_EMAIL:'admin@example.test', ADMIN_PASSWORD:'secure-admin-password'});
  t.after(() => cleanup(child, testFile));
  await waitForServer(testPort);
  const match = (await (await fetch(`http://localhost:${testPort}/api/matches`)).json())[0];
  assert.equal(match.state, 'complete');
  assert.equal(match.innings, 2);
  await sleep(2600);
  const balls = await (await fetch(`http://localhost:${testPort}/api/matches/demo/balls?since=0`)).json();
  assert.equal(balls.length, 20);
  const login = await jsonRequest(`http://localhost:${testPort}/api/auth/login`, 'POST', null, {email:'admin@example.test',password:'secure-admin-password'});
  const admin = await login.json();
  const restarted = await jsonRequest(`http://localhost:${testPort}/api/matches/demo/simulate`, 'POST', admin.token, {});
  assert.equal(restarted.status, 202);
  assert.equal((await restarted.json()).restarted, true);
  const freshMatch = (await (await fetch(`http://localhost:${testPort}/api/matches`)).json())[0];
  assert.equal(freshMatch.state, 'live');
  const freshBalls = await (await fetch(`http://localhost:${testPort}/api/matches/demo/balls?since=20`)).json();
  assert.equal(freshBalls.length, 1);
  assert.ok(freshBalls[0].seq > 20);
});


