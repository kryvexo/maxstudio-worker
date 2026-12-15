import { Hub } from './hub.js';
import canvas from './canvas.json';
import { renderShare, renderLanding, renderNotFound } from './ui.js';

export { Hub };

const APP_PACKAGE = 'com.max.music';
const APK_URL = 'https://github.com/kryvexo/MAX-STUDIO-/releases/latest';
// Apni release keystore ka SHA-256 yahan daalo (keytool -list -v -keystore your.jks)
const CERT_SHA256 = [
  '59:6e:ef:21:2a:4e:a7:ff:eb:af:44:37:d1:ad:4a:d7:5f:c7:ed:ff:23:4a:a0:b6:32:60:5e:01:16:58:b4:f8',
  '98:0b:9f:d2:b1:6f:ce:70:63:9d:bc:cd:7d:ad:ca:e2:3e:34:85:67:8e:37:c8:2f:b4:e9:4f:eb:bd:03:9b:11'
];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    }

    if (path === '/canvas.json') {
      return new Response(JSON.stringify(canvas), {
        headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' },
      });
    }

    if (path === '/.well-known/assetlinks.json') {
      return Response.json([{
        relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: APP_PACKAGE, sha256_cert_fingerprints: CERT_SHA256 },
      }]);
    }

    const first = path.split('/').filter(Boolean)[0] || '';
    if (['watch', 'playlist', 'channel', 'listen'].includes(first)) return secure(await renderShare(url, first, { appPackage: APP_PACKAGE, apkUrl: APK_URL }));

    if (path === '/api/status' || path === '/health') {
      return Response.json(await getStatus(env), { headers: { 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
    }

    if (path === '/' || path === '/index.html') {
      return secure(renderLanding(url, await getStatus(env), { apkUrl: APK_URL }));
    }

    return secure(renderNotFound());
  },
};

// ---------- security headers for HTML pages ----------
function secure(res) {
  res.headers.set('x-content-type-options', 'nosniff');
  res.headers.set('x-frame-options', 'DENY');
  res.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  res.headers.set('strict-transport-security', 'max-age=31536000');
  return res;
}

// ---------- status ----------
async function getStatus(env) {
  let hub = { rooms: 0, users: 0, online: 0 };
  try { hub = await (await env.HUB.get(env.HUB.idFromName('main')).fetch('https://hub/stats')).json(); } catch (_) { /* hub abhi cold hai */ }
  return {
    ok: true, service: 'MAX STUDIO', package: APP_PACKAGE, ...hub,
    version: '4.1',
    features: ['listen-together', 'song-share-cards', 'chat', 'reactions', 'replies', 'mentions', 'seen', 'unsend', 'images', 'view-once', 'avatars'],
    time: new Date().toISOString(),
  };
}
