// 极简日志：分级、带前缀、可关调试
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const COLORS = {
  debug: '\x1b[90m', info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m', reset: '\x1b[0m',
};

const MIN = LEVELS[process.env.LOG_LEVEL || 'info'] ?? LEVELS.info;

function line(level, prefix, msg) {
  if (LEVELS[level] < MIN) return;
  const c = COLORS[level] || '';
  const ts = new Date().toISOString().slice(11, 19);
  const tag = prefix ? `[${prefix}] ` : '';
  process.stdout.write(`${c}${ts} ${level.toUpperCase()} ${tag}${msg}\x1b[0m\n`);
}

export const log = {
  debug: (p, m) => line('debug', p, m),
  info: (p, m) => line('info', p, m),
  warn: (p, m) => line('warn', p, m),
  error: (p, m) => line('error', p, m),
};
