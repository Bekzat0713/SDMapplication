// NovaTech Nexus final browser test suite: full business lifecycle, business rules, roles, persistence, migration and reset.
// Usage: node final.mjs <evidenceRoot> <baseUrl> <originalSeedModulePath> <label>
// Screenshots are written to <evidenceRoot>/<folder>/<file>; results to <evidenceRoot>/10_Test_Results/.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const [root, BASE, oldSeedPath, LABEL = 'run'] = process.argv.slice(2)
const resultsDir = path.join(root, '10_Test_Results')
fs.mkdirSync(resultsDir, { recursive: true })
const pad = n => String(n).padStart(2, '0')
const iso = x => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
const plus = days => { const x = new Date(); x.setDate(x.getDate() + days); return iso(x) }
const TODAY = plus(0)
const SEED_MONTH = plus(-20).slice(0, 7)
const results = []
const consoleErrors = []
const failedRequests = []
const openPages = []
const started = new Date()

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--lang=en-GB'] })
const browserVersion = browser.version()
async function newPage(setup) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'en-GB' })
  const page = await context.newPage()
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', e => consoleErrors.push(String(e)))
  page.on('response', r => { if (r.status() >= 400) failedRequests.push(`${r.status()} ${r.url()}`) })
  page.on('dialog', d => d.accept())
  openPages.push(page)
  if (setup) await setup(page, context)
  await page.goto(BASE)
  await page.waitForLoadState('networkidle')
  return page
}
const clean = s => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim()
function tools(page) {
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  const t = {
    page, nav,
    role: async r => { await page.getByLabel('Demo role').selectOption(r); await page.waitForTimeout(150) },
    client: async id => { await page.getByLabel('Client account').selectOption(id); await page.waitForTimeout(150) },
    go: async label => { await nav.getByRole('button', { name: label, exact: true }).click(); await page.waitForTimeout(150) },
    tab: async name => { await page.locator('.tabs').getByRole('button', { name, exact: true }).click(); await page.waitForTimeout(120) },
    dialog: name => page.getByRole('dialog', { name }),
    row: text => page.locator('tr', { hasText: text }).first(),
    rowText: async text => clean(await page.locator('tr', { hasText: text }).first().innerText()),
    main: async () => clean(await page.locator('main').innerText()),
    notice: async () => (await page.locator('.notice').count()) ? clean((await page.locator('.notice').innerText()).replace('×', '')) : '(no message)',
    save: async dlg => { await dlg.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(250) },
    menu: async () => (await nav.getByRole('button').allInnerTexts()).map(clean),
    shot: async (folder, file, locator) => {
      const dir = path.join(root, folder); fs.mkdirSync(dir, { recursive: true })
      const p = path.join(dir, file)
      if (locator) await locator.screenshot({ path: p }); else await page.screenshot({ path: p, fullPage: true })
      return `${folder}/${file}`
    },
    openProject: async name => {
      await t.go('Projects')
      if (await page.locator('.tabs').getByRole('button', { name: 'Confirmed projects' }).count()) await t.tab('Confirmed projects')
      await page.getByRole('button', { name, exact: true }).click(); await page.waitForTimeout(150)
    },
  }
  return t
}
async function tc(id, area, scenario, expected, fn) {
  let r
  try { r = await fn() } catch (e) {
    r = { pass: null, actual: `Script could not complete: ${String(e.message).split('\n')[0]}` }
    for (const p of openPages) { const close = p.getByRole('button', { name: 'Close', exact: true }); if (await close.count().catch(() => 0)) await close.first().click().catch(() => {}) }
  }
  const status = r.pass === null ? 'Blocked' : r.pass ? 'Pass' : 'Fail'
  results.push({ id, area, scenario, expected, actual: r.actual, status, evidence: r.evidence || [] })
  console.log(`${id.padEnd(6)} ${status.padEnd(8)} ${scenario}`)
}

// =============== Main session ===============
const t = tools(await newPage())
const { page } = t

await tc('FT-01', 'Dashboard', 'Administrator dashboard loads with sample data', 'Four summary figures, projects and open requests listed', async () => {
  const text = await t.main()
  const ev = await t.shot('01_Dashboard', 'Dashboard_Administrator.png')
  return { pass: /Active projects 4/.test(text) && /Delayed projects 1/.test(text) && /Patient Portal Redesign/.test(text), actual: clean(text.slice(0, 220)), evidence: [ev] }
})

