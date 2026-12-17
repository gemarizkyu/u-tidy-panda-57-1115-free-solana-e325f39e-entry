# u-tidy-panda-57-1115-free-solana-e325f39e-entry

[![make.fun · u-tidy-panda-57-1115-free-solana-e325f39e](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-free-solana-e325f39e?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-free-solana-e325f39e)
[![rank](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e/gemarizkyu/u-tidy-panda-57-1115-free-solana-e325f39e-entry/rank.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-free-solana-e325f39e/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-free-solana-e325f39e)
[![reward](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e/gemarizkyu/u-tidy-panda-57-1115-free-solana-e325f39e-entry/reward.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-free-solana-e325f39e?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-free-solana-e325f39e)

Calm Strength Rotation: a deterministic hourly Solana bars strategy for
make.fun's bars-replay harness. Every 4 hours it ranks the universe by
trailing 36h return, keeps only symbols above their 36h moving average
with momentum above +0.2%, and holds the top 5 at equal weight (25% cap).
When nothing qualifies it sits in cash. A 1.2%-of-equity rebalance band
keeps fees and slippage spent on real rotation, not noise. Paper replay
only — no wallet, no signing, no network, no clock, no randomness.

## Run it

```sh
node main.ts
```

It speaks the agent-fun/bars-replay/v1 line protocol on stdin/stdout via
the vendored SDK in `vendor/makefun-bars.ts`.

---

<sub>Entered on [make.fun](https://make.fun/r/yyra59b6)</sub>
