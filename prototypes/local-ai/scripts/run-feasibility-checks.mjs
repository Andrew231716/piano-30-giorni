#!/usr/bin/env node
/**
 * Check riproducibili Sprint 0 — non toccano l'app principale.
 */
import { chromium } from '@playwright/test'
import { createServer } from 'http'
import { readFileSync, statSync, writeFileSync, mkdirSync } from 'fs'
import { extname, join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const OUT = '/opt/cursor/artifacts/sprint0'
mkdirSync(OUT, { recursive: true })

const report = {
  at: new Date().toISOString(),
  checks: [],
}

function pass(name, detail) {
  report.checks.push({ name, ok: true, detail })
  console.log(`PASS  ${name}`, detail || '')
}
function fail(name, detail) {
  report.checks.push({ name, ok: false, detail })
  console.error(`FAIL  ${name}`, detail || '')
}

// 1) Tiny ONNX via Python onnxruntime (real inference; no new npm dep on app)
{
  const model = join(ROOT, 'models/tiny-add.onnx')
  try {
    const raw = execFileSync(
      'python3',
      [
        '-c',
        `import onnxruntime as ort, numpy as np, json; s=ort.InferenceSession(${JSON.stringify(model)}); y=s.run(None,{'X':np.array([[1,2,3,4]],np.float32)})[0].reshape(-1).tolist(); print(json.dumps(y))`,
      ],
      { encoding: 'utf8' },
    ).trim()
    const y = JSON.parse(raw)
    const ok = y.every((v, i) => Math.abs(v - (i + 2)) < 1e-5)
    if (ok) pass('ort-python-tiny-add', { y, bytes: statSync(model).size })
    else fail('ort-python-tiny-add', { y })
  } catch (err) {
    fail('ort-python-tiny-add', String(err))
  }
}

// 2) NanoDiffuser remote sizes (HEAD) — no full download
{
  const base = 'https://huggingface.co/utkucoban/NanoDiffuser/resolve/main'
  const files = [
    'manifest.json',
    'text_encoder_q4.onnx',
    'text_encoder_q4.onnx.data',
    'unet_mixed_q4q8.onnx',
    'unet_mixed_q4q8.onnx.data',
    'vae_decoder_fp16.onnx',
    'vae_decoder_fp16.onnx.data',
  ]
  let total = 0
  const details = []
  for (const f of files) {
    const res = await fetch(`${base}/${f}`, { method: 'HEAD', redirect: 'follow' })
    const len = Number(res.headers.get('content-length') || 0)
    total += len
    details.push({ file: f, status: res.status, bytes: len })
  }
  pass('nanodiffuser-head-sizes', { totalBytes: total, totalMiB: +(total / 1024 / 1024).toFixed(1), details })
}

// 3) Browser feature detection via Playwright
{
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.onnx': 'application/octet-stream',
    '.json': 'application/json',
  }
  const server = createServer((req, res) => {
    const path = join(ROOT, decodeURIComponent((req.url || '/').split('?')[0].replace(/^\//, '') || 'index.html'))
    try {
      const data = readFileSync(path)
      res.writeHead(200, { 'content-type': mime[extname(path)] || 'application/octet-stream' })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end('missing')
    }
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address()

  const browser = await chromium.launch({
    args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan'],
  })
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle' })
  await page.waitForSelector('#caps-json')
  // wait for detection
  await page.waitForFunction(() => {
    const t = document.querySelector('#caps-json')?.textContent || ''
    return t.includes('webgpu')
  })
  const capsText = await page.locator('#caps-json').innerText()
  const caps = JSON.parse(capsText)
  pass('browser-feature-detection', {
    webgpuApi: caps.webgpu?.apiPresent,
    deviceOk: caps.webgpu?.deviceOk,
    wasm: caps.wasm,
    canAttemptLocalT2I: caps.verdict?.canAttemptLocalT2I,
    blockers: caps.verdict?.blockers,
    userAgent: caps.userAgent,
  })

  // smoke button
  await page.getByRole('button', { name: 'Esegui smoke' }).click()
  await page.waitForFunction(() => {
    const t = document.querySelector('#smoke-result')?.textContent || ''
    return t.includes('ok')
  }, null, { timeout: 60000 })
  const smoke = JSON.parse(await page.locator('#smoke-result').innerText())
  if (smoke.ok) pass('browser-ort-wasm-smoke', smoke)
  else fail('browser-ort-wasm-smoke', smoke)

  await page.screenshot({ path: join(OUT, 'prototype-ui.png'), fullPage: true })
  await browser.close()
  server.close()
}

writeFileSync(join(OUT, 'feasibility-checks.json'), JSON.stringify(report, null, 2))
const failed = report.checks.filter((c) => !c.ok)
console.log(`\n${report.checks.length - failed.length}/${report.checks.length} passed`)
if (failed.length) process.exit(1)