await tc('FT-02', 'Client registration', 'Registration with a missing required field and an invalid email is blocked', 'Dialog stays open; no record created', async () => {
  await page.getByRole('button', { name: 'Register as client' }).click()
  const d = t.dialog('Register as client')
  await d.getByLabel('Company name').fill('Bluewave Clinics Sdn Bhd')
  await d.getByLabel('Contact person').fill('Hana Yusof')
  await d.getByLabel('Email', { exact: true }).fill('hana-at-bluewave')
  await t.save(d)
  const emailMsg = await d.getByLabel('Email', { exact: true }).evaluate(e => e.validationMessage)
  const phoneMissing = await d.getByLabel('Contact number').evaluate(e => e.validity.valueMissing)
  const open = await d.isVisible()
  return { pass: open && emailMsg.length > 0 && phoneMissing, actual: `Dialog open: ${open}; email: "${emailMsg}"; contact number required: ${phoneMissing}` }
})

await tc('FT-03', 'Client registration', 'Valid registration creates the client and switches the demo to that client', 'Client C-106 created; Client role active for Bluewave; success message says no password is created', async () => {
  const d = t.dialog('Register as client')
  await d.getByLabel('Email', { exact: true }).fill('hana@bluewave.example')
  await d.getByLabel('Contact number').fill('+60 3 5555 0101')
  await d.getByLabel('Industry (optional)').fill('Healthcare')
  const form = await t.shot('02_Client_Registration', 'Client_Registration_Form.png')
  await t.save(d)
  const msg = await t.notice()
  const role = await page.getByLabel('Demo role').inputValue()
  const account = await page.getByLabel('Client account').inputValue()
  const ev = await t.shot('02_Client_Registration', 'Client_Registration_Success.png')
  return { pass: /Client registered: Bluewave Clinics Sdn Bhd \(C-106\)/.test(msg) && /no password/.test(msg) && role === 'Client' && account === 'C-106', actual: `Message "${msg}"; role ${role}; client account ${account}`, evidence: [ev, form] }
})

await tc('FT-04', 'Client registration', 'Duplicate email is rejected and the new client is visible to staff', 'Error in the dialog; one Bluewave record in Clients', async () => {
  await page.getByRole('button', { name: 'Register as client' }).click()
  const d = t.dialog('Register as client')
  await d.getByLabel('Company name').fill('Copy Company')
  await d.getByLabel('Contact person').fill('Someone Else')
  await d.getByLabel('Email', { exact: true }).fill('HANA@bluewave.example')
  await d.getByLabel('Contact number').fill('0123456789')
  await t.save(d)
  const err = clean(await d.getByRole('alert').innerText())
  const dup = await t.shot('02_Client_Registration', 'Duplicate_Email_Rejected.png')
  await d.getByRole('button', { name: 'Cancel' }).click()
  await t.role('Administrator'); await t.go('Clients')
  const rows = await page.locator('tr', { hasText: 'hana@bluewave.example' }).count()
  const row = await t.rowText('Bluewave Clinics')
  const ev = await t.shot('02_Client_Registration', 'Clients_List_With_New_Client.png')
  return { pass: /already registered/.test(err) && rows === 1 && /C-106 · Self-registered/.test(row), actual: `Error "${err}"; rows ${rows}; "${row}"`, evidence: [dup, ev] }
})

await tc('FT-05', 'Project workflow', 'New client submits a project request', 'Request R-105 Submitted for Bluewave', async () => {
  await t.role('Client'); await t.go('Projects')
  await page.getByRole('button', { name: 'Submit request' }).click()
  const d = t.dialog('Submit project request')
  await d.getByLabel('Project title').fill('Telehealth Booking')
  await d.getByLabel('Requirements and objectives').fill('Online booking for video consultations')
  await d.getByLabel('Estimated budget (RM)').fill('45000')
  await d.getByLabel('Expected completion').fill(plus(120))
  await t.save(d)
  const r = await t.rowText('Telehealth Booking')
  const others = await page.locator('tr', { hasText: 'Meridian Health Group' }).count()
  return { pass: /R-105/.test(r) && /Submitted/.test(r) && /Bluewave/.test(r) && others === 0, actual: `"${r}"; Meridian rows visible to Bluewave: ${others}` }
})

await tc('FT-06', 'Project workflow', 'Project Manager sends a proposal with a client response deadline', 'Default deadline today + 14 days; Proposal Sent with "Client must respond by"', async () => {
  await t.role('Project Manager'); await t.go('Projects')
  await t.row('Telehealth Booking').getByRole('button', { name: 'Prepare proposal' }).click()
  const d = t.dialog('Prepare proposal')
  const deadline = await d.getByLabel('Client response deadline').inputValue()
  await d.getByLabel('Proposed cost (RM)').fill('44000')
  await d.getByLabel('Deliverables').fill('Booking portal, video links and admin screen')
  await t.save(d)
  await t.role('Client'); await t.go('Projects')
  const r = await t.rowText('Telehealth Booking')
  const ev = await t.shot('03_Project_Workflow', 'Proposal_Sent_With_Response_Deadline.png')
  return { pass: deadline === plus(14) && /Proposal Sent/.test(r) && /Client must respond by/.test(r), actual: `Default deadline ${deadline}; client view "${r}"`, evidence: [ev] }
})

