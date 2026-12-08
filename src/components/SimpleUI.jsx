export function Button({ children, onClick, type = 'button', secondary = false, disabled = false }) {
  return <button className={`button ${secondary ? 'button-secondary' : ''}`} type={type} onClick={onClick} disabled={disabled}>{children}</button>
}

export function Status({ children }) {
  const value = String(children || '')
  const tone = ['Approved', 'Completed', 'Confirmed', 'Done', 'On Track', 'Paid', 'Recorded', 'Active', 'Held'].includes(value) ? 'good'
    : ['Delayed', 'Rejected', 'Cancelled', 'Overdue'].includes(value) ? 'bad'
      : ['At Risk', 'Pending Approval', 'Pending Evaluation', 'Awaiting Client', 'Awaiting PM Approval', 'Submitted', 'Proposal Sent', 'Payment Recorded'].includes(value) ? 'warn' : 'plain'
  return <span className={`status status-${tone}`}>{value}</span>
}

export function PageTitle({ title, description, action }) {
  return <div className="page-title"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>
}

export function Panel({ title, action, children }) {
  return <section className="panel"><div className="panel-header"><h2>{title}</h2>{action}</div>{children}</section>
}

export function DataTable({ columns, rows, empty = 'No records yet.' }) {
  if (!rows.length) return <p className="empty-message">{empty}</p>
  return <div className="table-scroll"><table><thead><tr>{columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id}>{columns.map(column => <td key={column.key}>{column.render ? column.render(row) : row[column.key] ?? '—'}</td>)}</tr>)}</tbody></table></div>
}

export function FormField({ label, name, type = 'text', children, required = true, defaultValue, min, max, step, placeholder }) {
  return <label className="form-field"><span>{label}</span>{children ? <select name={name} required={required} defaultValue={defaultValue ?? ''}>{children}</select> : type === 'textarea' ? <textarea name={name} required={required} defaultValue={defaultValue} rows="3" placeholder={placeholder} /> : <input name={name} type={type} required={required} defaultValue={defaultValue} min={min} max={max} step={step} placeholder={placeholder} />}</label>
}
