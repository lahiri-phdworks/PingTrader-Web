// Illustrative USD anchors, daily turnover in millions, and volatility scale.
const assets = [
  ['BTC', 'Bitcoin', 94820, 38420, 0.8],
  ['ETH', 'Ethereum', 3280, 18240, 1.1],
  ['SOL', 'Solana', 148, 3870, 1.5],
  ['XRP', 'XRP', 2.15, 2690, 1.3],
  ['DOGE', 'Dogecoin', 0.174, 1780, 1.8],
  ['ADA', 'Cardano', 0.681, 650, 1.4],
  ['LINK', 'Chainlink', 15.7, 490, 1.2],
  ['TRX', 'TRON', 0.287, 810, 0.9],
  ['USDT', 'Tether', 1, 63210, 0.014],
]

// The same time bucket always yields the same quotes, including after reload.
function noise(seed) {
  let n = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1
}

function wave(time, period, seed) {
  const position = time / period
  const bucket = Math.floor(position)
  const fraction = position - bucket
  return noise(bucket + seed) * (1 - fraction) + noise(bucket + seed + 1) * fraction
}

export function market(now) {
  const t = Math.floor(now / 1000)
  return assets.map(([symbol, name, base, turnover, risk], i) => {
    const seed = (i + 1) * 100003
    function quote(seconds) {
      const shared = wave(seconds, 21600, 0) * 0.019
      const move = wave(seconds, 30700, seed) * 0.038 +
        wave(seconds, 5100, seed + 1) * 0.013 +
        wave(seconds, 680, seed + 2) * 0.005 +
        wave(seconds, 60, seed + 3) * 0.001 +
        wave(seconds, 5, seed + 4) * 0.0002
      return base * Math.exp((shared + move) * risk)
    }
    const price = quote(t)
    const change = (price / quote(t - 86400) - 1) * 100
    const volume = turnover * 1e6 * (1 + wave(t, 36000, seed) * 0.17 + Math.abs(change) / 30)
    const history = hours => Array.from({ length: 145 }, (_, j) => quote(t - (144 - j) * hours * 25))
    return { symbol, name, price, change, volume, history }
  })
}

export function screen(coins, query, filter, saved, key, direction) {
  return coins.filter(coin => {
    if (!(coin.symbol + ' ' + coin.name).toLowerCase().includes(query.trim().toLowerCase())) return false
    if (filter === 'saved') return saved.has(coin.symbol)
    if (filter === 'up') return coin.change > 0
    if (filter === 'down') return coin.change < 0
    return true
  }).sort((a, b) => direction * (key === 'symbol' ? a.symbol.localeCompare(b.symbol) : a[key] - b[key]))
}


export function metrics(coins, selected) {
  const rising = coins.filter(c => c.change > 0).length
  const falling = coins.filter(c => c.change < 0).length
  const turnover = coins.reduce((sum, c) => sum + c.volume, 0)
  const mean = coins.reduce((sum, c) => sum + c.change, 0) / coins.length
  const series = selected.history(24)
  const low = Math.min(...series)
  const high = Math.max(...series)
  const position = high === low ? 50 : 100 * (selected.price - low) / (high - low)
  return { rising, falling, turnover, mean, low, high, position }
}
