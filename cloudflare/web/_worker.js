// Only explicitly listed routes enter this Worker. Game HTML, JS and city JSON
// are ordinary Pages assets and do not consume the Functions request quota.
const MEDIA = 'https://metro-memory-assets.metro-memory.workers.dev'
const SERVER = 'https://metro-memory-nm-projects.vercel.app'
const readOnly = (req) => req.method === 'GET' || req.method === 'HEAD'
const unavailable = () => Response.json({error:'Service unavailable'}, {
  status:503, headers:{'Cache-Control':'no-store','Retry-After':'300'},
})

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const path = url.pathname
    if (/^\/(images|city-cards)\//.test(path)) {
      if (!readOnly(request)) return new Response(null, {status:405})
      // Never forward cookies, authorization or writes to the R2 sync endpoint.
      return fetch(MEDIA + path + url.search, {method:request.method, redirect:'manual'})
    }
    if (path === '/asia/china/dujiangyan' || path === '/metro-memory') {
      url.pathname = path === '/metro-memory' ? '/' : '/asia/china/chengdu'
      return Response.redirect(url.href, 307)
    }
    const city = path.match(/^\/api\/city-(icon|data)\/([a-z0-9-]+)$/)
    if (city && readOnly(request)) {
      url.pathname = city[1] === 'icon' ? '/city-icons/'+city[2]+'.ico' : '/city-data/'+city[2]+'.json'
      const asset = await env.ASSETS.fetch(new Request(url, {method:request.method}))
      if (asset.status !== 404 || city[1] === 'data') return asset
      return env.ASSETS.fetch(new URL('/favicon.ico',url))
    }
    if (path === '/api/geo/china-map-style' && readOnly(request)) {
      const country = request.cf?.country || null
      return Response.json({country, mode:country === 'CN' ? 'china-safe':'default'}, {headers:{'Cache-Control':'no-store'}})
    }
    if (path.startsWith('/_next/static/')) {
      const local = await env.ASSETS.fetch(request)
      if (local.status !== 404) return local
    } else if (!/^\/(api\/|admin(?:\/|$)|custom\/?$|stats\/[^/]+\/?$|_next\/image$)/.test(path)) {
      return env.ASSETS.fetch(request)
    }
    // The browser stays on one origin, including for HttpOnly session cookies.
    // Never proxy arbitrary hosts or follow redirects with user credentials.
    const headers = new Headers(request.headers)
    for (const key of ['host','x-forwarded-host','x-forwarded-proto','x-real-ip','x-forwarded-for','x-middleware-subrequest']) headers.delete(key)
    const origin = env.VERCEL_ORIGIN || SERVER
    const upstream = new Request(origin + path + url.search, {
      method:request.method, headers, body:request.body, redirect:'manual',
    })
    const response = await fetch(upstream)
    if (response.status === 402 && response.headers.get('x-vercel-error') === 'DEPLOYMENT_DISABLED') return unavailable()
    const result = new Response(response.body, response)
    const location = result.headers.get('Location')
    if (location) {
      const next = new URL(location, upstream.url)
      if (next.origin === origin) result.headers.set('Location', url.origin + next.pathname + next.search + next.hash)
    }
    if (!path.startsWith('/_next/static/')) result.headers.set('Cache-Control','private, no-store')
    return result
  },
}
