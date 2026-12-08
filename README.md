# NovaTech Nexus

A simple, local throw-away prototype for the Systems Development Methods assignment. It follows the client, project, employee, supplier, finance, change, meeting, reporting and feedback processes described in Part 1 Project Planning. The interface uses ordinary tables and forms so the workflow is easy to demonstrate and explain.

## Run

```powershell
& 'C:\Program Files\nodejs\npm.cmd' install
& 'C:\Program Files\nodejs\npm.cmd' run dev
```

Open the local URL shown by Vite. On PowerShell installations that allow the `npm` command directly, `npm run dev` also works.

## Test and verify

```powershell
& 'C:\Program Files\nodejs\npm.cmd' test
& 'C:\Program Files\nodejs\npm.cmd' run verify
& 'C:\Program Files\nodejs\npm.cmd' run build
```

- `npm test` runs the unit tests in `tests/` (business rules, finance definitions, roles and data migration) with `node:test`.
- `verify` exercises the full request-to-feedback workflow, supplier approval and statement totals, and server-renders all seven roles, pages and forms.
- `tests/browser/` holds the Playwright scripts used for browser testing in Microsoft Edge. They need `playwright-core`, which is not a project dependency: install it in a separate folder, copy the script there and run, for example, `node lifecycle.browser.mjs <evidenceFolder> <url> <originalSeed.js> <label>`. The original seed for the migration test can be extracted with `git show 2ec4c33:src/data/seed.js`.

## Demonstration walkthrough

1. Switch to **Client** and submit a request under **Projects → Project requests**.
2. Switch to **Project Manager** and prepare a proposal.
3. Switch to **Client** and approve the proposal.
4. Switch to **Finance Officer** and record the initial payment.
5. Switch to **Project Manager** and confirm the project. A `NOVA-###` reference is generated.
6. Assign a task to an employee under the project. Switch to **Software Engineer** to update assigned task progress.
7. Submit a change request. The project manager enters cost, days and employees in the impact preview; the client approves or rejects it.
8. Complete the project's tasks and milestones, then mark it completed as Project Manager.
9. Switch to **Client**, open the completed project, and submit acceptance and feedback.

Enhanced rules (December 2026):

- **Client registration**: *Register as client* in the sidebar creates a client record (company, contact person, email, contact number). Required fields, email format and duplicate emails are checked. The demo then switches to the **Client** role for that company; the *Client account* selector in the header switches between clients.
- **Proposal deadline**: each proposal has a client response deadline (default 14 days). A proposal still awaiting the client after that date is cancelled automatically (checked on load and every minute); cancelled requests cannot be paid or confirmed.
- **Change requests (Rule R2)**: a change with RM 0 additional cost is decided by the Project Manager; a change with extra cost needs the client's approval. An approved change adds its cost to the project's approved cost and its days to the target date.
- **Meetings**: the Project Manager or the Client schedules meetings with participants and an agenda; outcomes are recorded afterwards.
- **Suppliers**: each supplier has an agreed rate and a service charge from its own agreement (demonstration values). The monthly statement shows quantity × rate, subtotal, service charge and amount payable.
- **Finance definitions** (Finance, Reports and Management): received = initial and final payments plus invoices marked Paid; outstanding = approved cost (including approved changes) − received.
- **Management** role: read-only dashboard of projects, payments, supplier amounts and staff allocation.

Supplier demonstration: switch to **Supplier** to register, **Administrator** or **Project Manager** to approve, and **Finance Officer** to record a supplier payment. The monthly statement shows its entries and total.

## Source structure

- `src/SimpleApp.jsx`: navigation, role switch, LocalStorage state and form actions.
- `src/data/seed.js`: sample records for all modules.
- `src/lib/project.js`: dates, currency, progress and project health rules.
- `src/lib/workflow.js`: request, proposal (deadline), payment, task, change, completion, feedback, client registration, meeting and supplier transitions.
- `src/lib/finance.js`: shared financial definitions and supplier payables.
- `src/lib/access.js`: pages available to each role.
- `src/lib/storage.js`: LocalStorage keys and migration of data saved by earlier versions.
- `src/pages/ManagementDashboard.jsx` and `src/components/SupplierStatement.jsx`: Management dashboard and supplier statement.
- `src/pages/SimpleDashboard.jsx` and `src/pages/SimpleViews.jsx`: dashboard and module screens.
- `src/components/SimpleUI.jsx` and `src/components/SimpleForm.jsx`: shared table, button, status and form elements.
- `src/simple.css`: basic white-and-blue layout.

The role switch and client registration are for demonstration only: there are no passwords, logins or server accounts, and anyone using the browser can switch role or client account. Data is stored only in this browser's LocalStorage and can be reset from the sidebar. Payments are recorded as sample entries; no real payment service or banking transaction is used. There is no backend, payroll or predictive AI.
