# NovaTech Nexus

A simple, local throw-away prototype for the Systems Development Methods assignment. It follows the client, project, employee, supplier, finance, change, meeting, reporting and feedback processes described in Part 1 Project Planning. The interface uses ordinary tables and forms so the workflow is easy to demonstrate and explain.

## Run

```powershell
& 'C:\Program Files\nodejs\npm.cmd' install
& 'C:\Program Files\nodejs\npm.cmd' run dev
```

Open the local URL shown by Vite. On PowerShell installations that allow the `npm` command directly, `npm run dev` also works.

## Verify

```powershell
& 'C:\Program Files\nodejs\npm.cmd' run verify
& 'C:\Program Files\nodejs\npm.cmd' run build
```

`verify` exercises the full request-to-feedback workflow, supplier approval and statement totals, and server-renders the role views, pages and forms. The prototype is still intended for a visual browser check.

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

Supplier demonstration: switch to **Supplier** to register, **Administrator** or **Project Manager** to approve, and **Finance Officer** to record a supplier payment. The monthly statement shows its entries and total.

## Source structure

- `src/SimpleApp.jsx`: navigation, role switch, LocalStorage state and form actions.
- `src/data/seed.js`: sample records for all modules.
- `src/lib/project.js`: dates, currency, progress and project health rules.
- `src/lib/workflow.js`: request, proposal, payment, task, change, completion, feedback and supplier transitions.
- `src/pages/SimpleDashboard.jsx` and `src/pages/SimpleViews.jsx`: dashboard and module screens.
- `src/components/SimpleUI.jsx` and `src/components/SimpleForm.jsx`: shared table, button, status and form elements.
- `src/simple.css`: basic white-and-blue layout.

The role switch is for demonstration, not secure authentication. Data is stored only in this browser's LocalStorage and can be reset from the sidebar. Payments are recorded as sample entries; no real payment service or banking transaction is used. There is no backend, payroll or predictive AI.
