/*
 * Big O Strategy Engine — 5-card Omaha Hi-Lo (8 or better)
 * Pure JS: hand evaluation, Monte-Carlo equity, and decision logic.
 * Works in the browser (window.BigOEngine) and in Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.BigOEngine = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   *  Cards: id = rank*4 + suit,  rank 0..12 = 2..A,  suit 0..3 = ♠♥♦♣
   * ------------------------------------------------------------------ */
  const RANK_CHARS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
  const SUIT_CHARS = ['s', 'h', 'd', 'c'];
  const SUIT_SYMBOLS = ['♠', '♥', '♦', '♣'];
  const RANK_NAMES = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight',
    'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
  const RANK_PLURALS = ['Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens',
    'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'];

  function parseCard(str) {
    if (typeof str !== 'string') return -1;
    const s = str.trim();
    if (s.length < 2) return -1;
    let rc = s[0].toUpperCase();
    let sc = s[1].toLowerCase();
    if (rc === '1' && s[1] === '0') { rc = 'T'; sc = s[2].toLowerCase(); }
    const rank = RANK_CHARS.indexOf(rc);
    let suit = SUIT_CHARS.indexOf(sc);
    if (suit < 0) suit = ['♠', '♥', '♦', '♣'].indexOf(s[1]);
    if (rank < 0 || suit < 0) return -1;
    return rank * 4 + suit;
  }

  function cardStr(id) { return RANK_CHARS[id >> 2] + SUIT_CHARS[id & 3]; }
  function cardLabel(id) { return RANK_CHARS[id >> 2] + SUIT_SYMBOLS[id & 3]; }
  function rankName(r) { return RANK_NAMES[r]; }
  function rankPlural(r) { return RANK_PLURALS[r]; }
  function rankChar(r) { return RANK_CHARS[r]; }

  /* ------------------------------------------------------------------ *
   *  5-card high evaluator  -> integer score
   *  score = cat<<20 | t1<<16 | t2<<12 | t3<<8 | t4<<4 | t5
   *  cat: 8 SF, 7 quads, 6 full house, 5 flush, 4 straight,
   *       3 trips, 2 two pair, 1 pair, 0 high card
   * ------------------------------------------------------------------ */
  function eval5(c1, c2, c3, c4, c5) {
    const s1 = c1 & 3, s2 = c2 & 3, s3 = c3 & 3, s4 = c4 & 3, s5 = c5 & 3;
    const flush = (s1 === s2 && s1 === s3 && s1 === s4 && s1 === s5);

    let r1 = c1 >> 2, r2 = c2 >> 2, r3 = c3 >> 2, r4 = c4 >> 2, r5 = c5 >> 2;
    // sort desc
    let t;
    if (r1 < r2) { t = r1; r1 = r2; r2 = t; }
    if (r2 < r3) { t = r2; r2 = r3; r3 = t; }
    if (r3 < r4) { t = r3; r3 = r4; r4 = t; }
    if (r4 < r5) { t = r4; r4 = r5; r5 = t; }
    if (r1 < r2) { t = r1; r1 = r2; r2 = t; }
    if (r2 < r3) { t = r2; r2 = r3; r3 = t; }
    if (r3 < r4) { t = r3; r3 = r4; r4 = t; }
    if (r1 < r2) { t = r1; r1 = r2; r2 = t; }
    if (r2 < r3) { t = r2; r2 = r3; r3 = t; }
    if (r1 < r2) { t = r1; r1 = r2; r2 = t; }

    const d1 = r1 !== r2, d2 = r2 !== r3, d3 = r3 !== r4, d4 = r4 !== r5;
    const distinct = d1 && d2 && d3 && d4;

    if (distinct) {
      let straight = false, top = 0;
      if (d1 && d2 && d3 && d4 && r1 - r5 === 4 &&
          r1 === r2 + 1 && r2 === r3 + 1 && r3 === r4 + 1 && r4 === r5 + 1) {
        straight = true; top = r1;
      } else if (r1 === 12 && r2 === 3 && r3 === 2 && r4 === 1 && r5 === 0) {
        straight = true; top = 3; // wheel A-2-3-4-5
      }
      if (flush) {
        if (straight) return (8 << 20) | (top << 16);
        return (5 << 20) | (r1 << 16) | (r2 << 12) | (r3 << 8) | (r4 << 4) | r5;
      }
      if (straight) return (4 << 20) | (top << 16);
      return (0 << 20) | (r1 << 16) | (r2 << 12) | (r3 << 8) | (r4 << 4) | r5;
    }

    // group sizes (flush impossible with duplicate ranks)
    let s = 1;
    if (r2 === r1) { s = 2; if (r3 === r1) { s = 3; if (r4 === r1) { s = 4; if (r5 === r1) { s = 5; } } } }

    if (s === 4) return (7 << 20) | (r1 << 16) | (r5 << 12);
    if (s === 3) {
      if (r4 === r5) return (6 << 20) | (r1 << 16) | (r4 << 12);
      return (3 << 20) | (r1 << 16) | (r4 << 12) | (r5 << 8);
    }
    if (s === 2) {
      if (r3 === r4) {
        if (r4 === r5) return (6 << 20) | (r3 << 16) | (r1 << 12); // trips r3, pair r1
        return (2 << 20) | (r1 << 16) | (r3 << 12) | (r5 << 8);   // pairs r1,r3 kicker r5
      }
      if (r4 === r5) return (2 << 20) | (r1 << 16) | (r4 << 12) | (r3 << 8);
      return (1 << 20) | (r1 << 16) | (r3 << 12) | (r4 << 8) | (r5 << 4);
    }
    // s === 1  -> first card unique; duplicates among r2..r5
    if (r2 === r3) {
      if (r3 === r4) {
        if (r4 === r5) return (7 << 20) | (r2 << 16) | (r1 << 12); // quads r2 kicker r1
        return (3 << 20) | (r2 << 16) | (r1 << 12) | (r5 << 8);    // trips r2 kickers r1,r5
      }
      if (r4 === r5) return (2 << 20) | (r2 << 16) | (r4 << 12) | (r1 << 8); // two pair r2 & r4, kicker r1
      return (1 << 20) | (r2 << 16) | (r1 << 12) | (r4 << 8) | (r5 << 4);    // one pair of r2, kickers r1,r4,r5
    }
    if (r3 === r4) {
      if (r4 === r5) return (3 << 20) | (r3 << 16) | (r1 << 12) | (r2 << 8);
      return (1 << 20) | (r3 << 16) | (r1 << 12) | (r2 << 8) | (r5 << 4); // one pair of r3, kickers r1,r2,r5
    }
    if (r4 === r5) return (1 << 20) | (r4 << 16) | (r1 << 12) | (r2 << 8) | (r3 << 4);
    return (0 << 20) | (r1 << 16) | (r2 << 12) | (r3 << 8) | (r4 << 4) | r5;
  }

  function hiCategory(score) { return score >> 20; }

  function nameFromHi(sc) {
    const cat = sc >> 20;
    const t1 = (sc >> 16) & 15, t2 = (sc >> 12) & 15;
    switch (cat) {
      case 8: return 'Straight flush, ' + rankName(t1) + ' high';
      case 7: return 'Four of a kind, ' + rankPlural(t1);
      case 6: return 'Full house, ' + rankPlural(t1) + ' full of ' + rankPlural(t2);
      case 5: return 'Flush, ' + rankName(t1) + ' high';
      case 4: return 'Straight, ' + rankName(t1) + ' high';
      case 3: return 'Three of a kind, ' + rankPlural(t1);
      case 2: return 'Two pair, ' + rankPlural(t1) + ' and ' + rankPlural(t2);
      case 1: return 'Pair of ' + rankPlural(t1);
      default: return rankName(t1) + ' high';
    }
  }

  /* ------------------------------------------------------------------ *
   *  A-5 low (8 or better).  Exactly 2 hole + 3 board.
   *  score = (16-v1)<<16 | (16-v2)<<12 | (16-v3)<<8 | (16-v4)<<4 | (16-v5)
   *  with v1<=v2<=...<=v5, A=1.  Higher score = better low. -1 = no low.
   * ------------------------------------------------------------------ */
  function lowVal(rank) { return rank === 12 ? 1 : rank + 2; }

  const _om = { hi: -1, lo: -1 };

  /* Evaluate hero/villain exactly: every legal 2-hole + 3-board combo.
   * Returns shared scratch object {_om} — read immediately. */
  function evalOmaha(hole, board) {
    let hi = -1, lo = -1;
    const h1c = hole.length, bn = board.length;
    for (let i = 0; i < h1c - 1; i++) {
      const a = hole[i];
      for (let j = i + 1; j < h1c; j++) {
        const b = hole[j];
        for (let x = 0; x < bn - 2; x++) {
          const p = board[x];
          for (let y = x + 1; y < bn - 1; y++) {
            const q = board[y];
            for (let z = y + 1; z < bn; z++) {
              const r = board[z];
              const s = eval5(a, b, p, q, r);
              if (s > hi) hi = s;
              // low
              const v1 = lowVal(a >> 2), v2 = lowVal(b >> 2);
              if (v1 <= 8 && v2 <= 8) {
                const w1 = lowVal(p >> 2), w2 = lowVal(q >> 2), w3 = lowVal(r >> 2);
                if (w1 <= 8 && w2 <= 8 && w3 <= 8) {
                  let m = 0, ok = true;
                  let vv;
                  vv = v1; if (m & (1 << vv)) ok = false; m |= 1 << vv;
                  vv = v2; if (m & (1 << vv)) ok = false; m |= 1 << vv;
                  vv = w1; if (m & (1 << vv)) ok = false; m |= 1 << vv;
                  vv = w2; if (m & (1 << vv)) ok = false; m |= 1 << vv;
                  vv = w3; if (m & (1 << vv)) ok = false; m |= 1 << vv;
                  if (ok) {
                    // sort asc
                    let a1 = v1, b1 = v2, c1 = w1, d1 = w2, e1 = w3, tt;
                    if (a1 > b1) { tt = a1; a1 = b1; b1 = tt; }
                    if (b1 > c1) { tt = b1; b1 = c1; c1 = tt; }
                    if (c1 > d1) { tt = c1; c1 = d1; d1 = tt; }
                    if (d1 > e1) { tt = d1; d1 = e1; e1 = tt; }
                    if (a1 > b1) { tt = a1; a1 = b1; b1 = tt; }
                    if (b1 > c1) { tt = b1; b1 = c1; c1 = tt; }
                    if (c1 > d1) { tt = c1; c1 = d1; d1 = tt; }
                    if (a1 > b1) { tt = a1; a1 = b1; b1 = tt; }
                    if (b1 > c1) { tt = b1; b1 = c1; c1 = tt; }
                    if (a1 > b1) { tt = a1; a1 = b1; b1 = tt; }
                    const sc = ((16 - a1) << 16) | ((16 - b1) << 12) | ((16 - c1) << 8) |
                               ((16 - d1) << 4) | (16 - e1);
                    if (sc > lo) lo = sc;
                  }
                }
              }
            }
          }
        }
      }
    }
    _om.hi = hi; _om.lo = lo;
    return _om;
  }

  function omahaHi(hole, board) { return evalOmaha(hole, board).hi; }
  function omahaLow(hole, board) { return evalOmaha(hole, board).lo; }

  function lowName(sc) {
    if (sc < 0) return null;
    const v = [
      16 - ((sc >> 16) & 15), 16 - ((sc >> 12) & 15), 16 - ((sc >> 8) & 15),
      16 - ((sc >> 4) & 15), 16 - (sc & 15)
    ];
    const nm = v.map(x => x === 1 ? 'A' : String(x));
    const top = v[4];
    const suffix = top === 8 ? ' (eight-high)' : top === 7 ? ' (seven-high)' :
      top === 6 ? ' (six-high)' : top === 5 && v[0] === 1 ? ' (the wheel)' :
      ' (' + (top === 1 ? 'A' : top) + '-high)';
    return nm.join('-') + suffix;
  }

  /* ------------------------------------------------------------------ *
   *  Hand features (preflop description)
   * ------------------------------------------------------------------ */
  function handFeatures(hole) {
    const rankCount = new Array(13).fill(0);
    const suitCount = new Array(4).fill(0);
    let lows = 0;
    for (const id of hole) {
      const r = id >> 2; rankCount[r]++; suitCount[id & 3]++;
      if (lowVal(r) <= 8) lows++;
    }
    const pairs = [];
    let trips = 0, quads = 0;
    for (let r = 12; r >= 0; r--) {
      if (rankCount[r] === 4) quads++;
      else if (rankCount[r] === 3) trips++;
      else if (rankCount[r] === 2) pairs.push(r);
    }
    let maxSuit = 0, suited = false;
    for (const c of suitCount) if (c > maxSuit) maxSuit = c;
    if (maxSuit >= 2) suited = true;
    // connectivity (unique ranks, wheel-aware)
    const uniq = [];
    for (let r = 0; r < 13; r++) if (rankCount[r]) uniq.push(r);
    let straighty = 0;
    for (let i = 0; i < uniq.length - 1; i++) {
      const gap = uniq[i + 1] - uniq[i];
      if (gap === 1) straighty += 2;
      else if (gap === 2) straighty += 1;
      else if (gap === 3) straighty += 0.4;
    }
    if (rankCount[12] && rankCount[0]) straighty += 1;   // A-2
    if (rankCount[12] && rankCount[3]) straighty += 0.6; // A-5
    let highCards = 0;
    for (const id of hole) { const r = id >> 2; if (r >= 11) highCards++; }
    return { pairs, trips, quads, suited, maxSuit, lows, straighty, highCards,
             lowPotential: lows >= 4 ? 'excellent' : lows === 3 ? 'strong' :
                           lows === 2 ? 'medium' : lows === 1 ? 'weak' : 'none' };
  }

  /* ------------------------------------------------------------------ *
   *  Opponent ranges: score-based percentile pools
   * ------------------------------------------------------------------ */
  const RANGE_KEYS = { tight: 0.15, typical: 0.25, loose: 0.35, random: 1.0 };
  const RANGE_LABELS = {
    tight: 'Tight (top 15%)', typical: 'Typical (top 25%)',
    loose: 'Loose (top 35%)', random: 'Random hands'
  };
  const RANGE_SCALE = { tight: 1.05, typical: 1.0, loose: 0.95, random: 0.90 };

  function handScore(h) {
    const rc = new Array(13).fill(0), sc = new Array(4).fill(0);
    for (const id of h) { rc[id >> 2]++; sc[id & 3]++; }
    let s = 0;
    for (let r = 0; r < 13; r++) {
      const c = rc[r];
      if (c === 2) s += 0.5 + (r === 12 ? 0.5 : r === 11 ? 0.25 : 0);
      else if (c === 3) s += 1.1;
      else if (c === 4) s += 2.0;
      else if (c === 5) s += 3.5;
    }
    let ms = 0; for (const c of sc) if (c > ms) ms = c;
    if (ms === 2) s += 0.3; else if (ms === 3) s += 0.65;
    else if (ms === 4) s += 1.0; else if (ms === 5) s += 1.6;
    const uniq = [];
    for (let r = 0; r < 13; r++) if (rc[r]) uniq.push(r);
    for (let i = 0; i < uniq.length - 1; i++) {
      const gap = uniq[i + 1] - uniq[i];
      if (gap === 1) s += 0.28; else if (gap === 2) s += 0.16; else if (gap === 3) s += 0.05;
    }
    if (rc[12]) { if (rc[0]) s += 0.08; if (rc[1]) s += 0.06; if (rc[2]) s += 0.06; if (rc[3]) s += 0.04; }
    let lows = 0;
    for (const id of h) if (lowVal(id >> 2) <= 8) lows++;
    s += lows * 0.12;
    if (lows >= 3) s += 0.18;
    if (lows >= 4) s += 0.20;
    if (lows === 5) s += 0.15;
    return s;
  }

  const _poolCache = {};
  function getPool(range) {
    if (_poolCache[range]) return _poolCache[range];
    const p = RANGE_KEYS[range] != null ? RANGE_KEYS[range] : 0.25;
    const N = 6000;
    const hands = [], scores = [];
    const used = new Uint8Array(52);
    for (let i = 0; i < N; i++) {
      used.fill(0);
      const hand = [];
      for (let k = 0; k < 5; k++) {
        let c, guard = 0;
        do { c = (Math.random() * 52) | 0; guard++; } while (used[c] && guard < 100);
        used[c] = 1; hand.push(c);
      }
      hands.push(hand); scores.push(handScore(hand));
    }
    let pool;
    if (p >= 1) pool = hands;
    else {
      const sorted = scores.slice().sort((a, b) => a - b);
      const thr = sorted[Math.min(N - 1, Math.floor((1 - p) * N))];
      pool = hands.filter((h, i) => scores[i] >= thr);
    }
    _poolCache[range] = pool;
    return pool;
  }

  /* ------------------------------------------------------------------ *
   *  Monte-Carlo equity (synchronous core)
   * ------------------------------------------------------------------ */
  function equityCore(opts) {
    const hole = opts.hole, board = opts.board, players = opts.players;
    const sims = opts.sims || 10000;
    const pool = getPool(opts.range || 'typical');
    const nVill = players - 1;
    const boardLen = board.length;
    const need = 5 - boardLen;

    // fixed used cards (hero + fixed board) and free deck
    const fixed = new Uint8Array(52);
    for (const id of hole) fixed[id] = 1;
    for (const id of board) fixed[id] = 1;
    const baseFree = [];
    for (let i = 0; i < 52; i++) if (!fixed[i]) baseFree.push(i);

    const used = new Uint8Array(52);
    const scratchDeck = new Int32Array(64);
    const fullBoard = new Int32Array(5);
    const heroHole = hole;
    const villHole = [0, 0, 0, 0, 0];
    const vHoles = new Int32Array(Math.max(nVill, 1) * 5);

    let hiWin = 0, hiTie = 0, loWin = 0, loTie = 0;
    let scoop = 0, loss = 0, shareSum = 0, lowDealt = 0;
    let b25 = 0, b50 = 0, b75 = 0;
    let lowAtTurn = 0, lowBeatenTurn = 0, lowAtRiver = 0, lowBeatenRiver = 0;

    for (let sim = 0; sim < sims; sim++) {
      used.set(fixed);
      // deal remaining board
      const nFree = baseFree.length;
      scratchDeck.set(baseFree);
      for (let i = 0; i < need; i++) {
        const j = i + ((Math.random() * (nFree - i)) | 0);
        const tmp = scratchDeck[i]; scratchDeck[i] = scratchDeck[j]; scratchDeck[j] = tmp;
        fullBoard[boardLen + i] = scratchDeck[i];
      }
      for (let i = 0; i < boardLen; i++) fullBoard[i] = board[i];
      for (let i = 0; i < need; i++) used[fullBoard[i]] = 1;

      // hero
      const he = evalOmaha(heroHole, fullBoard);
      let heroHi = he.hi, heroLo = he.lo;
      let hiMax = heroHi, hiCount = 1;
      let loBest = heroLo, loCount = heroLo >= 0 ? 1 : 0;

      // villains
      for (let v = 0; v < nVill; v++) {
        let dealt = false;
        for (let attempt = 0; attempt < 14 && !dealt; attempt++) {
          const ph = pool[(Math.random() * pool.length) | 0];
          let ok = true;
          for (let k = 0; k < 5; k++) if (used[ph[k]]) { ok = false; break; }
          if (!ok) continue;
          for (let k = 0; k < 5; k++) { villHole[k] = ph[k]; used[ph[k]] = 1; }
          dealt = true;
        }
        if (!dealt) {
          // fallback: random 5 from remaining
          const rem = [];
          for (let i = 0; i < 52; i++) if (!used[i]) rem.push(i);
          for (let k = 0; k < 5; k++) {
            const idx = (Math.random() * rem.length) | 0;
            villHole[k] = rem[idx]; used[rem[idx]] = 1; rem.splice(idx, 1);
          }
        }
        for (let k = 0; k < 5; k++) vHoles[v * 5 + k] = villHole[k];
        const ve = evalOmaha(villHole, fullBoard);
        if (ve.hi > hiMax) { hiMax = ve.hi; hiCount = 1; }
        else if (ve.hi === hiMax) hiCount++;
        if (ve.lo >= 0) {
          if (ve.lo > loBest) { loBest = ve.lo; loCount = 1; }
          else if (ve.lo === loBest) loCount++;
        }
      }

      // low counterfeiting: your low at the turn vs at the river
      const board4 = fullBoard.subarray(0, 4);
      const heroTLo = evalOmaha(heroHole, board4).lo;
      let vTBest = -1;
      for (let v = 0; v < nVill; v++) {
        const tl = evalOmaha(vHoles.subarray(v * 5, v * 5 + 5), board4).lo;
        if (tl > vTBest) vTBest = tl;
      }
      if (heroTLo >= 0) { lowAtTurn++; if (vTBest > heroTLo) lowBeatenTurn++; }
      if (heroLo >= 0) { lowAtRiver++; if (loBest > heroLo) lowBeatenRiver++; }

      const heroHiWins = heroHi === hiMax;
      const hiShare = heroHiWins ? (hiCount > 1 ? 0.5 : 1) : 0;
      const lowExists = loBest >= 0;
      let loShare = 0;
      if (lowExists && heroLo === loBest) loShare = loCount > 1 ? 0.5 : 1;

      const share = hiShare * (lowExists ? 0.5 : 1) + loShare * 0.5;
      shareSum += share;
      if (share === 0.25) b25++;
      else if (share === 0.5) b50++;
      else if (share === 0.75) b75++;
      if (share === 1) scoop++;
      else if (share === 0) loss++;
      if (heroHiWins) { if (hiCount > 1) hiTie++; else hiWin++; }
      if (lowExists) {
        lowDealt++;
        if (heroLo === loBest) { if (loCount > 1) loTie++; else loWin++; }
      }
    }

    return {
      sims,
      hi: (hiWin + 0.5 * hiTie) / sims,
      lo: (loWin + 0.5 * loTie) / sims,
      combined: shareSum / sims,
      scoop: scoop / sims,
      loss: loss / sims,
      partial: 1 - scoop / sims - loss / sims,
      lowRate: lowDealt / sims,
      share25: b25 / sims,
      share50: b50 / sims,
      share75: b75 / sims,
      lowAtTurn: lowAtTurn / sims,
      lowBeatenTurn: lowBeatenTurn / sims,
      lowAtRiver: lowAtRiver / sims,
      lowBeatenRiver: lowBeatenRiver / sims
    };
  }

  function sleep0() { return new Promise(r => setTimeout(r, 0)); }

  const ACCURACY = {
    fast:    { pre: 6000,  flop: 10000, turn: 15000, river: 15000 },
    normal:  { pre: 20000, flop: 25000, turn: 40000, river: 40000 },
    precise: { pre: 50000, flop: 70000, turn: 100000, river: 100000 }
  };

  function streetOf(board) {
    if (!board || board.length === 0) return 'preflop';
    if (board.length === 3) return 'flop';
    if (board.length === 4) return 'turn';
    return 'river';
  }

  function simsFor(acc, street) {
    const table = ACCURACY[acc] || ACCURACY.normal;
    if (street === 'preflop') return table.pre;
    if (street === 'flop') return table.flop;
    if (street === 'turn') return table.turn;
    return table.river;
  }

  async function computeEquity(opts, onProgress) {
    const street = streetOf(opts.board);
    const total = opts.sims || simsFor(opts.accuracy || 'normal', street);
    const batch = 400;
    let done = 0;
    // accumulate partial results by re-running core on batches
    const acc = { sims: 0, hi: 0, lo: 0, combined: 0, scoop: 0, loss: 0, partial: 0, lowRate: 0,
      share25: 0, share50: 0, share75: 0,
      lowAtTurn: 0, lowBeatenTurn: 0, lowAtRiver: 0, lowBeatenRiver: 0 };
    while (done < total) {
      const n = Math.min(batch, total - done);
      const r = equityCore(Object.assign({}, opts, { sims: n }));
      acc.sims += r.sims;
      acc.hi += r.hi * r.sims; acc.lo += r.lo * r.sims;
      acc.combined += r.combined * r.sims; acc.scoop += r.scoop * r.sims;
      acc.loss += r.loss * r.sims; acc.partial += r.partial * r.sims;
      acc.lowRate += r.lowRate * r.sims;
      acc.share25 += r.share25 * r.sims; acc.share50 += r.share50 * r.sims; acc.share75 += r.share75 * r.sims;
      acc.lowAtTurn += r.lowAtTurn * r.sims; acc.lowBeatenTurn += r.lowBeatenTurn * r.sims;
      acc.lowAtRiver += r.lowAtRiver * r.sims; acc.lowBeatenRiver += r.lowBeatenRiver * r.sims;
      done += n;
      if (onProgress) onProgress(done, total);
      if (done < total) await sleep0();
    }
    const s = acc.sims;
    return {
      sims: s, hi: acc.hi / s, lo: acc.lo / s, combined: acc.combined / s,
      scoop: acc.scoop / s, loss: acc.loss / s, partial: acc.partial / s,
      lowRate: acc.lowRate / s,
      share25: acc.share25 / s, share50: acc.share50 / s, share75: acc.share75 / s,
      lowAtTurn: acc.lowAtTurn / s, lowBeatenTurn: acc.lowBeatenTurn / s,
      lowAtRiver: acc.lowAtRiver / s, lowBeatenRiver: acc.lowBeatenRiver / s
    };
  }

  /* ------------------------------------------------------------------ *
   *  Positions
   * ------------------------------------------------------------------ */
  const POSITION_SETS = {
    9: ['UTG', 'UTG1', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
    8: ['UTG', 'UTG1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
    7: ['UTG', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
    6: ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'],
    5: ['UTG', 'CO', 'BTN', 'SB', 'BB'],
    4: ['UTG', 'BTN', 'SB', 'BB'],
    3: ['BTN', 'SB', 'BB'],
    2: ['BTN', 'BB']
  };

  const POSITION_INFO = {
    UTG:  { label: 'UTG (under the gun)', openPct: 12, pfTol: 0.020,
            advice: 'Earliest seat. Open only premium hands that have both high AND low value (pairs, suits, low cards).' },
    UTG1: { label: 'UTG+1', openPct: 14, pfTol: 0.018,
            advice: 'Still early. Require strong connectivity plus low-card support.' },
    MP:   { label: 'Middle position', openPct: 16, pfTol: 0.014,
            advice: 'Mix of premiums and hands that play well multi-way (suited, connected, low cards).' },
    LJ:   { label: 'Lojack', openPct: 18, pfTol: 0.010,
            advice: 'Middle-late. Widen slightly — one pair with a low or a strong suited ace works.' },
    HJ:   { label: 'Hijack', openPct: 21, pfTol: 0.005,
            advice: 'Late. Attack weaker blinds; hands with 3+ low cards gain value here.' },
    CO:   { label: 'Cutoff', openPct: 26, pfTol: -0.010,
            advice: 'Late position with only the button and blinds behind. Open a wide, playable range.' },
    BTN:  { label: 'Button', openPct: 34, pfTol: -0.015,
            advice: 'Best position. Play aggressively — positional advantage is huge in split-pot Big O.' },
    SB:   { label: 'Small blind', openPct: 28, pfTol: -0.010,
            advice: 'Out of position postflop but acts late preflop. Open strong; avoid marginal limps.' },
    BB:   { label: 'Big blind', openPct: 40, pfTol: 0.000,
            advice: 'Best pot odds preflop. Defend wide vs small opens, but punish over limps.' }
  };

  function positionsFor(players) {
    return POSITION_SETS[players] || POSITION_SETS[9];
  }

  function isIP(pos, players) {
    if (players === 2) return pos === 'BTN';
    return pos === 'BTN' || pos === 'CO';
  }

  /* ------------------------------------------------------------------ *
   *  Preflop open thresholds from calibrated equity quantiles.
   *  EQ_QUANTILES[oppCount][pctPoint] = combined hi-lo equity
   * ------------------------------------------------------------------ */
  const PCT_POINTS = [50, 60, 65, 70, 75, 80, 85, 90, 95];
  // Calibration output: combined hi-lo equity quantiles vs 'typical' ranges,
  // indexed by number of opponents [1..8]. Filled by calibrate.js.
  const EQ_QUANTILES = {
    1: [0.500, 0.537, 0.549, 0.561, 0.574, 0.589, 0.607, 0.631, 0.670],
    2: [0.375, 0.404, 0.413, 0.423, 0.434, 0.447, 0.463, 0.485, 0.522],
    3: [0.301, 0.327, 0.336, 0.346, 0.356, 0.369, 0.384, 0.406, 0.444],
    4: [0.255, 0.280, 0.289, 0.298, 0.308, 0.321, 0.336, 0.358, 0.397],
    5: [0.224, 0.248, 0.257, 0.266, 0.276, 0.289, 0.304, 0.326, 0.366],
    6: [0.202, 0.226, 0.235, 0.244, 0.254, 0.267, 0.283, 0.305, 0.345],
    7: [0.186, 0.209, 0.218, 0.228, 0.238, 0.251, 0.267, 0.289, 0.330],
    8: [0.174, 0.197, 0.206, 0.216, 0.226, 0.239, 0.255, 0.277, 0.319]
  };

  function quantile(opp, pct) {
    const arr = EQ_QUANTILES[Math.max(1, Math.min(8, opp))];
    if (!arr) return 0.25;
    if (pct <= PCT_POINTS[0]) {
      const slope = (arr[1] - arr[0]) / (PCT_POINTS[1] - PCT_POINTS[0]);
      return Math.max(0.05, arr[0] + slope * (pct - PCT_POINTS[0]));
    }
    if (pct >= PCT_POINTS[PCT_POINTS.length - 1]) {
      const n = PCT_POINTS.length;
      const slope = (arr[n - 1] - arr[n - 2]) / (PCT_POINTS[n - 1] - PCT_POINTS[n - 2]);
      return arr[n - 1] + slope * (pct - PCT_POINTS[n - 1]);
    }
    for (let i = 0; i < PCT_POINTS.length - 1; i++) {
      if (pct >= PCT_POINTS[i] && pct <= PCT_POINTS[i + 1]) {
        const f = (pct - PCT_POINTS[i]) / (PCT_POINTS[i + 1] - PCT_POINTS[i]);
        return arr[i] + f * (arr[i + 1] - arr[i]);
      }
    }
    return arr[0];
  }

  function preflopOpenThreshold(players, position, range) {
    const opp = Math.max(1, Math.min(8, players - 1));
    let openPct;
    if (players === 2 && position === 'BTN') openPct = 48;
    else if (players === 2 && position === 'BB') openPct = 45;
    else openPct = (POSITION_INFO[position] || POSITION_INFO.MP).openPct;
    const pct = 100 - openPct;
    const scale = RANGE_SCALE[range] != null ? RANGE_SCALE[range] : 1;
    return quantile(opp, pct) * scale;
  }

  /* ------------------------------------------------------------------ *
   *  Nut-hand scans: what the next card does for the BEST possible hand
   * ------------------------------------------------------------------ */
  function low5(c1, c2, c3, c4, c5) {
    let v1 = lowVal(c1 >> 2), v2 = lowVal(c2 >> 2), v3 = lowVal(c3 >> 2),
        v4 = lowVal(c4 >> 2), v5 = lowVal(c5 >> 2);
    if (v1 > 8 || v2 > 8 || v3 > 8 || v4 > 8 || v5 > 8) return -1;
    let t;
    if (v1 > v2) { t = v1; v1 = v2; v2 = t; }
    if (v2 > v3) { t = v2; v2 = v3; v3 = t; }
    if (v3 > v4) { t = v3; v3 = v4; v4 = t; }
    if (v4 > v5) { t = v4; v4 = v5; v5 = t; }
    if (v1 > v2) { t = v1; v1 = v2; v2 = t; }
    if (v2 > v3) { t = v2; v2 = v3; v3 = t; }
    if (v3 > v4) { t = v3; v3 = v4; v4 = t; }
    if (v1 > v2) { t = v1; v1 = v2; v2 = t; }
    if (v2 > v3) { t = v2; v2 = v3; v3 = t; }
    if (v1 > v2) { t = v1; v1 = v2; v2 = t; }
    if (v1 === v2 || v2 === v3 || v3 === v4 || v4 === v5) return -1;
    return ((16 - v1) << 16) | ((16 - v2) << 12) | ((16 - v3) << 8) | ((16 - v4) << 4) | (16 - v5);
  }

  /* Best hand ANY single villain could hold: any 2 of `rem` + 3 of `ext`.
   * `excl` = card id to skip (the future card being tested), or -1.
   * Returns {hi: best high score, lo: best qualifying low score or -1}. */
  function villainMaxHiLo(ext, rem, excl) {
    let hi = -1, lo = -1;
    const bn = ext.length;
    for (let i = 0; i < rem.length - 1; i++) {
      const a = rem[i]; if (a === excl) continue;
      for (let j = i + 1; j < rem.length; j++) {
        const b = rem[j]; if (b === excl) continue;
        for (let x = 0; x < bn - 2; x++) {
          const p = ext[x];
          for (let y = x + 1; y < bn - 1; y++) {
            const q = ext[y];
            for (let z = y + 1; z < bn; z++) {
              const r = ext[z];
              const s = eval5(a, b, p, q, r);
              if (s > hi) hi = s;
              const l = low5(a, b, p, q, r);
              if (l > lo) lo = l;
            }
          }
        }
      }
    }
    return { hi, lo };
  }

  /* Scan every unseen next-street card:
   *  - improve:  strictly improves your high hand
   *  - hiNut:    gives you the UNBEATABLE best high hand (the nuts)
   *  - loMake:   gives you a qualifying low
   *  - loNut:    gives you the unbeatable best low (the nut low)          */
  function outsScan(hole, board) {
    const seen = new Uint8Array(52);
    for (const id of hole) seen[id] = 1;
    for (const id of board) seen[id] = 1;
    const rem = [];
    for (let i = 0; i < 52; i++) if (!seen[i]) rem.push(i);
    const cur = evalOmaha(hole, board);
    const curHi = cur.hi;
    const ext = new Array(board.length + 1);
    for (let i = 0; i < board.length; i++) ext[i] = board[i];
    let total = 0, improve = 0, hiNut = 0, loMake = 0, loNut = 0;
    for (const c of rem) {
      total++;
      ext[board.length] = c;
      const he = evalOmaha(hole, ext);
      const heroHi = he.hi, heroLo = he.lo;
      if (heroHi > curHi) improve++;
      const vm = villainMaxHiLo(ext, rem, c);
      if (heroHi >= vm.hi) hiNut++;
      if (heroLo >= 0) {
        loMake++;
        if (heroLo >= vm.lo) loNut++;
      }
    }
    return { total, improve, hiNut, loMake, loNut };
  }

  /* ------------------------------------------------------------------ *
   *  Hand description for the UI
   * ------------------------------------------------------------------ */
  function describeHand(hole, board) {
    const street = streetOf(board);
    const lowCards = hole.filter(id => lowVal(id >> 2) <= 8).length;
    const feats = street === 'preflop' ? handFeatures(hole) : null;
    const out = {
      street, lowCards, features: feats,
      hiName: null, hiScore: -1, loScore: -1, lowName: null, lowMade: false, lowPossible: false,
      hiOuts: null, nutHiOuts: null, outTotal: null, hiOutsWhere: null,
      lowOuts: null, nutLowOuts: null, lowOutsWhere: null,
      hiIsNuts: null, loIsNuts: null,
      liveLowCards: null, canEverLow: lowCards >= 2
    };
    if (street === 'preflop') return out;

    const cur = evalOmaha(hole, board);
    out.hiScore = cur.hi;
    out.loScore = cur.lo;
    out.hiName = nameFromHi(cur.hi);
    out.lowMade = cur.lo >= 0;
    out.lowPossible = cur.lo >= 0;
    out.lowName = cur.lo >= 0 ? lowName(cur.lo) : null;

    // unseen cards
    const seen = new Uint8Array(52);
    for (const id of hole) seen[id] = 1;
    for (const id of board) seen[id] = 1;
    const rem = [];
    for (let i = 0; i < 52; i++) if (!seen[i]) rem.push(i);

    // is the current hand unbeatable right now?
    const vmNow = villainMaxHiLo(board, rem, -1);
    out.hiIsNuts = out.hiScore >= vmNow.hi;
    if (out.lowMade) out.loIsNuts = out.loScore >= vmNow.lo;

    if (street === 'river') return out;

    // outs to the next street
    const scan = outsScan(hole, board);
    out.outTotal = scan.total;
    out.hiOuts = scan.improve;
    out.nutHiOuts = scan.hiNut;
    out.hiOutsWhere = street === 'flop' ? 'on the turn' : 'on the river';
    out.lowOutsWhere = out.hiOutsWhere;

    if (!out.canEverLow) {
      out.lowOuts = 0; out.nutLowOuts = 0;
      return out;
    }
    out.lowOuts = scan.loMake;
    out.nutLowOuts = scan.loNut;
    if (street === 'flop') out.liveLowCards = countLiveLow(hole, board);
    return out;
  }

  /* Flop only: turn cards after which some river card still completes a low. */
  function countLiveLow(hole, board) {
    const seen = new Uint8Array(52);
    for (const id of hole) seen[id] = 1;
    for (const id of board) seen[id] = 1;
    let live = 0;
    const ext = board.slice(); ext.push(0);
    for (let c = 0; c < 52; c++) {
      if (seen[c]) continue;
      if (lowVal(c >> 2) > 8) continue;
      ext[3] = c;
      let alive = false;
      for (let d = 0; d < 52; d++) {
        if (seen[d] || d === c) continue;
        if (lowVal(d >> 2) > 8) continue;
        ext[4] = d;
        if (evalOmaha(hole, ext).lo >= 0) { alive = true; break; }
      }
      if (alive) live++;
    }
    return live;
  }

  /* ------------------------------------------------------------------ *
   *  Decision logic
   * ------------------------------------------------------------------ */
  function roundChips(x) {
    if (x >= 100) return Math.max(5, Math.round(x / 5) * 5);
    return Math.max(1, Math.round(x));
  }
  function pct(x) { return (x * 100).toFixed(1) + '%'; }

  async function decide(opts, onProgress) {
    const hole = opts.hole;
    const board = opts.board || [];
    const players = Math.max(2, Math.min(9, opts.players || 9));
    const position = opts.position || 'BTN';
    const pot = Math.max(1, opts.pot || 1);
    const toCall = Math.max(0, opts.toCall || 0);
    const stack = opts.stack > 0 ? opts.stack : 10000;
    const range = opts.range || 'typical';
    const accuracy = opts.accuracy || 'normal';
    const bb = opts.bb > 0 ? opts.bb : 2;

    const street = streetOf(board);
    const info = POSITION_INFO[position] || POSITION_INFO.MP;
    const multiway = players >= 4;
    const ip = isIP(position, players);

    const equity = await computeEquity({ hole, board, players, range, accuracy }, onProgress);
    const potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;
    const hand = describeHand(hole, board);

    const reasons = [];
    const eq = equity.combined;
    let action = 'FOLD', actionLabel = 'Fold', sizeChips = 0, sizePctPot = 0, allIn = false;
    let openThreshold = null;

    reasons.push(`Equity vs ${players - 1} opponent${players > 2 ? 's' : ''} (${RANGE_LABELS[range]}): ` +
      `${pct(eq)} total — high ${pct(equity.hi)}, low ${pct(equity.lo)}, scoop ${pct(equity.scoop)}.`);
    reasons.push(`Expected share of the pot: ${pct(eq)} ≈ ${(eq * pot).toFixed(1)} of ${pot} chips — ` +
      `the high and low halves split between everyone holding a winning share.`);

    if (hand.hiName) reasons.push('Current high hand: ' + hand.hiName + (hand.hiIsNuts ? " — the nuts (can't be beaten)." : '.'));
    if (street !== 'preflop') {
      if (hand.lowMade) reasons.push('Low made: ' + hand.lowName + (hand.loIsNuts ? ' — the nut low.' : '.'));
      else if (!hand.canEverLow) reasons.push('No low possible (need two cards 8-or-better in your hand).');
      else if (hand.lowOuts != null) {
        reasons.push(`Low outs ${hand.lowOutsWhere}: ${hand.lowOuts} of ${hand.outTotal} cards make a low (${pct(hand.lowOuts / hand.outTotal)}), nut low: ${hand.nutLowOuts}.`);
        if (street === 'flop') reasons.push(`Low alive by the river: ${hand.liveLowCards} of ${hand.outTotal} turn cards (${pct(hand.liveLowCards / hand.outTotal)}) still let a river card complete a low.`);
      }
      if (hand.hiOuts != null) {
        reasons.push(`Nut outs ${hand.hiOutsWhere}: ${hand.nutHiOuts} of ${hand.outTotal} (${pct(hand.nutHiOuts / hand.outTotal)}) give you the unbeatable best hand.`);
        reasons.push(`Improves your high hand anywhere: ${hand.hiOuts} of ${hand.outTotal}.`);
      }
      if (street !== 'river' && (equity.lowAtTurn > 0.005 || equity.lowAtRiver > 0.005)) {
        const bits = [];
        if (equity.lowAtTurn > 0.005) bits.push(`at the turn ${pct(equity.lowBeatenTurn / equity.lowAtTurn)}`);
        if (equity.lowAtRiver > 0.005) bits.push(`by the river ${pct(equity.lowBeatenRiver / equity.lowAtRiver)}`);
        reasons.push(`Low counterfeited: when you hold a low it's beaten ${bits.join(', ')}.`);
      }
    } else {
      reasons.push(`Preflop: ${hand.lowCards}/5 low cards (low potential: ${hand.features.lowPotential})` +
        (hand.features.pairs.length || hand.features.trips ? `, pairs: ${hand.features.pairs.map(rankChar).join(', ') || (hand.features.trips ? 'trips' : '')}` : '') +
        (hand.features.suited ? `, ${hand.features.maxSuit}-way suited` : '') + '.');
    }

    if (street === 'preflop') {
      openThreshold = preflopOpenThreshold(players, position, range);
      if (toCall > 0) {
        const tol = info.pfTol + (multiway ? 0.01 : 0);
        const need = potOdds + tol;
        reasons.push(`Pot odds need ${pct(potOdds)}; you have ${pct(eq)} (threshold ${pct(need)}).`);
        if (eq >= potOdds + 0.13) {
          action = 'RAISE';
          const raiseTo = roundChips(pot + 2 * toCall);
          sizeChips = Math.min(raiseTo, stack);
          sizePctPot = sizeChips / pot;
          if (sizeChips >= stack) { allIn = true; actionLabel = 'Raise all-in'; }
          else actionLabel = `Raise to ${sizeChips}`;
          reasons.push('Equity is far above pot odds — re-raise for value (pot-size in pot-limit).');
        } else if (eq >= need) {
          action = 'CALL';
          sizeChips = Math.min(toCall, stack);
          if (toCall >= stack) { allIn = true; actionLabel = 'Call all-in'; }
          else actionLabel = `Call ${sizeChips}`;
          reasons.push(ip ? 'Close to the odds in position — call.' : 'Pot odds are acceptable — call and evaluate postflop.');
        } else {
          action = 'FOLD'; actionLabel = 'Fold';
          reasons.push(`Below the calling threshold — fold${eq >= potOdds ? ' (marginal, pot odds alone are not enough without position)' : ''}.`);
        }
      } else {
        reasons.push(`Open threshold for ${info.label} here: ${pct(openThreshold)} (top ${info.openPct}% of hands).`);
        if (eq >= openThreshold) {
          action = 'RAISE';
          sizeChips = roundChips(3.5 * bb);
          if (sizeChips >= stack) { allIn = true; actionLabel = 'Raise all-in'; }
          else actionLabel = `Raise to ${sizeChips} (3.5×BB open)`;
          sizePctPot = sizeChips / pot;
          reasons.push('Hand clears the opening threshold — raise (pot-limit standard open is 3.5×BB).');
        } else if (position === 'BB') {
          action = 'CHECK'; actionLabel = 'Check'; sizeChips = 0;
          reasons.push('Below your open threshold — check your option in the big blind.');
        } else {
          action = 'FOLD'; actionLabel = 'Fold';
          reasons.push('Below the opening threshold for this position — fold.');
        }
      }
    } else {
      // postflop
      if (toCall > 0) {
        const req = potOdds;
        const tol = (ip ? -0.02 : 0.02) + (multiway ? 0.01 : 0);
        const raiseMargin = 0.15 + (multiway ? 0.03 : 0);
        reasons.push(`Pot odds require ${pct(req)}; you have ${pct(eq)}.`);
        if (toCall >= stack) {
          if (eq >= req * 0.95) {
            action = 'CALL'; allIn = true; actionLabel = 'Call all-in';
            sizeChips = stack;
            reasons.push('Pot odds are strong enough to call off your stack.');
          } else {
            action = 'FOLD'; actionLabel = 'Fold';
            reasons.push('Not enough equity to call all-in.');
          }
        } else if (eq >= req + raiseMargin) {
          action = 'RAISE';
          const strong = eq >= req + raiseMargin + 0.10;
          const raiseTo = strong
            ? pot + 2 * toCall                       // pot-size raise (PL max)
            : toCall + 0.66 * (pot + toCall);        // ~66% pot raise
          const minRaiseTo = 2 * toCall;
          sizeChips = Math.min(Math.max(roundChips(raiseTo), roundChips(minRaiseTo)), stack);
          if (sizeChips >= stack) { allIn = true; actionLabel = 'Raise all-in'; }
          else actionLabel = `Raise to ${sizeChips}`;
          sizePctPot = sizeChips / pot;
          reasons.push(strong
            ? 'Well ahead of the calling price — raise big for value (pot-size).'
            : 'Ahead of the odds — a value raise (~66% pot) keeps worse hands in.');
        } else if (eq >= req + tol) {
          action = 'CALL';
          sizeChips = Math.min(toCall, stack);
          actionLabel = `Call ${sizeChips}`;
          reasons.push(ip ? 'In position and ahead of the pot-odds line — call.'
                          : 'Pot odds are covered — call (marginal out of position).');
        } else {
          action = 'FOLD'; actionLabel = 'Fold';
          reasons.push(`Equity ${pct(eq)} is below the ${pct(req + Math.max(tol, 0))} needed — fold.`);
        }
      } else {
        const valueTh = players === 2 ? 0.58 : players === 3 ? 0.60 : 0.62;
        const semiTh = players === 2 ? 0.40 : 0.44;
        const drawNow = street !== 'river' &&
          ((hand.hiOuts != null && hand.hiOuts >= 6) ||
           (hand.lowOuts != null && hand.lowOuts >= 6) ||
           (hand.liveLowCards != null && hand.liveLowCards >= 8));
        if (eq >= 0.75) {
          action = 'BET';
          sizePctPot = 0.75;
          sizeChips = Math.min(roundChips(0.75 * pot), stack);
          if (sizeChips >= stack) { allIn = true; actionLabel = 'Bet all-in'; }
          else actionLabel = `Bet ${sizeChips} (75% pot)`;
          reasons.push('Crushing equity — bet big for value.');
        } else if (eq >= valueTh) {
          action = 'BET';
          sizePctPot = 0.66;
          sizeChips = Math.min(roundChips(0.66 * pot), stack);
          if (sizeChips >= stack) { allIn = true; actionLabel = 'Bet all-in'; }
          else actionLabel = `Bet ${sizeChips} (66% pot)`;
          reasons.push(`Ahead of the table — value bet at ${multiway ? 'about ' : ''}two-thirds pot.`);
        } else if (eq >= semiTh && drawNow) {
          action = 'BET';
          sizePctPot = 0.5;
          sizeChips = Math.min(roundChips(0.5 * pot), stack);
          if (sizeChips >= stack) { allIn = true; actionLabel = 'Bet all-in'; }
          else actionLabel = `Bet ${sizeChips} (50% pot)`;
          reasons.push('Solid draw equity with a weak made hand — semi-bluff at half pot.');
        } else {
          action = 'CHECK'; actionLabel = 'Check'; sizeChips = 0;
          reasons.push(eq >= 0.35
            ? 'Not enough equity to bet for value or as a bluff — check and take the free card.'
            : 'Weak hand and draws — check and keep the pot small.');
        }
      }
    }

    if (allIn) reasons.push(`All-in uses your full stack of ${stack}.`);

    return {
      street, action, actionLabel, sizeChips, sizePctPot, allIn,
      equity, potOdds, required: potOdds, hand, openThreshold,
      reasons, meta: { players, position, positionLabel: info.label, range, sims: equity.sims, pot, toCall, stack, bb }
    };
  }

  /* ------------------------------------------------------------------ */
  return {
    parseCard, cardStr, cardLabel, rankName, rankChar,
    eval5, omahaHi, omahaLow, nameFromHi, lowName, hiCategory,
    handFeatures, handScore, describeHand,
    computeEquity, equityCore, decide,
    preflopOpenThreshold, quantile, positionsFor, isIP,
    POSITION_SETS, POSITION_INFO, RANGE_KEYS, RANGE_LABELS, ACCURACY,
    streetOf, PCT_POINTS, EQ_QUANTILES, getPool
  };
});