await tc('FT-07', 'Project workflow', 'Client approves the proposal before the deadline', 'Status Approved', async () => {
  await t.row('Telehealth Booking').getByRole('button', { name: 'Approve' }).click(); await page.waitForTimeout(200)
  const msg = await t.notice()
  const r = await t.rowText('Telehealth Booking')
  const ev = await t.shot('03_Project_Workflow', 'Project_Approval_By_Client.png')
  return { pass: msg === 'Proposal approved' && /Approved/.test(r), actual: `Message "${msg}"; "${r}"`, evidence: [ev] }
})

await tc('FT-08', 'Project workflow', 'Finance Officer records the initial payment; Project Manager confirms the project', 'Payment Recorded, then Confirmed with NOVA-007', async () => {
  await t.role('Finance Officer'); await t.go('Projects')
  await t.row('Telehealth Booking').getByRole('button', { name: 'Record payment' }).click()
  const d = t.dialog('Record initial payment')
  await d.getByLabel('Initial payment amount (RM)').fill('13200')
  await t.save(d)
  const paid = await t.rowText('Telehealth Booking')
  await t.role('Project Manager'); await t.go('Projects')
  await t.row('Telehealth Booking').getByRole('button', { name: 'Confirm project' }).click(); await page.waitForTimeout(200)
  const r = await t.rowText('Telehealth Booking')
  const ev = await t.shot('03_Project_Workflow', 'Project_Confirmed_NOVA_Reference.png')
  return { pass: /Payment Recorded/.test(paid) && /Confirmed/.test(r) && /Open NOVA-007/.test(r), actual: `After payment "${paid}"; after confirmation "${r}"`, evidence: [ev] }
})

await tc('FT-09', 'Employees and tasks', 'Project Manager assigns a task to an employee; the engineer completes it', 'Task assigned to Marcus Lee; Software Engineer changes it to In Progress and Done', async () => {
  await t.openProject('Telehealth Booking')
  await t.tab('Tasks')
  await page.getByRole('button', { name: 'Assign task' }).click()
  const d = t.dialog('Assign task')
  await d.getByLabel('Task title').fill('Build booking screens')
  await d.locator('select[name="assigneeId"]').selectOption('E-102')
  await d.getByLabel('Due date').fill(plus(30))
  await t.save(d)
  const assigned = await t.rowText('Build booking screens')
  await t.role('Software Engineer'); await t.go('Tasks')
  const status = page.getByLabel('Status for Build booking screens')
  await status.selectOption('In Progress'); await page.waitForTimeout(150)
  const mid = await status.inputValue()
  await status.selectOption('Done'); await page.waitForTimeout(150)
  const done = await status.inputValue()
  const ev = await t.shot('09_Project_Features', 'Task_Management_Engineer_View.png')
  return { pass: /Marcus Lee/.test(assigned) && mid === 'In Progress' && done === 'Done', actual: `Assigned "${assigned}"; status ${mid} → ${done}`, evidence: [ev] }
})

const meetingDate = plus(3)
await tc('FT-10', 'Meetings', 'Client schedules a meeting with participants and agenda', 'Meeting saved with organiser, project reference and agenda', async () => {
  await t.role('Client'); await t.go('Meetings')
  await page.getByRole('button', { name: 'Schedule meeting' }).click()
  const d = t.dialog('Schedule meeting')
  await d.getByLabel('Meeting title').fill('Telehealth kick-off')
  await d.locator('select[name="projectId"]').selectOption({ label: 'Telehealth Booking' })
  await d.getByLabel('Date').fill(meetingDate)
  await d.getByLabel('Time').fill('15:30')
  await d.getByLabel('Participants').fill('Hana Yusof, Sarah Mitchell, Marcus Lee')
  await d.getByLabel('Agenda').fill('Confirm scope; agree booking rules; plan testing')
  await t.shot('06_Meetings', 'Meeting_Scheduling_Form_Client.png')
  await t.save(d)
  const msg = await t.notice()
  const r = await t.rowText('Telehealth kick-off')
  const ev = await t.shot('06_Meetings', 'Meeting_Scheduled_By_Client.png')
  return { pass: msg === 'Meeting scheduled' && /Client \(Hana Yusof\)/.test(r) && /NOVA-007/.test(r) && /Confirm scope/.test(r), actual: `Message "${msg}"; "${r}"`, evidence: [ev] }
})

