// Pure URL helpers so same-origin Docker/local and a separate backend both work.
export function resolveApiUrl(base, path) {
  if (!base) return path;
  return base.replace(/\/+$/, '') + (path.startsWith('/') ? path : '/' + path);
}

export function resolveSocketUrl(base, mode, visitor, protocol, host) {
  const query = 'visitor=' + encodeURIComponent(visitor) + '&mode=' + mode;
  if (base) {
    const secure = base.startsWith('https://') || base.startsWith('wss://');
    const authority = new URL(base).host;
    return (secure ? 'wss:' : 'ws:') + '//' + authority + '/ws/live?' + query;
  }
  return (protocol === 'https:' ? 'wss' : 'ws') + '://' + host + '/ws/live?' + query;
}
