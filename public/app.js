let last = 0;
let selected = null;
let predictionOver = 0;
let predictionInnings = 1;
let socket;
let reconnect = 800;
let token = localStorage.getItem('kb-token');
const $ = selector => document.querySelector(selector);
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function api(url, opts = {}) {
  const headers = {'content-type':'application/json', ...(opts.headers || {})};
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(url, {...opts, headers});
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Request failed');
  return data;
}

async function refreshRealScores() {
  try {
    const data = await api('/api/live-scores');
    const live = data.matches.filter(match => match.status === 'live');
    const rows = live.length ? live : data.matches;
    $('#scoreSourceStatus').textContent = data.stale ? 'Showing cached SportScore data' : 'SportScore · checks about once a minute';
    $('#realScores').innerHTML = rows.length ? rows.map(match => `<a class="real-score-card" href="${esc(match.href)}" target="_blank" rel="noopener noreferrer"><span class="real-score-meta">${esc(match.competition)} · ${esc(match.statusText)}</span><strong>${esc(match.home)} <i>vs</i> ${esc(match.away)}</strong><span class="real-score-values"><b>${esc(match.homeScore)}</b><b>${esc(match.awayScore)}</b></span></a>`).join('') : '<p class="muted">No current or upcoming cricket matches are listed.</p>';
  } catch (error) {
    $('#scoreSourceStatus').textContent = 'Temporarily unavailable';
    $('#realScores').innerHTML = `<p class="muted">${esc(error.message)}. Try again in a minute.</p>`;
  }
}

function showScore(score) {
  predictionInnings = score.innings || 1;
  $('#inningsLabel').textContent = score.state === 'complete' ? 'MATCH COMPLETE' : `${predictionInnings}${predictionInnings === 1 ? 'ST' : 'ND'} INNINGS`;
  $('#score').textContent = `${score.runs}/${score.wickets}`;
  $('#overs').textContent = score.overs;
  $('#rr').textContent = Number(score.runRate).toFixed(2);
  $('#predict').disabled = score.state === 'complete';
}
function paint(ball) {
  last = Math.max(last, ball.seq);
  if (ball.score) showScore(ball.score);
  const feed = $('#feed');
  if (feed.querySelector('.muted')) feed.innerHTML = '';
  const row = document.createElement('div');
  row.className = 'delivery';
  row.innerHTML = `<span>Innings ${ball.innings} · Over ${ball.over}.${ball.ball} · ${ball.extra ? esc(ball.extra) : 'Ball'}${ball.wickets ? ' · WICKET' : ''}</span><strong>${ball.wickets ? 'W' : `${ball.runs} run${ball.runs === 1 ? '' : 's'}`}</strong>`;
  feed.prepend(row);
  while (feed.children.length > 35) feed.lastChild.remove();
}

async function refresh() {
  try {
    const [matches, balls, leaderboard, chat] = await Promise.all([
      api('/api/matches'), api(`/api/matches/demo/balls?since=${last}`),
      api('/api/matches/demo/leaderboard'), api('/api/matches/demo/chat')
    ]);
    const match = matches[0];
    showScore(match);
    if (balls.length) balls.forEach(ball => paint({...ball, score: {...match, innings: ball.innings}}));
    predictionOver = match.legal === 0 ? 0 : Math.floor((match.legal - 1) / 6) + 1;
    $('#leaderboard').innerHTML = leaderboard.length ? leaderboard.map((entry, i) => `<div class="rank"><span>${i + 1}. ${esc(entry.name)}</span><b>${entry.points} pts</b></div>`).join('') : '<p class="muted">No predictions yet.</p>';
    $('#chat').innerHTML = chat.map(entry => `<div class="chat-msg"><b>${esc(entry.name)}</b>${esc(entry.text)}</div>`).join('');
  } catch (error) {
    $('#feed').innerHTML = `<p class="muted">Could not load match: ${esc(error.message)}</p>`;
  }
}
function connect() {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(`${protocol}://${location.host}/ws?matchId=demo&since=${last}`);
  socket.onopen = () => { $('#connection').textContent = '● CONNECTED'; reconnect = 800; };
  socket.onmessage = event => {
    const data = JSON.parse(event.data);
    if (data.type === 'ball') paint(data);
    if (data.type === 'match') showScore(data.score);
    if (data.type === 'commentary') $('#commentary').textContent = data.text;
    if (data.type === 'chat') {
      const row = document.createElement('div');
      row.className = 'chat-msg';
      row.innerHTML = `<b>${esc(data.name)}</b>${esc(data.text)}`;
      $('#chat').append(row);
      $('#chat').scrollTop = $('#chat').scrollHeight;
    }
  };
  socket.onclose = () => {
    $('#connection').textContent = 'Reconnecting…';
    setTimeout(() => { refresh(); connect(); }, reconnect);
    reconnect = Math.min(8000, reconnect * 2);
  };
}

$('#loginOpen').onclick = () => $('#auth').showModal();
$('#close').onclick = () => $('#auth').close();
$('#signup').onclick = async () => authAction('signup');
$('#login').onclick = event => { event.preventDefault(); authAction('login'); };
async function authAction(mode) {
  try {
    const data = await api(`/api/auth/${mode}`, {method:'POST', body:JSON.stringify({email:$('#email').value, password:$('#password').value, name:$('#name').value})});
    token = data.token;
    localStorage.setItem('kb-token', token);
    $('#loginOpen').textContent = data.user.name;
    $('#auth').close();
  } catch (error) { $('#authMessage').textContent = error.message; }
}
document.querySelectorAll('[data-bucket]').forEach(button => button.onclick = () => {
  selected = button.dataset.bucket;
  document.querySelectorAll('[data-bucket]').forEach(item => {
    item.classList.toggle('selected', item === button);
    item.setAttribute('aria-pressed', String(item === button));
  });
});
$('#predict').onclick = async () => {
  if (!selected) return alert('Choose a run bucket first.');
  try {
    await api('/api/matches/demo/predictions', {method:'POST', body:JSON.stringify({innings:predictionInnings, over:predictionOver, bucket:selected})});
    alert('Prediction submitted.');
  } catch (error) { alert(error.message); }
};
$('#chatForm').onsubmit = async event => {
  event.preventDefault();
  try { await api('/api/matches/demo/chat', {method:'POST', body:JSON.stringify({text:$('#chatText').value})}); $('#chatText').value = ''; }
  catch (error) { alert(error.message); }
};
$('#askForm').onsubmit = async event => {
  event.preventDefault();
  $('#answer').textContent = 'Checking stored match data…';
  try { $('#answer').textContent = (await api('/api/matches/demo/ask', {method:'POST', body:JSON.stringify({question:$('#question').value})})).answer; }
  catch (error) { $('#answer').textContent = error.message; }
};
refresh().then(connect);
refreshRealScores();
setInterval(refresh, 8000);
setInterval(refreshRealScores, 60000);

