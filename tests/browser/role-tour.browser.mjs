// Visits every page, tab and dialog-opening button for each of the seven roles; records console warnings and errors.
// Usage: node tour.mjs <baseUrl> <outJson>
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const [BASE, OUT] = process.argv.slice(2)
const roles = ['Administrator', 'Project Manager', 'Client', 'Software Engineer', 'Finance Officer', 'Supplier', 'Management']
const messages = []
const visits = []
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--lang=en-GB'] })
const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'en-GB' })).newPage()
let where = 'load'
page.on('console', m => { if (['error', 'warning'].includes(m.type())) messages.push({ where, type: m.type(), text: m.text().slice(0, 300) }) })
page.on('pageerror', e => messages.push({ where, type: 'pageerror', text: String(e).slice(0, 300) }))
page.on('response', r => { if (r.status() >= 400) messages.push({ where, type: 'http', text: `${r.status()} ${r.url()}` }) })
page.on('dialog', d => d.accept())
await page.goto(BASE)
const nav = page.getByRole('navigation', { name: 'Main navigation' })

async function openDialogs(label) {
  // Buttons in the page title and panel headers open forms; open and close each one.
  const buttons = page.locator('main .page-title button, main .panel-header button')
  const count = await buttons.count()
  for (let i = 0; i < count; i++) {
    const button = buttons.nth(i)
    const text = (await button.innerText()).trim()
    if (/View all|View requests|Mark completed|Resolve one issue/.test(text)) continue
    where = `${label} › ${text}`
    await button.click()
    await page.waitForTimeout(120)
    const dialog = page.getByRole('dialog')
    const opened = await dialog.count()
    visits.push({ where, result: opened ? 'dialog opened' : 'no dialog' })
    if (opened) await dialog.getByRole('button', { name: 'Close' }).click()
  }
}

for (const role of roles) {
  where = `${role} role`
  await page.getByLabel('Demo role').selectOption(role)
  await page.waitForTimeout(150)
  const items = await nav.getByRole('button').allInnerTexts()
  visits.push({ where: role, result: `menu: ${items.join(', ')}` })
  for (const item of items) {
    where = `${role} › ${item}`
    await nav.getByRole('button', { name: item, exact: true }).click()
    await page.waitForTimeout(150)
    visits.push({ where, result: `h1: ${await page.locator('h1').first().innerText()}` })
    await openDialogs(where)
    if (item === 'Projects') {
      for (const tab of ['Project requests', 'Confirmed projects']) {
        const t = page.locator('.tabs').getByRole('button', { name: tab })
        if (!(await t.count())) continue
        await t.click(); await page.waitForTimeout(100)
      }
      const links = page.locator('main table .link-button')
      const n = Math.min(await links.count(), 7)
      for (let i = 0; i < n; i++) {
        await nav.getByRole('button', { name: 'Projects', exact: true }).click()
        if (await page.locator('.tabs').getByRole('button', { name: 'Confirmed projects' }).count()) await page.locator('.tabs').getByRole('button', { name: 'Confirmed projects' }).click()
        const link = page.locator('main table .link-button').nth(i)
        const name = await link.innerText()
        await link.click(); await page.waitForTimeout(100)
        for (const tab of ['Overview', 'Tasks', 'Nexus Timeline', 'Change Requests', 'Feedback']) {
          where = `${role} › ${name} › ${tab}`
          await page.locator('.tabs').getByRole('button', { name: tab, exact: true }).click(); await page.waitForTimeout(80)
          await openDialogs(where)
        }
      }
    }
  }
  if (role === 'Client') {
    for (const id of ['C-102', 'C-101']) { where = `Client account ${id}`; await page.getByLabel('Client account').selectOption(id); await page.waitForTimeout(100) }
  }
}
await browser.close()
fs.writeFileSync(OUT, JSON.stringify({ base: BASE, messages, visits }, null, 2))
console.log(`visits ${visits.length}, console messages ${messages.length}`)
for (const m of messages) console.log(m.type, '|', m.where, '|', m.text)
for (const v of visits.filter(v => v.result === 'no dialog')) console.log('NO DIALOG', v.where)
for (const v of visits.filter(v => v.result.startsWith('menu'))) console.log(v.where, v.result)