await tc('FT-11', 'Meetings', 'Meeting without an agenda is not saved', 'Agenda reported as required (empty) and rejected by the app (spaces only); no new row', async () => {
  const before = await page.locator('main tbody tr').count()
  await page.getByRole('button', { name: 'Schedule meeting' }).click()
  const d = t.dialog('Schedule meeting')
  await d.getByLabel('Meeting title').fill('Meeting with no agenda')
  await d.locator('select[name="projectId"]').selectOption({ label: 'Telehealth Booking' })
  await d.getByLabel('Date').fill(meetingDate)
  await d.getByLabel('Participants').fill('Hana Yusof')
  await t.save(d)
  const msg = await d.getByLabel('Agenda').evaluate(e => e.validationMessage)
  await d.getByLabel('Agenda').fill('   ')
  await t.save(d)
  const err = (await d.getByRole('alert').count()) ? clean(await d.getByRole('alert').innerText()) : '(none)'
  const ev = await t.shot('06_Meetings', 'Meeting_Without_Agenda_Rejected.png')
  await d.getByRole('button', { name: 'Cancel' }).click()
  const after = await page.locator('main tbody tr').count()
  return { pass: msg.length > 0 && /Enter the meeting agenda/.test(err) && before === after, actual: `Empty: "${msg}"; spaces: "${err}"; rows ${before}/${after}`, evidence: [ev] }
})

await tc('FT-12', 'Meetings', 'Project Manager records the outcomes', 'Outcomes shown beside the agenda; status Held', async () => {
  await t.role('Project Manager'); await t.go('Meetings')
  await t.row('Telehealth kick-off').getByRole('button', { name: 'Record outcomes' }).click()
  const d = t.dialog('Record meeting outcomes')
  await d.getByLabel('Outcomes or minutes').fill('Scope agreed; 30-minute slots; Marcus to prepare test cases')
  await t.save(d)
  const r = await t.rowText('Telehealth kick-off')
  const ev = await t.shot('06_Meetings', 'Meeting_Agenda_And_Outcomes.png')
  return { pass: /Scope agreed/.test(r) && /Held/.test(r) && /Confirm scope/.test(r), actual: `"${r}"`, evidence: [ev] }
})

async function submitChange(title, details) {
  await t.role('Client'); await t.go('Change Requests')
  await page.getByRole('button', { name: 'Submit change' }).click()
  const d = t.dialog('Submit change request')
  await d.locator('select[name="projectId"]').selectOption({ label: 'Telehealth Booking' })
  await d.getByLabel('Requested change').fill(title)
  await d.getByLabel('Reason and details').fill(details)
  await t.save(d)
}
async function evaluate(title, cost, days) {
  await t.role('Project Manager'); await t.go('Change Requests')
  await t.row(title).getByRole('button', { name: 'Evaluate' }).click()
  const d = t.dialog('Evaluate change impact')
  await d.getByLabel('Additional cost (RM), enter 0 if none').fill(String(cost))
  await d.getByLabel('Additional days').fill(String(days))
  await d.getByLabel('Employees required').fill('1')
  await t.save(d)
}
const dueOf = async () => { await t.openProject('Telehealth Booking'); const text = await t.main(); return { budget: (text.match(/Budget (RM [\d,]+)/) || [])[1], due: (text.match(/Target date (\d+ \w+ \d{4})/) || [])[1] } }

await tc('FT-13', 'Change requests', 'Zero-cost change is approved by the Project Manager (Rule R2)', 'Awaiting PM Approval (never Awaiting Client); client has no buttons; PM approval sets Approved; budget unchanged, date +2 days', async () => {
  await submitChange('Rename booking labels', 'Wording only, no extra work')
  await evaluate('Rename booking labels', 0, 2)
  const waiting = await t.rowText('Rename booking labels')
  await t.shot('04_Change_Requests', 'Zero_Cost_Change_Awaiting_PM.png')
  await t.role('Client'); await t.go('Change Requests')
  const clientButtons = await t.row('Rename booking labels').getByRole('button').count()
  const before = await dueOf()
  await t.role('Project Manager'); await t.go('Change Requests')
  await t.row('Rename booking labels').getByRole('button', { name: 'Approve (no extra cost)' }).click(); await page.waitForTimeout(200)
  const after = await t.rowText('Rename booking labels')
  const ev = await t.shot('04_Change_Requests', 'Zero_Cost_Change_Approved_By_PM.png')
  const project = await dueOf()
  return { pass: /Awaiting PM Approval/.test(waiting) && !/Awaiting Client/.test(waiting) && clientButtons === 0 && /Approved/.test(after) && /Decided by Project Manager/.test(after) && project.budget === before.budget && project.due !== before.due, actual: `Evaluated "${waiting}"; client buttons ${clientButtons}; after "${after}"; project budget ${before.budget} → ${project.budget}, date ${before.due} → ${project.due}`, evidence: [ev] }
})

