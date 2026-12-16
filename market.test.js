import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { market, screen, metrics } from './src/market.js'

const now = Date.UTC(2026, 11, 16, 12)
const coins = market(now)

test('quotes are stable within each one-second interval', () => {
  const refresh = market(now + 999)
  const next = market(now + 1000)
  for (const [i, coin] of coins.entries()) {
    assert.ok(existsSync('src/assets/' + coin.symbol.toLowerCase() + '.svg'))
    assert.equal(refresh[i].price, coin.price)
    assert.notEqual(next[i].price, coin.price)
    assert.ok(Math.abs(next[i].price / coin.price - 1) < 0.003)
    assert.ok(coin.volume > 0)
  }
})

test('the chart and table share current and historical quotes', () => {
  for (const coin of coins) {
    for (const hours of [1, 6, 24]) {
      const values = coin.history(hours)
      assert.equal(values.at(-1), coin.price)
      assert.ok(values.every(value => Number.isFinite(value) && value > 0))
      assert.equal(values[0], market(now - hours * 3600000).find(c => c.symbol === coin.symbol).price)
    }
    assert.equal(coin.change, (coin.price / coin.history(24)[0] - 1) * 100)
  }
})

test('search, watchlist and sorting compose without reordering source quotes', () => {
  const saved = new Set(['ETH', 'BTC'])
  const results = screen(coins, '  EtherEum ', 'saved', saved, 'price', 1)
  assert.deepEqual(results.map(c => c.symbol), ['ETH'])
  assert.deepEqual(screen(coins, '', 'saved', saved, 'price', 1).map(c => c.symbol), ['ETH', 'BTC'])
  assert.equal(coins[0].symbol, 'BTC')
  for (const direction of [-1, 1]) {
    const list = screen(coins, '', direction > 0 ? 'up' : 'down', saved, 'change', direction)
    assert.ok(list.every((c, i) => c.change * direction > 0 && (!i || (c.change - list[i-1].change) * direction >= 0)))
  }
})

test('widget values match the full market and selected chart', () => {
  for (const coin of coins) {
    const stats = metrics(coins, coin)
    assert.equal(stats.rising + stats.falling, coins.length)
    assert.ok(stats.low <= coin.price && stats.high >= coin.price)
    assert.ok(stats.position >= 0 && stats.position <= 100)
    assert.equal(stats.turnover, coins.reduce((sum, c) => sum + c.volume, 0))
    assert.equal(stats.mean, coins.reduce((sum, c) => sum + c.change, 0) / coins.length)
  }
})
