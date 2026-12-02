// 韓国語の通し検査（2026-12-02）: VPORT=番号 node verify-ko.mjs
import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = Number(process.env.VPORT || 6920)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 600))
let ok = 0, ng = 0
const chk = (c, m) => { if (c) ok++; else { ng++; console.log('NG', m) } }
const JP = /[぀-ヿ一-鿿「」、-〿]/
async function open(B, o = {}, q = '') {
  const b = await B.launch(B === chromium ? MUTE_LAUNCH : {})
  const ctx = await b.newContext({ locale: o.locale || 'ko-KR', viewport: o.vp || { width: 360, height: 640 }, hasTouch: true, ...(o.mobile ? { isMobile: true, deviceScaleFactor: 2 } : {}) }); await muteContext(ctx)
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ResizeObserver|Failed to load resource/.test(m.text())) p.errs.push(m.text()) })
  await p.goto(`http://localhost:${PORT}/${q}`); await p.waitForFunction(() => window.__ntReady, null, { timeout: 20000 }); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(500); p.b = b; return p
}
const vis = p => p.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; n = w.nextNode();) { const e = n.parentElement; if (!e || !n.textContent.trim() || ['SCRIPT', 'STYLE'].includes(e.tagName)) continue; const r = e.getBoundingClientRect(); if (e.closest('[hidden]') || r.width === 0 || getComputedStyle(e).visibility === 'hidden' || e.closest('#boot-err')) continue; o.push(n.textContent.trim()) } return o.join(' | ') + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' | ') })
const fit = q => q.evaluate(() => { const H = innerHeight, W = innerWidth, over = []; if (document.documentElement.scrollHeight > H + 1) over.push('page:' + document.documentElement.scrollHeight); for (const el of document.querySelectorAll('main:not([hidden]) button, main:not([hidden]) a, .ovl:not([hidden]) button')) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1) over.push((el.id || el.className) + ':' + Math.round(r.left) + ',' + Math.round(r.top) + '-' + Math.round(r.right) + ',' + Math.round(r.bottom)) } const bs = [...document.querySelectorAll('main:not([hidden]) button, main:not([hidden]) a')].filter(b => b.offsetParent).map(b => [b.id || b.className, b.getBoundingClientRect()]); for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i][1], b = bs[j][1]; if (a.left < b.right - 5 && b.left < a.right - 5 && a.top < b.bottom - 5 && b.top < a.bottom - 5) over.push('overlap ' + bs[i][0] + '/' + bs[j][0]) } return over })
async function pass(p, tag) {
  const shot = n => p.screenshot({ path: `${ROOT}/shots/ko-${tag}-${n}.png` })
  const text = async n => { const t = await vis(p); chk(!JP.test(t), `${tag} ${n} に日本語: ${(t.match(/.{0,14}[぀-ヿ一-鿿「」].{0,14}/) || [''])[0]}`); chk(/[가-힣]/.test(t), `${tag} ${n} に韓国語が無い`); const f = await fit(p); chk(!f.length, `${tag} ${n} はみ出し/重なり ${f}`) }
  chk(await p.evaluate(() => document.documentElement.lang) === 'ko', tag + ' lang=ko')
  await text('title'); await shot('title')
  await p.click('#bLang'); chk(await p.evaluate(() => !document.getElementById('langMenu').hidden && document.querySelectorAll('#langMenu [data-l]').length === 3), tag + ' 一覧3つ'); await shot('menu')
  chk(await p.evaluate(() => document.querySelector('#langMenu [data-l=ko]').getAttribute('aria-checked')) === 'true', tag + ' ko に印')
  await p.mouse.click(5, 5); chk(await p.evaluate(() => document.getElementById('langMenu').hidden), tag + ' 外で閉じる'); await p.waitForTimeout(800)
  chk((await p.textContent('#bLang')).includes('한국'), tag + ' ボタン 한국')
  await p.click('#bHow'); await text('how'); await shot('how'); await p.click('#howClose')
  await p.click('#bStart'); await p.waitForTimeout(400)
  await p.evaluate(() => { nt.dbg.pause(); nt.dbg.seed(7); nt.dbg.stack(['cube', 'bean', 'pink', 'pud', 'tri', 'gold']); nt.dbg.tick(30); nt.dbg.render() })
  await p.waitForTimeout(300); await text('play'); await shot('play')
  // 吹き出し・節目の文字を全部集めて確かめる
  const allSay = await p.evaluate(() => { const T = nt.D.TXT.ko, o = []; for (const k of Object.values(T.say)) o.push(...k); nt.D.MILES.forEach(m => o.push(m.ko)); nt.D.RANKS.forEach(r => o.push(r.ko, r.say.ko)); o.push(T.miss, T.slip, T.star, T.gold, T.wind, T.ending); return o })
  chk(allSay.every(x => x && !JP.test(x)), tag + ' 吹き出し等の訳 ' + allSay.filter(x => !x || JP.test(x)))
  await p.evaluate(() => { nt.dbg.finish() }); await p.waitForTimeout(600)
  await p.evaluate(() => nt.dbg.tick(200)); await p.waitForTimeout(900)
  chk(await p.evaluate(() => document.getElementById('vEnd') && !document.getElementById('vEnd').hidden), tag + ' 結果に行く')
  await text('res'); await shot('res')
  chk(await p.evaluate(() => { const a = document.getElementById('tmSupport'); return !!a && /[가-힣]/.test(a.textContent) }), tag + ' 支援リンク韓国語')
  const rk = await p.evaluate(() => nt.result().rank); chk(/[가-힣]/.test(rk) && !JP.test(rk), tag + ' 称号 ' + rk)
  const url = await p.evaluate(() => { let u; const o = window.open; window.open = x => { u = x; return null }; document.getElementById('bPost').click(); window.open = o; return u })
  chk(url && decodeURIComponent(url).includes('단'), tag + ' 投稿文 ' + url)
  chk(p.errs.length === 0, tag + ' errors ' + p.errs.slice(0, 3))
}
{ const p = await open(chromium)
  const miss = await p.evaluate(() => { const o = [], j = nt.D.TXT.ja, k = nt.D.TXT.ko; for (const key of Object.keys(j)) { if (!(key in k)) { if (key !== 'lang') o.push(key) } else if (JSON.stringify(typeof k[key] === 'function' ? k[key](3, '랭크') : k[key]).match(/[぀-ゟ゠-ヿ一-鿿]/) && key !== 'postText') o.push(key + ' かな漢字') } for (const m of nt.D.MILES) if (!m.ko) o.push('mile ' + m.ja); for (const r of nt.D.RANKS) if (!r.ko || !r.say.ko) o.push('rank ' + r.ja); for (const key of Object.keys(j.say)) if (!k.say[key] || k.say[key].length !== j.say[key].length) o.push('say ' + key); return o })
  chk(miss.length === 0, '辞書の抜け ' + miss.join(',')); await p.b.close() }
{ const p = await open(chromium); await pass(p, 'c360')
  await p.reload(); await p.waitForFunction(() => window.__ntReady)
  for (const [l, k] of [['en', 'Load up'], ['ja', 'のせる'], ['ko', '올리기']]) { await p.click('#bLang'); await p.click(`#langMenu [data-l=${l}]`); chk((await p.textContent('#bStart')).trim() === k, '切替 ' + l) }
  await p.reload(); await p.waitForFunction(() => window.__ntReady); chk((await p.textContent('#bStart')).trim() === '올리기', '保存値で韓国語'); await p.b.close() }
{ const p = await open(chromium, { locale: 'ja-JP' }, '?lang=ko'); chk((await p.textContent('#bStart')).trim() === '올리기', '?lang=ko'); await p.b.close() }
{ const p = await open(chromium, { locale: 'en-US' }); chk((await p.textContent('#bStart')).trim() === 'Load up', 'en-US は英語'); await p.b.close() }
{ const p = await open(chromium, { locale: 'ja-JP' }); chk((await p.textContent('#bStart')).trim() === 'のせる', 'ja-JP は日本語'); await p.b.close() }
{ const p = await open(chromium, { vp: { width: 390, height: 844 } }); await pass(p, 'c390'); await p.b.close() }
{ const p = await open(webkit, { vp: { width: 390, height: 844 }, mobile: true }); await pass(p, 'w390'); await p.b.close() }
server.kill(); console.log(`ok ${ok} ng ${ng}`); process.exit(ng ? 1 : 0)
