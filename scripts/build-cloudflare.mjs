import { symlinkSync, cpSync, existsSync, mkdirSync, renameSync, rmSync, readdirSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

// Work from an isolated copy. Never remove the API or admin routes from the checkout.
const staging = '.tmp/cloudflare-web'
const env = {
  ...process.env,
  METRO_CLOUDFLARE_WEB: '1',
  NEXT_PUBLIC_CLOUDFLARE_WEB: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  METRO_ASSET_BASE_URL: '',
  NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=5100',
}
const exclude = new Set([
  'src/proxy.ts', 'src/app/api', 'src/app/(website)/admin',
  'src/app/(website)/stats/[slug]', 'src/app/(game)/custom/page.tsx',
  'public/city-cards',
])
rmSync(staging, {recursive:true, force:true})
mkdirSync(staging, {recursive:true})
execFileSync(process.execPath, ['scripts/fit-line-badges.js'], { stdio: 'inherit' })
execFileSync(process.execPath, ['scripts/export-city-data.js'], {stdio:'inherit'})
for (const file of ['src','data-sources','public','next.config.mjs','tsconfig.json','postcss.config.js','tailwind.config.ts','typography.ts','package.json']) {
  cpSync(file, join(staging,file), {recursive:true, filter: p => !exclude.has(p.replaceAll('\\','/'))})
}
symlinkSync(join(process.cwd(), 'node_modules'), join(staging, 'node_modules'), 'junction')
execFileSync(process.execPath, [join(process.cwd(), 'node_modules/next/dist/bin/next'), 'build', '--webpack'], {cwd:staging, env, stdio:'inherit'})
const out = join(staging,'out')
if (!existsSync(join(out,'index.html'))) throw new Error('Missing home page')
mkdirSync(join(out, 'web'), {recursive:true})
renameSync(join(out, '_next'), join(out, 'web/_next'))
for (const file of ['_worker.js','_routes.json','_headers']) cpSync(join('cloudflare/web',file), join(out,file))
const files = readdirSync(out, {recursive:true, withFileTypes:true}).filter(f=>f.isFile())
for (const file of files) {
  const path = join(file.parentPath, file.name)
  if (statSync(path).size > 25 * 1024 * 1024) throw new Error('Oversize asset: '+path)
}
if (files.length > 20000) throw new Error('Too many files for Pages Free')
console.log('Built', files.length, 'files for Cloudflare Pages')
