import { Button, FormField } from './SimpleUI.jsx'
import { addDays, byId, money, projectName, today } from '../lib/project.js'
import { PROPOSAL_RESPONSE_DAYS } from '../lib/workflow.js'

const titles = {
  request: 'Submit project request', proposal: 'Prepare proposal', initialPayment: 'Record initial payment',
  client: 'Add client', employee: 'Add employee', supplier: 'Register supplier', supplierPayment: 'Record supplier payment',
  task: 'Assign task', milestone: 'Add milestone', change: 'Submit change request', impact: 'Evaluate change impact',
  register: 'Register as client', minutes: 'Record meeting outcomes',
  meeting: 'Schedule meeting', feedback: 'Accept project and give feedback', finalPayment: 'Record project payment or expense', issue: 'Report issue',
}

export default function SimpleForm({ modal, db, projects, error, onClose, onSave }) {
  const type = modal.type
  const projectOptions = <><option value="">Choose a project</option>{projects.filter(project => project.status === 'Active').map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</>
  const request = byId(db.requests, modal.id)
  const project = byId(db.projects, modal.id)
  const change = byId(db.changes, modal.id)
  const meeting = byId(db.meetings, modal.id)

  function submit(event) {
    event.preventDefault()
    onSave(modal, Object.fromEntries(new FormData(event.currentTarget)))
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={titles[type]}>
      <div className="modal-header"><h2>{titles[type]}</h2><button className="close-button" onClick={onClose} aria-label="Close">×</button></div>
      <form onSubmit={submit}>
        <div className="form-body">
          {error && <p className="form-error" role="alert">{error}</p>}
          {type === 'request' && <>
            <FormField label="Project title" name="title" />
            <FormField label="Requirements and objectives" name="requirements" type="textarea" />
            <div className="form-row"><FormField label="Estimated budget (RM)" name="estimatedBudget" type="number" min="1" /><FormField label="Expected completion" name="expectedDate" type="date" min={today()} /></div>
          </>}
          {type === 'proposal' && <>
            <p className="form-context">Request: {request?.title}</p>
            <div className="form-row"><FormField label="Proposed cost (RM)" name="cost" type="number" min="1" /><FormField label="Target completion" name="dueDate" type="date" min={today()} defaultValue={request?.expectedDate} /></div>
            <FormField label="Deliverables" name="deliverables" type="textarea" />
            <FormField label="Terms" name="terms" type="textarea" defaultValue="Initial payment required before project confirmation." />
            <FormField label="Client response deadline" name="responseDeadline" type="date" min={today()} defaultValue={addDays(today(), PROPOSAL_RESPONSE_DAYS)} />
            <p className="form-context">If the client has not approved or rejected the proposal by this date, the system cancels it automatically.</p>
          </>}
          {type === 'initialPayment' && <><p className="form-context">Approved proposal: {request?.title} · RM {request?.proposal?.cost?.toLocaleString()}</p><FormField label="Initial payment amount (RM)" name="amount" type="number" min="1" max={request?.proposal?.cost} /></>}
          {type === 'register' && <><p className="form-context">Create a client record for a new company. This is a demonstration: no password or login account is created, and the record is stored only in this browser.</p><FormField label="Company name" name="name" /><div className="form-row"><FormField label="Contact person" name="contact" /><FormField label="Industry (optional)" name="industry" required={false} /></div><div className="form-row"><FormField label="Email" name="email" type="email" /><FormField label="Contact number" name="phone" type="tel" /></div></>}
          {type === 'client' && <><FormField label="Company name" name="name" /><div className="form-row"><FormField label="Industry" name="industry" /><FormField label="Contact person" name="contact" /></div><div className="form-row"><FormField label="Email" name="email" type="email" /><FormField label="Phone" name="phone" /></div></>}
          {type === 'employee' && <><FormField label="Employee name" name="name" /><div className="form-row"><FormField label="Job role" name="role" /><FormField label="Department" name="department" /></div><FormField label="Skills" name="skills" /><div className="form-row"><FormField label="Availability" name="availability"><option>Available</option><option>Limited</option><option>Unavailable</option></FormField><FormField label="Allocation (%)" name="allocation" type="number" min="0" max="100" defaultValue="0" /></div><FormField label="Email" name="email" type="email" /></>}
          {type === 'supplier' && <><div className="form-row"><FormField label="Supplier name" name="name" /><FormField label="Category" name="category" /></div><div className="form-row"><FormField label="Contact person" name="contact" defaultValue="Ethan Price" /><FormField label="Email" name="email" type="email" /></div><FormField label="Service description" name="serviceDescription" /><div className="form-row"><FormField label="Agreed rate (RM)" name="rateAmount" type="number" min="0.01" step="0.01" /><FormField label="Rate unit (for example hour, server-month)" name="rateUnit" /></div><FormField label="Service charge (%) agreed with this supplier" name="serviceChargeRate" type="number" min="0" max="100" step="0.1" defaultValue="0" /><p className="form-context">The service charge is a term of each supplier's partnership agreement. No standard percentage is assumed. New suppliers are submitted for approval.</p></>}
          {type === 'supplierPayment' && <><FormField label="Supplier" name="supplierId"><option value="">Choose supplier</option>{db.suppliers.filter(supplier => supplier.status === 'Approved').map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.name}{supplier.rateAmount ? ` · ${money(supplier.rateAmount)} per ${supplier.rateUnit}` : ' · no agreed rate'}</option>)}</FormField><div className="form-row"><FormField label="Statement month" name="month" type="month" defaultValue={today().slice(0, 7)} /><FormField label="Approved quantity (units at agreed rate)" name="quantity" type="number" min="0.01" step="0.01" required={false} /></div><FormField label="Amount (RM): only for a supplier without an agreed rate" name="amount" type="number" min="1" step="0.01" required={false} /><FormField label="Approved service" name="description" /><p className="form-context">Amount = approved quantity × the supplier's agreed rate. The service charge in the supplier's agreement is added on the monthly statement.</p></>}
          {type === 'task' && <><FormField label="Task title" name="title" /><FormField label="Project" name="projectId" defaultValue={modal.projectId}>{projectOptions}</FormField><div className="form-row"><FormField label="Employee" name="assigneeId"><option value="">Choose employee</option>{db.employees.filter(employee => employee.availability !== 'Unavailable').map(employee => <option key={employee.id} value={employee.id}>{employee.name} · {employee.availability || 'Available'}</option>)}</FormField><FormField label="Due date" name="dueDate" type="date" /></div><FormField label="Priority" name="priority"><option>Medium</option><option>Low</option><option>High</option></FormField></>}
          {type === 'milestone' && <><FormField label="Milestone name" name="title" /><FormField label="Due date" name="dueDate" type="date" /><p className="form-context">Project: {project?.name}</p></>}
          {type === 'issue' && <><p className="form-context">Project: {project?.name}</p><FormField label="Issue summary" name="title" /></>}
          {type === 'change' && <><FormField label="Project" name="projectId" defaultValue={modal.projectId}>{projectOptions}</FormField><FormField label="Requested change" name="title" /><FormField label="Reason and details" name="description" type="textarea" /></>}
          {type === 'impact' && <><p className="form-context">Change: {change?.title}</p><FormField label="Additional cost (RM), enter 0 if none" name="estimatedCost" type="number" min="0" /><div className="form-row"><FormField label="Additional days" name="additionalDays" type="number" min="0" /><FormField label="Employees required" name="resources" type="number" min="1" /></div><p className="form-context">Cost above RM 0: the client must approve before extra work begins. Cost of RM 0: the Project Manager decides without client payment approval (Rule R2).</p></>}
          {type === 'meeting' && <><FormField label="Meeting title" name="title" /><FormField label="Project" name="projectId">{projectOptions}</FormField><div className="form-row"><FormField label="Date" name="date" type="date" min={today()} /><FormField label="Time" name="time" type="time" defaultValue="10:00" /></div><FormField label="Participants" name="attendees" /><FormField label="Agenda" name="agenda" type="textarea" /></>}
          {type === 'minutes' && <><p className="form-context">{meeting?.title} · {projectName(db, meeting?.projectId)}<br />Agenda: {meeting?.agenda || 'Not recorded'}</p><FormField label="Outcomes or minutes" name="outcomes" type="textarea" defaultValue={meeting?.outcomes} /></>}
          {type === 'feedback' && <><p className="form-context">Completed project: {project?.name}</p><FormField label="Rating" name="rating"><option value="">Choose rating</option>{[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value} / 5</option>)}</FormField><FormField label="Feedback" name="comment" type="textarea" /></>}
          {type === 'finalPayment' && <><FormField label="Project" name="projectId"><option value="">Choose project</option>{projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</FormField><div className="form-row"><FormField label="Record type" name="recordType"><option>Final Payment</option><option>Expense</option></FormField><FormField label="Amount (RM)" name="amount" type="number" min="1" /></div><FormField label="Description" name="description" /></>}
        </div>
        <div className="modal-actions"><Button secondary onClick={onClose}>Cancel</Button><Button type="submit">Save</Button></div>
      </form>
    </div>
  </div>
}
