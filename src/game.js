// 貪吃蛇的純邏輯（不依賴 React），方便閱讀與測試

export const SIZE = 20 // 20×20 方格
export const BASE_SPEED = 8 // 初始每秒 8 格
export const SPEED_STEP = 1 // 每吃 5 個食物，每秒多走 1 格
export const MAX_SPEED = 20
export const POINTS = 10

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' }

export const isOpposite = (a, b) => OPPOSITE[a] === b

// 依吃到的食物數量算出目前速度（格/秒）
export const speedFor = (eaten) =>
  Math.min(MAX_SPEED, BASE_SPEED + Math.floor(eaten / 5) * SPEED_STEP)

// 在不與蛇身重疊的空格中隨機挑一格；滿版時回傳 null
export function randomFood(snake) {
  const taken = new Set(snake.map((p) => p.y * SIZE + p.x))
  const free = []
  for (let i = 0; i < SIZE * SIZE; i++) if (!taken.has(i)) free.push(i)
  if (free.length === 0) return null
  const i = free[Math.floor(Math.random() * free.length)]
  return { x: i % SIZE, y: Math.floor(i / SIZE) }
}

// 長度 3、位於中央、面向右
export function createGame() {
  const mid = Math.floor(SIZE / 2)
  const snake = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ]
  return {
    snake,
    dir: 'right',
    queue: [], // 尚未套用的轉向指令（避免同一格內連按兩次造成掉頭）
    food: randomFood(snake),
    score: 0,
    eaten: 0,
    status: 'ready', // ready | running | paused | over
    won: false,
  }
}

// 把玩家的轉向加入佇列；與「最後一個方向」相反或相同的指令直接忽略
export function queueTurn(state, dir) {
  const last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir
  if (dir === last || isOpposite(dir, last) || state.queue.length >= 3) return state
  return { ...state, queue: [...state.queue, dir] }
}

// 前進一格
export function step(state) {
  if (state.status !== 'running') return state

  const [next, ...rest] = state.queue
  const dir = next ?? state.dir
  const queue = next ? rest : state.queue

  const head = state.snake[0]
  const nh = { x: head.x + DIRS[dir].x, y: head.y + DIRS[dir].y }

  // 撞牆
  if (nh.x < 0 || nh.y < 0 || nh.x >= SIZE || nh.y >= SIZE) {
    return { ...state, dir, queue, status: 'over' }
  }

  const eats = state.food && nh.x === state.food.x && nh.y === state.food.y
  // 沒吃到時尾巴會移走，所以可以走進尾巴原本的位置
  const body = eats ? state.snake : state.snake.slice(0, -1)
  if (body.some((p) => p.x === nh.x && p.y === nh.y)) {
    return { ...state, dir, queue, status: 'over' }
  }

  const snake = [nh, ...body]
  if (!eats) return { ...state, snake, dir, queue }

  const food = randomFood(snake)
  return {
    ...state,
    snake,
    dir,
    queue,
    food,
    score: state.score + POINTS,
    eaten: state.eaten + 1,
    status: food ? 'running' : 'over',
    won: !food,
  }
}
