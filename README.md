# Big O Strategy Assistant

A web-based decision trainer for **Big O** — 5-card pot-limit Omaha, high/low split, 8-or-better.

Enter your cards, the board, your position and the betting situation, and it tells you the
best move (**Fold / Check / Call / Bet / Raise**) with full equity percentages and reasoning.

## Run it

```bash
cd big-o-bot
python3 -m http.server 8000
# open http://localhost:8000
```

No build step, no dependencies — plain HTML/CSS/JS. The whole engine runs client-side.

## How to use it each hand

1. **Players in hand** (2–9) and **your position** — sets the position guide and thresholds.
2. Click one of the five **hole-card slots**, then click a card in the 52-card grid.
   Click a filled slot (or the card again) to remove it. `Esc` disarms a slot.
3. Do the same for the **board** (0 cards = preflop, 3 = flop, 4 = turn, 5 = river).
4. Enter **pot**, **to call**, **stack**, **big blind**.
5. Pick **villain range** (how loose you assume opponents are) and **accuracy**.
6. Press **Get my move** → you get the action, sizing in chips, the equity bars
   (total / high / low / scoop), pot odds, hand read, and the "why" bullets.

## What the engine does

- **Exact hand evaluation**: every legal 2-from-hand + 3-from-board combination for
  high (standard 5-card rankings) and low (A-5, must be 8-or-better, pairs kill it).
- **Monte-Carlo equity**: full runouts vs opponent ranges (tight 15% / typical 25% /
  loose 35% / random), chunked so the UI stays responsive, with a progress bar.
  Reports total pot share, high equity, low equity, scoop %, split %, and how often a low deals.
- **Strategy layer**:
  - *Preflop*: open when equity ≥ calibrated position threshold (e.g. top 12% of hands
    at UTG, top 34% on the button, HU button ~48%); facing a raise → pot-odds call,
    re-raise with a clear edge. Standard pot-limit open = 3.5×BB.
  - *Postflop*: pot odds vs equity with position and multi-way adjustments —
    value raise at +15 pts over the odds, call at the line, fold below it;
    when unchecked to: bet 66–75% pot for value, 50% semi-bluff with draws, else check.
- **Draws**: outs that improve your high hand next card, river outs to a low, live low
  cards on the flop.

## Tests

```bash
node tests/test.js     # 55 assertions: evaluator, Omaha legality, low rules, equity sanity, decisions
```

## Files

| file | purpose |
|---|---|
| `engine.js` | cards, evaluator, Monte-Carlo equity, ranges, decision logic (browser + Node) |
| `app.js` / `index.html` / `style.css` | the website UI |
| `tests/test.js` | node test suite |

*Training tool for study/play money — not real-money advice.*
