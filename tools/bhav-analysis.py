"""Deterministic pure-stdlib Monte Carlo trade-sequence bootstrap for Replay Journal robustness."""
import json, math, random, sys


def _percentile(sorted_vals, pct):
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    rank = (pct / 100.0) * (len(sorted_vals) - 1)
    lo = math.floor(rank)
    hi = math.ceil(rank)
    if lo == hi:
        return sorted_vals[lo]
    frac = rank - lo
    return sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac


def run_monte_carlo(starting_capital, pnls, n_sims=1000, seed=42, ruin_fraction=0.5):
    start = float(starting_capital)
    ruin_threshold = start * ruin_fraction
    rng = random.Random(seed)
    n = len(pnls)
    ending_equities = []
    max_drawdowns = []
    ruined = 0
    for _ in range(n_sims):
        equity = start
        peak = start
        worst_dd_pct = 0.0
        hit_ruin = False
        for _ in range(n):
            equity += pnls[rng.randrange(n)]
            if equity > peak:
                peak = equity
            if peak > 0:
                dd_pct = (peak - equity) / peak * 100.0
                if dd_pct > worst_dd_pct:
                    worst_dd_pct = dd_pct
            if equity <= ruin_threshold:
                hit_ruin = True
        ending_equities.append(equity)
        max_drawdowns.append(worst_dd_pct)
        if hit_ruin:
            ruined += 1
    ending_equities.sort()
    max_drawdowns.sort()
    mean_end = sum(ending_equities) / n_sims
    n_profitable = sum(1 for e in ending_equities if e > start)
    p5_eq = _percentile(ending_equities, 5)
    p95_eq = _percentile(ending_equities, 95)
    return {
        'n_sims': n_sims,
        'n_trades': n,
        'starting_capital': start,
        'ruin_threshold': ruin_threshold,
        'mean_ending_equity': mean_end,
        'median_ending_equity': _percentile(ending_equities, 50),
        'p5_ending_equity': p5_eq,
        'p95_ending_equity': p95_eq,
        'p5_total_return_pct': (p5_eq - start) / start * 100.0,
        'p95_total_return_pct': (p95_eq - start) / start * 100.0,
        'median_max_drawdown_pct': _percentile(max_drawdowns, 50),
        'p95_max_drawdown_pct': _percentile(max_drawdowns, 95),
        'prob_profit': n_profitable / n_sims * 100.0,
        'risk_of_ruin_pct': ruined / n_sims * 100.0,
    }


try:
    data = json.load(sys.stdin)
    capital = data.get('capital')
    values = data.get('pnls')
    if isinstance(capital, bool) or not isinstance(capital, (int, float)) or not math.isfinite(capital) or not 1 <= capital <= 1e10:
        raise ValueError('Enter starting capital between 1 and 10 billion rupees.')
    if not isinstance(values, list) or not 5 <= len(values) <= 500:
        raise ValueError('Save 5 to 500 completed, non-overlapping replays first.')
    if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or abs(v) > 1e10 for v in values):
        raise ValueError('Invalid trade profit or loss.')
    report = run_monte_carlo(capital, values, n_sims=1000, seed=42, ruin_fraction=0.5)
    print(json.dumps({'success': True, 'report': report}, allow_nan=False))
except Exception as e:
    print(json.dumps({'success': False, 'error': str(e)[:250]}))