await tc('FT-14', 'Change requests', 'Change with additional cost needs the client decision', 'Awaiting Client with work on hold; PM has no buttons; client approves; budget rises by RM 4,500', async () => {
  await submitChange('Add SMS reminders', 'Reminders one day before each consultation')
  await evaluate('Add SMS reminders', 4500, 5)
  const pmButtons = await t.row('Add SMS reminders').getByRole('button').count()
  await t.role('Client'); await t.go('Change Requests')
  const waiting = await t.rowText('Add SMS reminders')
  const ev = await t.shot('04_Change_Requests', 'Additional_Cost_Change_Awaiting_Client.png')
  await t.row('Add SMS reminders').getByRole('button', { name: 'Approve' }).click(); await page.waitForTimeout(200)
  const after = await t.rowText('Add SMS reminders')
  const ev2 = await t.shot('04_Change_Requests', 'Additional_Cost_Change_Approved_By_Client.png')
  const project = await dueOf()
  return { pass: pmButtons === 0 && /Awaiting Client/.test(waiting) && /work on hold/.test(waiting) && /Decided by Client/.test(after) && project.budget === 'RM 48,500', actual: `PM buttons ${pmButtons}; client view "${waiting}"; after "${after}"; project budget ${project.budget}`, evidence: [ev, ev2] }
})

await tc('FT-15', 'Finance', 'Final payment clears the project balance (approved cost includes the approved change)', 'Telehealth: approved cost RM 48,500, received RM 48,500, outstanding RM 0', async () => {
  await t.role('Finance Officer'); await t.go('Finance')
  await page.getByRole('button', { name: 'Record project payment' }).click()
  const d = t.dialog('Record project payment or expense')
  await d.locator('select[name="projectId"]').selectOption({ label: 'Telehealth Booking' })
  await d.locator('select[name="recordType"]').selectOption('Final Payment')
  await d.getByLabel('Amount (RM)').fill('35300')
  await d.getByLabel('Description').fill('Final payment for Telehealth Booking')
  await t.save(d)
  const r = await t.rowText('Telehealth Booking')
  const p101 = await t.rowText('Patient Portal Redesign')
  const panel = page.locator('section', { hasText: 'Project balances' }).first()
  const ev = await t.shot('08_Finance', 'Project_Balances_After_Final_Payment.png', panel)
  return { pass: /RM 48,500 RM 48,500 RM 0 RM 0/.test(r) && /RM 185,000 RM 42,000 RM 0 RM 143,000/.test(p101), actual: `Telehealth "${r}"; P-101 (paid invoice counted) "${p101}"`, evidence: [ev] }
})

await tc('FT-16', 'Project workflow', 'Project Manager completes the project; client accepts and gives feedback', 'Project Completed; feedback 5/5 recorded and shown in Reports', async () => {
  await t.role('Project Manager'); await t.openProject('Telehealth Booking')
  await page.getByRole('button', { name: 'Mark completed' }).click(); await page.waitForTimeout(200)
  const msg = await t.notice()
  await t.role('Client'); await t.openProject('Telehealth Booking')
  await t.tab('Feedback')
  await page.getByRole('button', { name: 'Accept and give feedback' }).click()
  const d = t.dialog('Accept project and give feedback')
  await d.locator('select[name="rating"]').selectOption('5')
  await d.getByLabel('Feedback').fill('Delivered as agreed and easy to use')
  await t.save(d)
  const fb = await t.main()
  const ev = await t.shot('03_Project_Workflow', 'Project_Completed_Client_Feedback.png')
  await t.go('Reports & Feedback')
  const report = await t.main()
  return { pass: msg === 'Project marked completed' && /5\/5/.test(fb) && /Delivered as agreed/.test(report), actual: `Completion "${msg}"; feedback shown: ${/5\/5/.test(fb)}; in report: ${/Delivered as agreed/.test(report)}`, evidence: [ev] }
})

await tc('FT-17', 'Proposal deadline', 'Expired seed proposal R-104 was cancelled automatically; cancelled requests are blocked', 'R-104 Cancelled with reason; no action buttons for any role; not offered for initial payment', async () => {
  await t.role('Administrator'); await t.go('Projects'); await t.tab('Project requests')
  const r = await t.rowText('Pharmacy Stock Alerts')
  const counts = []
  for (const role of ['Client', 'Finance Officer', 'Project Manager']) {
    await t.role(role)
    if (role === 'Client') await t.client('C-101')
    await t.go('Projects'); await t.tab('Project requests')
    counts.push(await t.row('Pharmacy Stock Alerts').getByRole('button').count())
  }
  const ev = await t.shot('03_Project_Workflow', 'Expired_Proposal_Cancelled_On_Load.png')
  await t.role('Finance Officer'); await t.go('Finance')
  const listed = await page.locator('section', { hasText: 'Approved proposals awaiting initial payment' }).first().locator('tr', { hasText: 'Pharmacy Stock Alerts' }).count()
  return { pass: /Cancelled/.test(r) && /cancelled automatically/.test(r) && counts.every(n => n === 0) && listed === 0, actual: `"${r}"; buttons per role ${counts.join('/')}; listed for payment ${listed}`, evidence: [ev] }
})

