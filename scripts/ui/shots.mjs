#!/usr/bin/env node
/**
 * Pictures of every screen of the interface, for looking at them side by side.
 *   node scripts/ui/shots.mjs <outDir> [--size 1280x720] [--lang ro|en] [--only title,map,...]
 * Needs a dev server (UI=http://127.0.0.1:5230). The screens get made-up data; the camera is the cartoon player of ?fake. Exit code 1: page errors.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const OUT = process.argv[2], [width, height] = arg('size', '1280x720').split('x').map(Number), lang = arg('lang', 'ro'), only = arg('only', '')?.split(',').filter(Boolean);
const base = process.env.UI ?? 'http://127.0.0.1:5230/'; mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = false;
const WON = { version: 1, won: { dummy: { stars: 3, reward: 'spark' }, crab: { stars: 2, reward: 'shield' } } };
async function page(name, url, store, f) {
  const c = await b.newContext({ viewport: { width, height }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage();
  p.on('pageerror', (e) => { bad = true; console.log(name, 'PAGEERROR', e.message); }); p.on('console', (m) => { if (m.type() === 'error') { bad = true; console.log(name, 'console', m.text().slice(0, 300)); } });
  await p.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (!localStorage.getItem(k)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, store ?? {});
  const until = (s, t = 60000) => p.waitForFunction(s, null, { timeout: t });
  const shot = async (n) => { if (only.length && !only.some((o) => n.includes(o))) return; await p.screenshot({ path: `${OUT}/${n}.png` });
    const out = await p.evaluate(() => [...document.querySelectorAll('.k button, .k h1, .k p, .k li')].filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`));
    if (out.length) console.log('OUTSIDE', n, out.slice(0, 5).join(' | ')); };
  try { await p.goto(base + url + (url.includes('?') ? '&' : '?') + `lang=${lang}`); await f(p, shot, until); } catch (e) { bad = true; console.log(name, String(e).slice(0, 400)); await p.screenshot({ path: `${OUT}/FAILED-${name}.png` }); }
  await c.close();
}
const J = { 'cavaler.joc.v1': WON };
const jobs = {
  menu: () => page('menu', 'joc.html', J, async (p, shot, until) => {
    await until('window.__joc?.screen==="title" && window.__joc.info?.built'); await p.waitForTimeout(1500); await shot('01-title');
    await p.locator('.j-pick').nth(0).click(); await p.waitForTimeout(400); await shot('02-safety'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.locator('.j-pick').nth(1).click(); await p.waitForTimeout(900); await shot('03-map');
    await p.locator('.j-spot').nth(1).click(); await p.waitForTimeout(1800); await shot('04-story');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.locator('.j-spot').nth(3).click(); await p.waitForTimeout(2500); await shot('05-story-act');
    await p.evaluate(async (lang) => {
      const [{ Screens }, L] = await Promise.all([import('/src/joc/ui/screens.ts'), import('/src/joc/levels/index.ts')]); void lang;
      document.querySelectorAll('.j-cover').forEach((e) => { e.hidden = true; });
      const s = window.__s = new Screens(document.querySelector('#app')); s.sound = { get: () => true, set() {} }; window.__L = L.levelsFor(false);
    }, lang);
    const no = '()=>{}', S = (s) => p.evaluate(`window.__s.show(${s})`);
    await S(`{at:'pause',resume:${no},restart:${no},map:${no},exit:${no}}`); await p.waitForTimeout(400); await shot('06-pause');
    await S(`{at:'won',level:__L[1],stats:{blocks:9,cuts:8,cutsMissed:1,heartsLost:1,perfect:2,seconds:80},next:${no},again:${no},map:${no}}`); await p.waitForTimeout(1300); await shot('07-won');
    await S(`{at:'lost',level:__L[1],again:${no},map:${no}}`); await p.waitForTimeout(400); await shot('08-lost');
    await S(`{at:'message',title:()=>'Pornim camera',text:()=>'Alege „Permite” dacă te întreabă browserul.',bar:true,back:${no}}`); await p.evaluate(() => window.__s.progress(0.55)); await p.waitForTimeout(500); await shot('09-loading');
    await S(`{at:'message',title:()=>'Camera e ocupată',text:()=>'Închide celelalte aplicații care o folosesc.',main:{label:()=>'Încearcă din nou',go:${no}},back:${no}}`); await p.waitForTimeout(300); await shot('10-error');
    await p.evaluate(async () => {
      window.__s.hide(); const { ActCards } = await import('/src/act/ui/cards.ts'), a = window.__a = new ActCards(document.querySelector('#app')), no = () => {};
      a.show({ at: 'won', stats: { seconds: 171, hits: 30, best: 9, heartsLost: 1, perfect: 4, reflected: 2, epics: 2, jumps: 12, ducks: 6, dashes: 9, retries: 0 }, next: no, again: no, map: no });
    }); await p.waitForTimeout(1500); await shot('11-act-won');
    await p.evaluate(() => { const no = () => {}; window.__a.show({ at: 'lost', phase: 1, again: no, map: no }); }); await p.waitForTimeout(500); await shot('12-act-lost');
  }),
  hud: () => page('hud', 'joc.html?level=2&clasic=1&mode=demo&auto=1', J, async (p, shot, until) => {
    await until('window.__joc?.view?.beat?.kind==="say"'); await p.waitForTimeout(700); await shot('20-hud-say');
    await until('window.__joc?.view?.beat?.kind==="block"'); await p.waitForTimeout(500); await shot('21-hud-block');
    await until('window.__joc?.view?.beat?.kind==="cut"', 90000); await p.waitForTimeout(400); await shot('22-hud-cut');
  }),
  act: () => page('act', 'joc.html?level=4&boss=1&mode=demo&auto=1&seed=4&skill=kid', J, async (p, shot, until) => {
    await until('window.__joc?.view?.state==="fight"'); await p.waitForTimeout(700); await shot('30-act-start');
    await until('!!window.__joc.view.hint'); await p.waitForTimeout(250); await shot('31-act-hint');
    await until('document.querySelector(".a-gauge.on")', 90000); await p.waitForTimeout(150); await shot('32-act-gauge');
    await until('document.querySelector(".a-combo.on")', 90000); await p.waitForTimeout(120); await shot('33-act-combo');
    await until('window.__joc.view.hero.epic.ready', 120000); await p.waitForTimeout(900); await shot('34-act-epic');
  }),
  cal: () => page('cal', 'joc.html?mode=camera&fake=1&level=4&boss=1', J, async (p, shot, until) => {
    await until('window.__joc?.screen==="safety"', 20000); await p.waitForTimeout(500); await p.locator('.j-cover .j-main').click();
    await until('document.querySelector(".j-cal .k-steps")', 20000); await p.waitForTimeout(900); await shot('40-cal-ready');
    await p.locator('.j-cal .j-main').click(); await p.waitForTimeout(1300); await shot('41-cal-hide');
    await until('document.querySelectorAll(".j-cal .k-steps .done").length===2', 25000); await p.waitForTimeout(1200); await shot('42-cal-outline');
    await until('document.querySelectorAll(".j-cal .k-steps .done").length===3', 25000); await p.waitForTimeout(700); await shot('43-cal-result');
    for (let i = 0; i < 40 && !(await p.locator('.a-stance').count()); i++) { const m = p.locator('.j-main:visible').first(); if (await m.count()) await m.click({ timeout: 500 }).catch(() => {}); await p.waitForTimeout(500); }
    await p.waitForTimeout(1200); await shot('44-stance-place'); await p.waitForTimeout(6000); await shot('45-stance-move');
  }),
  proba: () => page('proba', '?fake=1&fast=1', {}, async (p, shot, until) => {
    await p.waitForTimeout(600); await shot('50-p-safety'); await p.keyboard.press('Enter'); await until('__proba.step==="calIntro"'); await p.waitForTimeout(400); await shot('51-p-intro');
    await p.keyboard.press('Enter'); await p.waitForTimeout(1500); await shot('52-p-hide'); await until('__proba.step==="calOutline"'); await p.waitForTimeout(900); await shot('53-p-outline');
    await until('__proba.step==="calResult"'); await p.waitForTimeout(700); await shot('54-p-result'); await p.keyboard.press('Enter'); await until('__proba.step==="free"'); await p.waitForTimeout(900); await shot('55-p-free');
    await p.keyboard.press('Enter'); await until('__proba.phase==="measure"'); await p.waitForTimeout(200); await shot('56-p-test-still'); await until('__proba.phase==="go"'); await p.waitForTimeout(250); await shot('57-p-test-cut');
    await until('__proba.step==="report"', 120000); await p.waitForTimeout(400); await shot('58-p-report');
  }),
  click: () => page('click', '?fake=1&fast=1&bands=red-black', {}, async (p, shot, until) => {
    await p.waitForTimeout(300); await p.keyboard.press('Enter'); await until('__proba.step==="calIntro"'); await p.waitForTimeout(300);
    await p.locator('.ways button').filter({ hasText: /benzile|bands/ }).last().click(); await p.waitForTimeout(1200); await shot('60-p-show'); await until('__proba.step==="clickPick"'); await p.waitForTimeout(200);
    const at = async (v) => { const r = await p.locator('canvas.picture').boundingBox(); return [r.x + v.x / (4 / 3) * r.width, r.y + (1 - v.y) * r.height]; }, k = await p.evaluate(() => window.__fakeKept);
    await p.mouse.move(...await at(k.hilt)); await p.waitForTimeout(200); await shot('61-p-pick'); await p.mouse.click(...await at(k.hilt)); await p.mouse.click(...await at(k.tip)); await until('__proba.phase==="failed"'); await p.waitForTimeout(300); await shot('62-p-failed');
  }),
  zones: () => page('zones', '?fake=1&fast=1&zones=pale-background&bands=yellow-purple', {}, async (p, shot, until) => {
    await p.waitForTimeout(300); await p.keyboard.press('Enter'); await until('__proba.step==="calIntro"'); await p.waitForTimeout(300); await p.keyboard.press('Enter'); await until('__proba.step==="calOutline"'); await p.waitForTimeout(3200); await shot('63-p-zones');
  }),
  conflict: () => page('conflict', '?fake=1&fast=1&conflict=1', {}, async (p, shot, until) => {
    await p.waitForTimeout(300); await p.keyboard.press('Enter'); await until('__proba.step==="calIntro"'); await p.waitForTimeout(300); await p.keyboard.press('Enter'); await until('__proba.step==="calResult"'); await p.waitForTimeout(700); await shot('64-p-conflict');
  }),
};
const which = arg('jobs', '')?.split(',').filter(Boolean), list = Object.entries(jobs).filter(([k]) => !which.length || which.includes(k));
while (list.length) await Promise.all(list.splice(0, 4).map(([, f]) => f()));
await b.close(); process.exit(bad ? 1 : 0);
