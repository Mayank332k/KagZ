import { Buffer } from 'node:buffer';
import process from 'node:process';

export default async function handler(request, response) {
  const backendUrl = process.env.BACKEND_URL || 'https://noema-backend-gj6y.onrender.com';

  const path = Array.isArray(request.query.path)
    ? request.query.path
    : [request.query.path].filter(Boolean);

  // Reject traversal segments: encodeURIComponent leaves ".." untouched, which
  // would let `api/../admin` resolve outside the backend's /api prefix.
  if (path.some((segment) => segment === '.' || segment === '..' || /[\\/]/.test(segment))) {
    response.status(400).json({ success: false, message: 'Invalid path' });
    return;
  }

  const incomingUrl = new URL(request.url, `https://${request.headers.host}`);
  const backendBase = backendUrl.replace(/\/$/, '').replace(/\/api$/, '');
  const targetUrl = new URL(`api/${path.map(encodeURIComponent).join('/')}`, `${backendBase}/`);
  if (!targetUrl.pathname.startsWith('/api/') && targetUrl.pathname !== '/api') {
    response.status(400).json({ success: false, message: 'Invalid path' });
    return;
  }
  targetUrl.search = incomingUrl.search;

  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const upstreamResponse = await fetch(targetUrl, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    duplex: hasBody ? 'half' : undefined,
  });

  response.status(upstreamResponse.status);
  upstreamResponse.headers.forEach((value, key) => {
    if (key !== 'set-cookie') response.setHeader(key, value);
  });

  const cookies = upstreamResponse.headers.getSetCookie?.() || [];
  if (cookies.length > 0) {
    response.setHeader('set-cookie', cookies);
  }

  const contentType = upstreamResponse.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream') && upstreamResponse.body) {
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders?.();

    const reader = upstreamResponse.body.getReader();
    const abortOnClose = () => {
      reader.cancel().catch(() => {});
    };
    response.on?.('close', abortOnClose);

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (response.writableEnded) break;
        response.write(Buffer.from(value));
        response.flush?.();
      }
    } finally {
      response.off?.('close', abortOnClose);
      if (!response.writableEnded) {
        response.end();
      }
    }
    return;
  }

  response.send(Buffer.from(await upstreamResponse.arrayBuffer()));
}