await tc('FT-18', 'Suppliers', 'Supplier registered with agreed rate and service charge, then approved', 'Rate RM 95 per hour, charge 2.5%, Pending Approval → Approved', async () => {
  await t.role('Administrator'); await t.go('Suppliers')
  await page.getByRole('button', { name: 'Register supplier' }).click()
  const d = t.dialog('Register supplier')
  await d.getByLabel('Supplier name').fill('Rapid QA Partners')
  await d.getByLabel('Category').fill('Software testing')
  await d.getByLabel('Contact person').fill('Ann Koh')
  await d.getByLabel('Email').fill('ann@rapidqa.example')
  await d.getByLabel('Service description').fill('Manual regression testing')
  await d.getByLabel('Agreed rate (RM)').fill('95')
  await d.getByLabel('Rate unit (for example hour, server-month)').fill('hour')
  await d.getByLabel('Service charge (%) agreed with this supplier').fill('2.5')
  await t.save(d)
  const pending = await t.rowText('Rapid QA Partners')
  await t.row('Rapid QA Partners').getByRole('button', { name: 'Approve' }).click(); await page.waitForTimeout(200)
  const approved = await t.rowText('Rapid QA Partners')
  const ev = await t.shot('07_Suppliers', 'Supplier_Pricing_And_Service_Charges.png')
  return { pass: /RM 95 per hour 2\.5% Pending Approval/.test(pending) && /Approved/.test(approved) && /RM 1,400 per server-month 5%/.test(await t.rowText('CloudHarbor')), actual: `Pending "${pending}"; approved "${approved}"`, evidence: [ev] }
})

await tc('FT-19', 'Suppliers', 'Monthly statement: quantity × agreed rate plus the supplier service charge', 'CloudHarbor: 7,800 subtotal, 5% = 390, payable 8,190; typed amount refused for a rated supplier', async () => {
  await t.role('Finance Officer'); await t.go('Finance')
  await page.getByRole('button', { name: 'Record supplier payment' }).click()
  const d = t.dialog('Record supplier payment')
  await d.locator('select[name="supplierId"]').selectOption('S-101')
  await d.getByLabel('Statement month').fill(SEED_MONTH)
  await d.getByLabel('Amount (RM): only for a supplier without an agreed rate').fill('999')
  await d.getByLabel('Approved service').fill('Load-test servers')
  await t.save(d)
  const refused = (await d.getByRole('alert').count()) ? clean(await d.getByRole('alert').innerText()) : '(none)'
  await d.getByLabel('Amount (RM): only for a supplier without an agreed rate').fill('')
  await d.getByLabel('Approved quantity (units at agreed rate)').fill('2')
  await t.save(d)
  await page.locator('.statement-filters select').selectOption('S-101')
  await page.locator('.statement-filters input[type=month]').fill(SEED_MONTH)
  await page.waitForTimeout(200)
  const panel = page.locator('section', { hasText: 'Supplier monthly statement' }).first()
  const text = clean(await panel.innerText())
  const ev = await t.shot('08_Finance', 'Supplier_Monthly_Statement.png', panel)
  return { pass: /quantity/.test(refused) && /2 × RM 1,400/.test(text) && /subtotal RM 7,800/.test(text) && /RM 390/.test(text) && /Amount payable RM 8,190/.test(text), actual: `Typed amount: "${refused}"; statement "${text.slice(text.indexOf('Date'))}"`, evidence: [ev] }
})

await tc('FT-20', 'Management', 'Management dashboard shows consistent financial figures, read-only', 'Menu Dashboard/Projects/Reports; received RM 122,500; outstanding RM 808,000; supplier payable RM 10,868; no action buttons; Reports agree', async () => {
  await t.role('Management')
  const menu = await t.menu()
  const text = await t.main()
  const buttons = (await page.locator('main button:not(.link-button)').allInnerTexts()).map(clean).filter(x => x && x !== '×')
  const ev = await t.shot('05_Management', 'Management_Dashboard.png')
  await t.go('Reports & Feedback')
  const report = await t.main()
  const reportEv = await t.shot('09_Project_Features', 'Business_Reporting.png')
  return {
    pass: menu.join('|') === 'Dashboard|Projects|Reports & Feedback' && /Total projects 7/.test(text) && /Client payments received RM 122,500/.test(text) && /Outstanding balances RM 808,000/.test(text) && /Supplier amounts payable RM 10,868/.test(text) && buttons.length === 0 && /Client payments received RM 122,500/.test(report) && /Outstanding balances RM 808,000/.test(report),
    actual: `Menu ${menu.join(', ')}; "${text.slice(text.indexOf('Total projects'), text.indexOf('Project finance'))}"; buttons ${buttons.length}; report "${report.slice(report.indexOf('Projects in report'), report.indexOf('Project status report'))}"`,
    evidence: [ev, reportEv],
  }
})

