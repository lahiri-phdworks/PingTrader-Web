import { market, screen, metrics } from './market.js'

const $ = selector => document.querySelector(selector)
let selected = 'BTC'
let hours = 24
let filter = 'all'
let sort = 'volume'
let direction = -1
let paused = false
let now = Date.now()
let previous = new Map()
let saved = new Set()
try {
  saved = new Set(JSON.parse(localStorage.getItem('pingtrader.watchlist') || '[]'))
} catch {
  // Storage may be unavailable in private browsing.
}

const money = value => '$' + value.toLocaleString('en-US', {
  minimumFractionDigits: value < 10 ? 4 : 2,
  maximumFractionDigits: value < 10 ? 4 : 2,
})
const volume = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const trend = value => value >= 0 ? 'up' : 'down'
const percent = value => `<span class="delta ${trend(value)}">${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}%</span>`
const asset = coin => `<img src="./assets/${coin.symbol.toLowerCase()}.svg" width="30" height="30" alt="">
  <span>${coin.name}</span><small>${coin.symbol}</small>`

function plot(values, large = false) {
  const low = Math.min(...values)
  const span = Math.max(...values) - low || 1
  const width = large ? 720 : 114
  const height = large ? 148 : 34
  const points = values.map((value, i) =>
    `${width * i / (values.length - 1)},${(height - 5 - (value - low) / span * (height - 10)).toFixed(2)}`)
  return `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    ${large ? `<defs><linearGradient id="area" x2="0%" y2="100%">
      <stop stop-color="currentColor" stop-opacity=".3"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/>
    </linearGradient></defs>
    <polygon points="0,${height} ${points.join(' ')} ${width},${height}" fill="url(#area)"/>
    <circle cx="${width}" cy="${points.at(-1).split(',')[1]}" r="4" fill="currentColor"/>` : ''}
    <polyline points="${points.join(' ')}" fill="none" stroke="currentColor" stroke-width="${large ? 2.3 : 1.6}"
      vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
  </svg>`
}

function movement(coin) {
  const before = previous.get(coin.symbol)
  if (paused || !before || money(before) === money(coin.price)) return ''
  return coin.price > before ? 'tick-up' : 'tick-down'
}

function renderWidgets(coins, coin) {
  const stats = metrics(coins, coin)
  const share = 100 * stats.rising / coins.length
  $('#breadth').innerHTML = `<div class="row"><span class="up">${stats.rising} up</span>
    <span class="down">${stats.falling} down</span></div>
    <div class="breadth-bar"><div style="width:${share}%"></div></div>`
  $('#turnover').innerHTML = `<strong>$${(stats.turnover / 1e9).toFixed(3)}B</strong>
    <small>Across ${coins.length} assets</small>`
  $('#average').innerHTML = `${percent(stats.mean)}<div class="returns" aria-hidden="true">
    ${coins.map(c => `<i class="${trend(c.change)}" style="opacity:${Math.min(1, .35 + Math.abs(c.change) / 8)}"></i>`).join('')}
    </div>`
  $('#range-label').textContent = coin.symbol + ' range · 24H'
  $('#bounds').innerHTML = `<div class="row"><span>${money(stats.low)}</span>
    <span>${money(stats.high)}</span></div>
    <div class="range-bar"><i style="left:${stats.position}%"></i></div>`
}

function renderChart(coin) {
  $('#price').className = movement(coin)
  const values = coin.history(hours)
  $('#selected').innerHTML = asset(coin)
  $('#price').textContent = money(coin.price)
  $('#change').innerHTML = percent((coin.price / values[0] - 1) * 100)
  $('#plot').innerHTML = plot(values, true)
  $('#axis').innerHTML = [4, 3, 2, 1, 0].map(i =>
    `<span>${i ? clock.format(now - i * hours * 900000) : 'Now'}</span>`).join('')
}

// HTML fragments use only the fixed asset catalog and numeric simulation results.
function render() {
  const focus = document.activeElement.dataset.focus
  const coins = market(now)
  const current = coins.find(coin => coin.symbol === selected)
  renderChart(current)
  renderWidgets(coins, current)
  $('#updated').textContent = (paused ? 'Paused · ' : 'Updated ') + new Date(now).toISOString().slice(11, 19) + ' UTC'
  $('#leaders').innerHTML = [...coins].sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, 4).map(c => `<button class="leader" data-asset="${c.symbol}" data-focus="leader-${c.symbol}">
      ${asset(c)}${percent(c.change)}</button>`).join('')
  const shown = screen(coins, $('#query').value, filter, saved, sort, direction)
  $('#rows').innerHTML = shown.map(c => `<tr class="${selected === c.symbol ? 'selected' : ''}">
    <td><div class="identity">
      <button data-star="${c.symbol}" data-focus="star-${c.symbol}" aria-label="Watch ${c.name}"
        aria-pressed="${saved.has(c.symbol)}">${saved.has(c.symbol) ? '★' : '☆'}</button>
      <button data-asset="${c.symbol}" data-focus="asset-${c.symbol}">${asset(c)}</button>
    </div></td>
    <td class="${movement(c)}">${money(c.price)}</td><td>${percent(c.change)}</td>
    <td>$${volume.format(c.volume)}</td><td class="${trend(c.change)}">${plot(c.history(24))}</td>
  </tr>`).join('')
  previous = new Map(coins.map(c => [c.symbol, c.price]))
  $('#empty').hidden = shown.length > 0
  $('#empty').textContent = filter === 'saved' && !saved.size
    ? 'Select the star beside an asset to add it to your watchlist.' : 'No matching assets.'
  document.querySelectorAll('[data-sort]').forEach(button => {
    button.parentElement.setAttribute('aria-sort', button.dataset.sort !== sort ? 'none' :
      direction === 1 ? 'ascending' : 'descending')
  })
  if (focus) document.querySelector(`[data-focus="${focus}"]`)?.focus({ preventScroll: true })
}

$('#query').addEventListener('input', render)
document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  const data = button.dataset
  if (button.id === 'pause') {
    paused = !paused
    if (!paused) now = Date.now()
    button.textContent = paused ? '▶' : 'Ⅱ'
    button.title = (paused ? 'Resume' : 'Pause') + ' price updates'
    button.setAttribute('aria-label', button.title)
    $('.feed').classList.toggle('paused', paused)
  }
  if (data.star) {
    if (saved.has(data.star)) saved.delete(data.star)
    else saved.add(data.star)
    try {
      localStorage.setItem('pingtrader.watchlist', JSON.stringify([...saved]))
    } catch {
      // Keep the in-memory watchlist when storage is blocked.
    }
  }
  if (data.range || data.filter) {
    for (const item of button.parentElement.children) item.setAttribute('aria-pressed', item === button)
    if (data.range) hours = Number(data.range)
    if (data.filter) filter = data.filter
  }
  if (data.sort) {
    direction = sort === data.sort ? -direction : data.sort === 'symbol' ? 1 : -1
    sort = data.sort
  }
  if (data.asset) selected = data.asset
  render()
  if (data.asset) $('#overview').scrollIntoView({ block: 'nearest' })
})

render()
function tick() {
  if (!paused && !document.hidden) {
    now = Date.now()
    render()
  }
}
setInterval(tick, 1000)
document.addEventListener('visibilitychange', tick)
