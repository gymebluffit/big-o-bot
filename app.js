/* Big O Strategy Assistant — UI wiring */
'use strict';
(function () {
  const E = window.BigOEngine;

  /* ---------------- state ---------------- */
  const state = { hole: [], board: [], armed: null }; // armed: {zone:'hole'|'board', idx}

  const $ = id => document.getElementById(id);

  /* ---------------- positions ---------------- */
  function rebuildPositions() {
    const players = parseInt($('players').value, 10);
    const sel = $('position');
    const prev = sel.value;
    sel.innerHTML = '';
    for (const pid of E.positionsFor(players)) {
      const opt = document.createElement('option');
      opt.value = pid;
      opt.textContent = E.POSITION_INFO[pid].label + (players === 2 && pid === 'BTN' ? '' : '');
      sel.appendChild(opt);
    }
    const wanted = E.positionsFor(players).includes(prev) ? prev
      : (players === 2 ? 'BTN' : E.positionsFor(players).includes('BTN') ? 'BTN' : E.positionsFor(players)[0]);
    sel.value = wanted;
  }

  /* ---------------- card slots ---------------- */
  function slotEl(zone, idx) {
    const div = document.createElement('div');
    div.className = 'slot';
    div.dataset.zone = zone; div.dataset.idx = idx;
    const id = zone === 'hole' ? state.hole[idx] : state.board[idx];
    if (id != null) {
      div.classList.add('filled');
      const label = E.cardLabel(id);
      const rank = label.slice(0, -1), suit = label.slice(-1);
      const red = (suit === '♥' || suit === '♦');
      div.innerHTML = `<span class="${red ? 'red' : 'black'}">${rank}<span class="suit">${suit}</span></span><span class="rm">×</span>`;
    } else {
      div.textContent = '–';
    }
    if (state.armed && state.armed.zone === zone && state.armed.idx === idx) div.classList.add('armed');
    div.addEventListener('click', ev => {
      if (ev.target.classList.contains('rm')) {
        removeCard(zone, idx); ev.stopPropagation(); return;
      }
      if (state.armed && state.armed.zone === zone && state.armed.idx === idx) {
        state.armed = null;              // disarm
      } else if (id != null) {
        removeCard(zone, idx);           // click a filled slot clears it
      } else {
        state.armed = { zone, idx };     // arm empty slot, then pick a card
      }
      renderAll();
    });
    return div;
  }

  function removeCard(zone, idx) {
    const arr = zone === 'hole' ? state.hole : state.board;
    arr.splice(idx, 1);
    state.armed = null;
  }

  function usedIds() {
    const s = new Set();
    state.hole.forEach(x => s.add(x));
    state.board.forEach(x => s.add(x));
    return s;
  }

  function assignCard(id) {
    if (usedIds().has(id)) { removeById(id); renderAll(); return; }
    if (state.armed) {
      const arr = state.armed.zone === 'hole' ? state.hole : state.board;
      const i = state.armed.idx;
      if (arr[i] == null) { arr[i] = id; state.armed = null; renderAll(); return; }
    }
    if (state.hole.length < 5) { state.hole.push(id); renderAll(); return; }
    if (state.board.length < 5) { state.board.push(id); renderAll(); return; }
  }

  function removeById(id) {
    let i = state.hole.indexOf(id); if (i >= 0) { state.hole.splice(i, 1); return; }
    i = state.board.indexOf(id); if (i >= 0) state.board.splice(i, 1);
  }

  function renderSlots() {
    const hs = $('holeSlots'); hs.innerHTML = '';
    for (let i = 0; i < 5; i++) hs.appendChild(slotEl('hole', i));
    const bs = $('boardSlots'); bs.innerHTML = '';
    for (let i = 0; i < 5; i++) bs.appendChild(slotEl('board', i));
    $('holeCount').textContent = state.hole.length + '/5';
    const n = state.board.length;
    $('streetBadge').textContent =
      n === 0 ? 'Preflop' : n === 3 ? 'Flop' : n === 4 ? 'Turn' : n === 5 ? 'River' : 'invalid (' + n + ')';
  }

  /* ---------------- picker ---------------- */
  function renderPicker() {
    const pk = $('picker');
    if (!pk.dataset.built) {
      const ranks = '23456789TJQKA';
      const suits = ['s', 'h', 'd', 'c'];
      const syms = ['♠', '♥', '♦', '♣'];
      for (const r of ranks) {
        for (let s = 0; s < 4; s++) {
          const b = document.createElement('button');
          const id = E.parseCard(r + suits[s]);
          b.dataset.id = id;
          const red = (s === 1 || s === 2);
          b.innerHTML = `${r}<span class="s ${red ? 'red' : ''}">${syms[s]}</span>`;
          if (red) b.classList.add('red');
          b.addEventListener('click', () => assignCard(id));
          pk.appendChild(b);
        }
      }
      pk.dataset.built = '1';
    }
    const used = usedIds();
    for (const b of pk.querySelectorAll('button')) {
      b.disabled = used.has(parseInt(b.dataset.id, 10));
    }
  }

  /* ---------------- validation ---------------- */
  function validate() {
    if (state.hole.length !== 5) return 'Pick exactly 5 hole cards (click a slot, then a card).';
    const bn = state.board.length;
    if (bn !== 0 && bn !== 3 && bn !== 4 && bn !== 5)
      return 'Board must be 0 (preflop), 3 (flop), 4 (turn) or 5 (river) cards — you have ' + bn + '.';
    const pot = num('pot'); if (!(pot > 0)) return 'Pot must be at least 1.';
    const tc = num('toCall'); if (tc < 0) return 'To-call cannot be negative.';
    const st = num('stack'); if (!(st > 0)) return 'Stack must be at least 1.';
    const bb = num('bb'); if (!(bb > 0)) return 'Big blind must be at least 1.';
    if (tc > st) return 'To-call (' + tc + ') is bigger than your stack (' + st + ') — set to-call ≤ stack (all-in for less is capped).';
    return null;
  }
  function num(id) { return parseFloat($(id).value) || 0; }

  function showError(msg) {
    const el = $('error');
    if (!msg) { el.classList.add('hidden'); return; }
    el.textContent = msg; el.classList.remove('hidden');
  }

  /* ---------------- calculate ---------------- */
  let running = false;
  async function go() {
    if (running) return;
    showError(validate());
    if ($('error').classList.contains('hidden') === false) return;

    running = true;
    $('goBtn').disabled = true;
    $('idle').classList.add('hidden');
    $('progressWrap').classList.remove('hidden');
    $('answer').classList.add('hidden');

    const hole = state.hole.slice();
    const board = state.board.slice();
    const opts = {
      hole, board,
      players: parseInt($('players').value, 10),
      position: $('position').value,
      pot: num('pot'), toCall: num('toCall'), stack: num('stack'), bb: num('bb'),
      range: $('range').value, accuracy: $('accuracy').value
    };

    let lastPct = -1;
    try {
      const res = await E.decide(opts, (done, total) => {
        const p = Math.floor(done / total * 100);
        if (p !== lastPct) {
          lastPct = p;
          $('progressBar').style.width = p + '%';
          $('progressText').textContent = done.toLocaleString() + ' / ' + total.toLocaleString() + ' simulations';
        }
      });
      renderAnswer(res);
    } catch (err) {
      console.error(err);
      showError('Calculation failed: ' + err.message);
      $('idle').classList.remove('hidden');
    } finally {
      running = false;
      $('goBtn').disabled = false;
      $('progressWrap').classList.add('hidden');
      $('progressBar').style.width = '0%';
    }
  }

  function renderAnswer(res) {
    $('answer').classList.remove('hidden');
    const chip = $('actionChip');
    chip.textContent = res.action;
    chip.className = 'actionChip ' + ({
      FOLD: 'fold', CALL: 'call', CHECK: 'check', BET: 'bet', RAISE: 'raise'
    }[res.action] || (res.allIn ? 'allin' : ''));
    if (res.allIn) chip.classList.add('allin');

    $('actionDetail').innerHTML =
      res.actionLabel +
      `<small>${res.street[0].toUpperCase() + res.street.slice(1)} · ${res.meta.positionLabel} · ` +
      `${res.meta.players} players · pot ${res.meta.pot}${res.meta.toCall ? ' · facing ' + res.meta.toCall : ''}` +
      (res.openThreshold != null && res.street === 'preflop' && res.meta.toCall === 0
        ? ` · open threshold ${(res.openThreshold * 100).toFixed(1)}%` : '') + '</small>';

    const eq = res.equity;
    $('barTotal').style.width = (eq.combined * 100) + '%'; $('valTotal').textContent = (eq.combined * 100).toFixed(1) + '%';
    $('barHi').style.width = (eq.hi * 100) + '%'; $('valHi').textContent = (eq.hi * 100).toFixed(1) + '%';
    $('barLo').style.width = (eq.lo * 100) + '%'; $('valLo').textContent = (eq.lo * 100).toFixed(1) + '%';
    $('barScoop').style.width = (eq.scoop * 100) + '%'; $('valScoop').textContent = (eq.scoop * 100).toFixed(1) + '%';

    const potNow = res.meta.pot;
    const pc = x => (x * 100).toFixed(1) + '%';
    $('statRow').innerHTML =
      `<span class="stat">Pot odds <b>${res.required > 0 ? (res.required * 100).toFixed(1) + '%' : '—'}</b></span>` +
      `<span class="stat">Expected win <b>${pc(eq.combined)} ≈ ${(eq.combined * potNow).toFixed(1)} of ${potNow}</b></span>` +
      `<span class="stat">Win any share <b>${pc(1 - eq.loss)}</b></span>` +
      `<span class="stat">Pot splits <b>full ${pc(eq.scoop)} · ¾ ${pc(eq.share75 || 0)} · ½ ${pc(eq.share50 || 0)} · ¼ ${pc(eq.share25 || 0)} · none ${pc(eq.loss)}</b></span>` +
      `<span class="stat">Low deals <b>${(eq.lowRate * 100).toFixed(0)}%</b></span>` +
      `<span class="stat">Sims <b>${eq.sims.toLocaleString()}</b></span>`;

    const ul = $('reasons'); ul.innerHTML = '';
    for (const r of res.reasons) {
      const li = document.createElement('li'); li.textContent = r; ul.appendChild(li);
    }

    const h = res.hand;
    let cards = '';
    if (h.street === 'preflop') {
      const f = h.features;
      cards += box('Pairs', f.pairs.length ? f.pairs.map(E.rankChar).join(', ') : (f.trips ? 'trips' : 'none'));
      cards += box('Suits', f.suited ? f.maxSuit + '-way suited' : 'offsuit');
      cards += box('Low cards', h.lowCards + ' / 5 (' + f.lowPotential + ')');
      cards += box('Straight potential', f.straighty >= 3 ? 'good' : f.straighty >= 1.5 ? 'medium' : 'poor');
    } else {
      cards += box('High hand', (h.hiName || '—') + (h.hiIsNuts ? ' ✓' : ''));
      if (h.hiIsNuts != null) cards += box('High nuts?', h.hiIsNuts ? 'Yes — unbeatable' : 'No');
      cards += box('Low', h.lowMade ? h.lowName + (h.loIsNuts ? ' (nut low)' : '') : (h.canEverLow ? 'not yet' : 'impossible'));
      if (h.hiOuts != null) {
        cards += box('Nut outs', `${h.nutHiOuts} of ${h.outTotal} (${((h.nutHiOuts / h.outTotal) * 100).toFixed(0)}%) ${h.hiOutsWhere}`);
        cards += box('Improve high', `${h.hiOuts} of ${h.outTotal}`);
      }
      if (h.lowOuts != null && h.canEverLow && !h.lowMade) {
        cards += box('Low outs', `${h.lowOuts} of ${h.outTotal} (${((h.lowOuts / h.outTotal) * 100).toFixed(0)}%) ${h.lowOutsWhere}`);
        cards += box('Nut low outs', `${h.nutLowOuts} of ${h.outTotal} (${((h.nutLowOuts / h.outTotal) * 100).toFixed(0)}%)`);
        if (h.liveLowCards != null) cards += box('Low alive by river', `${h.liveLowCards} of ${h.outTotal} (${((h.liveLowCards / h.outTotal) * 100).toFixed(0)}%)`);
      }
      if (h.street !== 'river' && h.street !== 'preflop' && (eq.lowAtTurn > 0.005 || eq.lowAtRiver > 0.005)) {
        const bits = [];
        if (eq.lowAtTurn > 0.005) bits.push(`turn ${((eq.lowBeatenTurn / eq.lowAtTurn) * 100).toFixed(1)}%`);
        if (eq.lowAtRiver > 0.005) bits.push(`river ${((eq.lowBeatenRiver / eq.lowAtRiver) * 100).toFixed(1)}%`);
        cards += box('Low counterfeited', bits.join(' · '));
      }
      if (h.street === 'river' && !h.lowMade) cards += box('Low', h.canEverLow ? 'no low for you' : 'impossible');
    }
    cards += box('Hand equity', (eq.combined * 100).toFixed(1) + '% of the pot' +
      (potNow != null ? ` ≈ ${(eq.combined * potNow).toFixed(1)} of ${potNow}` : ''));
    $('handRead').innerHTML = cards;
  }
  function box(label, val) { return `<div><span>${label}</span>${val}</div>`; }

  /* ---------------- position guide ---------------- */
  function renderGuide() {
    const players = parseInt($('players').value, 10);
    const range = $('range').value;
    const here = $('position').value;
    const body = $('guideBody');
    body.innerHTML = '';
    for (const pid of E.positionsFor(players)) {
      const info = E.POSITION_INFO[pid];
      const th = E.preflopOpenThreshold(players, pid, range);
      const tr = document.createElement('tr');
      if (pid === here) tr.className = 'here';
      tr.innerHTML = `<td class="pos">${info.label}</td>` +
        `<td>${info.openPct}%</td>` +
        `<td>${(th * 100).toFixed(1)}%</td>` +
        `<td class="adv">${info.advice}</td>`;
      body.appendChild(tr);
    }
    $('guideHint').textContent = `· opening thresholds vs "${E.RANGE_LABELS[range]}" at ${players} players`;
  }

  /* ---------------- wire up ---------------- */
  $('players').addEventListener('change', () => { rebuildPositions(); renderGuide(); });
  $('position').addEventListener('change', renderGuide);
  $('range').addEventListener('change', renderGuide);
  $('goBtn').addEventListener('click', go);
  $('clearBtn').addEventListener('click', () => {
    state.hole = []; state.board = []; state.armed = null;
    showError(null); renderAll();
    $('answer').classList.add('hidden');
    $('idle').classList.remove('hidden');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { state.armed = null; renderAll(); }
  });

  function renderAll() { renderSlots(); renderPicker(); }

  rebuildPositions();
  renderAll();
  renderGuide();
})();