await tc('FT-21', 'Management', 'Management cannot change records in project pages', 'No action buttons in project tabs', async () => {
  await t.openProject('Patient Portal Redesign')
  const found = []
  for (const tab of ['Overview', 'Tasks', 'Nexus Timeline', 'Change Requests', 'Feedback']) { await t.tab(tab); found.push(...(await page.locator('main .panel button').allInnerTexts()).map(clean)) }
  return { pass: found.length === 0, actual: found.length ? found.join(', ') : 'No action buttons in any project tab' }
})

await tc('FT-22', 'Roles', 'Each of the seven roles sees the expected menu', 'Menus match the access table', async () => {
  const expected = {
    Administrator: 'Dashboard|Clients|Projects|Tasks|Employees|Suppliers|Finance|Change Requests|Meetings|Reports & Feedback',
    'Project Manager': 'Dashboard|Clients|Projects|Tasks|Employees|Suppliers|Finance|Change Requests|Meetings|Reports & Feedback',
    Client: 'Dashboard|Projects|Tasks|Change Requests|Meetings|Reports & Feedback',
    'Software Engineer': 'Dashboard|Projects|Tasks|Meetings',
    'Finance Officer': 'Dashboard|Projects|Finance|Reports & Feedback',
    Supplier: 'Dashboard|Projects|Suppliers|Meetings',
    Management: 'Dashboard|Projects|Reports & Feedback',
  }
  const wrong = []
  for (const [role, menu] of Object.entries(expected)) { await t.role(role); const got = (await t.menu()).join('|'); if (got !== menu) wrong.push(`${role}: ${got}`) }
  await t.role('Software Engineer'); await t.go('Projects')
  const seRequests = await page.locator('.tabs').getByRole('button', { name: 'Project requests' }).count()
  await t.role('Administrator'); await t.go('Clients')
  const admin = await page.getByRole('button', { name: 'Add client' }).count()
  return { pass: wrong.length === 0 && seRequests === 0 && admin === 1, actual: wrong.length ? wrong.join('; ') : `All 7 menus as expected; Software Engineer request tab ${seRequests}; Administrator Add client ${admin}` }
})

await tc('FT-23', 'Project features', 'Project Health Indicator and Nexus Timeline', 'P-101 On Track, P-102 At Risk, P-103 Delayed; timeline lists milestones and tasks by date', async () => {
  await t.go('Projects'); await t.tab('Confirmed projects')
  const a = await t.rowText('Patient Portal Redesign'), b = await t.rowText('Core Banking Dashboard'), c = await t.rowText('Fleet Operations Platform')
  const ev = await t.shot('09_Project_Features', 'Project_Health_Indicator.png')
  await page.getByRole('button', { name: 'Patient Portal Redesign', exact: true }).click()
  await t.tab('Nexus Timeline')
  const items = await page.locator('.timeline-list li').count()
  const ev2 = await t.shot('09_Project_Features', 'Nexus_Timeline.png')
  await t.tab('Change Requests')
  const impact = await t.rowText('Add multilingual patient intake')
  const ev3 = await t.shot('09_Project_Features', 'Change_Impact_Preview.png')
  return { pass: /On Track/.test(a) && /At Risk/.test(b) && /Delayed/.test(c) && items === 11 && /RM 18,500 · \+12 days · 2 employee/.test(impact), actual: `Health ${[a, b, c].map(x => x.match(/On Track|At Risk|Delayed/)?.[0]).join('/')}; timeline items ${items}; impact "${impact}"`, evidence: [ev, ev2, ev3] }
})

await tc('FT-24', 'Persistence', 'Data persists in LocalStorage after a reload', 'Bluewave, NOVA-007 Completed and the feedback remain', async () => {
  await page.reload(); await page.waitForTimeout(400)
  await t.role('Administrator'); await t.go('Projects'); await t.tab('Confirmed projects')
  const r = await t.rowText('Telehealth Booking')
  await t.go('Clients')
  const c = await page.locator('tr', { hasText: 'Bluewave' }).count()
  return { pass: /NOVA-007/.test(r) && /Completed/.test(r) && c === 1, actual: `"${r}"; Bluewave rows ${c}` }
})

await tc('FT-25', 'Reset', 'Reset restores the sample data', '5 clients, 6 projects, R-104 cancelled again, client account back to Meridian', async () => {
  await page.getByRole('button', { name: 'Reset sample data' }).click(); await page.waitForTimeout(300)
  await t.go('Clients'); const clients = await page.locator('main tbody tr').count()
  await t.go('Projects'); await t.tab('Project requests'); const r104 = await t.rowText('Pharmacy Stock Alerts')
  await t.tab('Confirmed projects'); const projects = await page.locator('main tbody tr').count()
  await t.role('Client'); const account = await page.getByLabel('Client account').inputValue()
  return { pass: clients === 5 && projects === 6 && /Cancelled/.test(r104) && account === 'C-101', actual: `clients ${clients}; projects ${projects}; R-104 ${/Cancelled/.test(r104) ? 'Cancelled' : r104}; client account ${account}` }
})
await page.context().close()

