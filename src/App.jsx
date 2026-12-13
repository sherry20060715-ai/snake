import { useEffect, useReducer, useRef, useState } from 'react'
import { SIZE, createGame, queueTurn, speedFor, step } from './game.js'
import headImg from './assets/head.png'

const HIGH_KEY = 'snake-high-score'
const GROW_KEY = 'snake-grow-head'

// 頭的大小（倍數）：基本 2.4 倍，每 10 分大 0.15 倍，最大 8 倍
const BASE_HEAD = 2.4
const headScaleFor = (score) => Math.min(8, BASE_HEAD + (score / 10) * 0.15)

function reducer(state, action) {
  switch (action.type) {
    case 'tick':
      return step(state)
    case 'turn': {
      if (state.status === 'paused' || state.status === 'over') return state
      const next = queueTurn(state, action.dir)
      // 尚未開始時，按方向鍵 / 滑動也會直接開始
      return state.status === 'ready' ? { ...next, status: 'running' } : next
    }
    case 'toggle':
      if (state.status === 'running') return { ...state, status: 'paused' }
      if (state.status === 'over') return { ...createGame(), status: 'running' }
      return { ...state, status: 'running' }
    case 'restart':
      return { ...createGame(), status: 'running' }
    default:
      return state
  }
}

const KEY_DIRS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
}

function loadHigh() {
  try {
    return Number(localStorage.getItem(HIGH_KEY)) || 0
  } catch {
    return 0
  }
}

export default function App() {
  const [game, dispatch] = useReducer(reducer, undefined, createGame)
  const [high, setHigh] = useState(loadHigh)
  const [growHead, setGrowHead] = useState(() => {
    try {
      return localStorage.getItem(GROW_KEY) !== 'off'
    } catch {
      return true
    }
  })
  const toggleGrowHead = (on) => {
    setGrowHead(on)
    try {
      localStorage.setItem(GROW_KEY, on ? 'on' : 'off')
    } catch {
      /* 忽略 */
    }
  }
  const touchStart = useRef(null)

  const speed = speedFor(game.eaten)
  const headScale = growHead ? headScaleFor(game.score) : BASE_HEAD
  const shownHigh = Math.max(high, game.score)

  // 遊戲迴圈：依目前速度每隔 1000/speed 毫秒前進一格
  useEffect(() => {
    if (game.status !== 'running') return
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000 / speed)
    return () => clearInterval(id)
  }, [game.status, speed])

  // 更新並保存最高分
  useEffect(() => {
    if (game.score > high) {
      setHigh(game.score)
      try {
        localStorage.setItem(HIGH_KEY, String(game.score))
      } catch {
        /* 無痕模式等情況下無法寫入，忽略 */
      }
    }
  }, [game.score, high])

  // 鍵盤：方向鍵 / WASD 控制，空白鍵開始或暫停
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        // 避免按鈕仍有焦點時，空白鍵同時觸發按鈕點擊而切換兩次
        document.activeElement?.blur?.()
        dispatch({ type: 'toggle' })
        return
      }
      const dir = KEY_DIRS[e.key] ?? KEY_DIRS[e.key.toLowerCase?.()]
      if (dir) {
        e.preventDefault()
        dispatch({ type: 'turn', dir })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 手機：滑動螢幕控制方向
  const onTouchStart = (e) => {
    const t = e.touches[0]
    touchStart.current = { x: t.clientX, y: t.clientY }
  }
  const onTouchEnd = (e) => {
    if (!touchStart.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touchStart.current.x
    const dy = t.clientY - touchStart.current.y
    touchStart.current = null
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return // 太短視為點擊
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    dispatch({ type: 'turn', dir })
  }

  // 把蛇身與食物轉成每一格的樣式
  const cells = new Array(SIZE * SIZE).fill('')
  game.snake.forEach((p, i) => {
    cells[p.y * SIZE + p.x] = i === 0 ? 'head' : 'body'
  })
  if (game.food) cells[game.food.y * SIZE + game.food.x] = 'food'

  const btnLabel =
    game.status === 'running' ? '暫停' : game.status === 'paused' ? '繼續' : '開始'

  return (
    <main className="app">
      <h1>貪吃蛇</h1>

      <section className="scores">
        <div>
          <span>分數</span>
          <strong>{game.score}</strong>
        </div>
        <div>
          <span>最高分</span>
          <strong>{shownHigh}</strong>
        </div>
        <div>
          <span>速度</span>
          <strong>{speed} 格/秒</strong>
        </div>
      </section>

      <div
        className={`board dir-${game.dir}`}
        style={{ '--size': SIZE, '--head-img': `url(${headImg})`, '--head-scale': headScale }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {cells.map((c, i) => (
          <div key={i} className={`cell ${c}`} />
        ))}

        {game.status === 'ready' && (
          <div className="overlay">
            <p>按「開始」、空白鍵或方向鍵開始</p>
            <p className="hint">電腦：方向鍵／WASD　手機：滑動畫面</p>
          </div>
        )}
        {game.status === 'paused' && (
          <div className="overlay">
            <p className="big">暫停中</p>
            <p className="hint">按空白鍵或「繼續」</p>
          </div>
        )}
        {game.status === 'over' && (
          <div className="overlay">
            <p className="big">{game.won ? 'You Win!' : 'Game Over'}</p>
            <p>本局分數：{game.score}</p>
            <p>最高分：{shownHigh}</p>
            <button onClick={() => dispatch({ type: 'restart' })}>重新開始</button>
          </div>
        )}
      </div>

      <div className="controls">
        {game.status !== 'over' && (
          <button onClick={() => dispatch({ type: 'toggle' })}>{btnLabel}</button>
        )}
        <button className="secondary" onClick={() => dispatch({ type: 'restart' })}>
          重新開始
        </button>
      </div>

      <section className="settings">
        <label>
          <input
            type="checkbox"
            checked={growHead}
            onChange={(e) => toggleGrowHead(e.target.checked)}
          />
          分數越高，頭越大
        </label>
      </section>
    </main>
  )
}
