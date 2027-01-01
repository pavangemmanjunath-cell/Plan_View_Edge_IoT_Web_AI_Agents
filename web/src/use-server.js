import { useEffect, useState } from 'react';
import { SERVER, send } from './api.js';
export function useServer(path, body, local) {
  const key = JSON.stringify(body), [got, setGot] = useState({});
  useEffect(() => { if (!SERVER) return; const c = new AbortController(), t = setTimeout(() => send(path, body, c.signal).then(data => setGot({ key, data })).catch(() => {}), 120); return () => { clearTimeout(t); c.abort(); }; }, [key]);
  return got.key === key ? got.data : local;
}