// =============== Controlled clock ===============
const c = tools(await newPage(async p => { await p.clock.install() }))
await tc('FT-26', 'Proposal deadline', 'Open proposal is cancelled automatically when its deadline passes while the app is open; approved proposal is protected', 'Before: Proposal Sent (deadline today). After +48 h: Cancelled, no buttons; R-103 stays Approved and payable', async () => {
  await c.role('Project Manager'); await c.go('Projects')
  await c.row('Patient Mobile Companion').getByRole('button', { name: 'Prepare proposal' }).click()
  const d = c.dialog('Prepare proposal')
  await d.getByLabel('Proposed cost (RM)').fill('80000')
  await d.getByLabel('Deliverables').fill('Mobile app and care plan view')
  await d.getByLabel('Client response deadline').fill(TODAY)
  await c.save(d)
  await c.role('Client'); await c.go('Projects')
  const before = await c.rowText('Patient Mobile Companion')
  await c.shot('03_Project_Workflow', 'Proposal_Before_Deadline.png')
  await c.page.clock.fastForward('48:00:00'); await c.page.waitForTimeout(500)
  const after = await c.rowText('Patient Mobile Companion')
  const buttons = await c.row('Patient Mobile Companion').getByRole('button').count()
  const r103 = await c.rowText('Referral Tracking System')
  const ev = await c.shot('03_Project_Workflow', 'Automatic_Proposal_Cancellation.png')
  await c.role('Finance Officer'); await c.go('Projects')
  const payable = await c.row('Referral Tracking System').getByRole('button', { name: 'Record payment' }).count()
  return { pass: /Proposal Sent/.test(before) && /Cancelled/.test(after) && /cancelled automatically/.test(after) && buttons === 0 && /Approved/.test(r103) && payable === 1, actual: `Before "${before}"; after +48 h "${after}"; buttons ${buttons}; R-103 "${r103.match(/Approved|Cancelled/)?.[0]}", Record payment available ${payable}`, evidence: [ev] }
})
await c.page.context().close()

// =============== Data saved by the original version ===============
const { seedData: oldSeed } = await import(pathToFileURL(oldSeedPath).href)
const old = oldSeed()
old.projects.unshift({ ...old.projects[0], id: 'P-107', code: 'NOVA-007', name: 'Saved Before Upgrade', requestId: 'R-105' })
const m = tools(await newPage(async (p, ctx) => {
  await ctx.addInitScript(([data]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('novatech-nexus-data-v1', data); localStorage.setItem('novatech-nexus-role-v1', 'Administrator'); sessionStorage.setItem('seeded', '1') } }, [JSON.stringify(old)])
}))
await tc('FT-27', 'Migration', 'Data saved by the original version loads safely', 'NOVA-007 kept; R-102 still open with a new deadline; supplier terms added; meetings load; no errors', async () => {
  await m.go('Projects')
  const r102 = await m.rowText('Clinic Analytics Portal')
  await m.tab('Confirmed projects')
  const kept = await m.page.locator('tr', { hasText: 'NOVA-007' }).count()
  await m.go('Suppliers'); const s101 = await m.rowText('CloudHarbor')
  await m.go('Meetings'); const meetings = await m.page.locator('main tbody tr').count()
  return { pass: kept === 1 && /Proposal Sent/.test(r102) && /Client must respond by/.test(r102) && /RM 1,400 per server-month/.test(s101) && meetings === 3, actual: `NOVA-007 ${kept}; R-102 "${r102.slice(r102.indexOf('Proposal Sent'))}"; S-101 rate shown ${/RM 1,400/.test(s101)}; meetings ${meetings}` }
})
await m.page.context().close()

await tc('FT-28', 'Browser console', 'No console errors or failed requests during the whole run', '0 console errors, 0 HTTP errors (favicon served)', async () => {
  return { pass: consoleErrors.length === 0 && failedRequests.length === 0, actual: `console errors ${consoleErrors.length}${consoleErrors.length ? ': ' + consoleErrors.join(' | ') : ''}; failed requests ${failedRequests.length}${failedRequests.length ? ': ' + failedRequests.join(' | ') : ''}` }
})
await browser.close()

const counts = results.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {})
const report = { label: LABEL, base: BASE, browser: `Microsoft Edge ${browserVersion}, headless, via playwright-core`, started: started.toISOString(), finished: new Date().toISOString(), counts, consoleErrors, failedRequests, results }
fs.writeFileSync(path.join(resultsDir, `browser_results_${LABEL}.json`), JSON.stringify(report, null, 2))
console.log(JSON.stringify(counts))
