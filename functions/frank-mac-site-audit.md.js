// Dec 24 2026 (Connor: "...and take the old audit file down."): the old audit file is out of the build,
// but a stale copy kept answering 200. This one path now answers the site's own 404 page, never cached.
// Undo: delete this file and its line in _routes.json, or redeploy 0a528cd0's folder.
export const onRequest = async ({ request, env }) => {
  const nf = await env.ASSETS.fetch(new Request(new URL('/404', request.url)));
  const body = request.method === 'HEAD' ? null : await nf.text();
  return new Response(body, { status: 404, headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'cdn-cache-control': 'no-store'
  }});
};
