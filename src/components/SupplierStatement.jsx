import { byId, formatDate, money } from '../lib/project.js'
import { supplierStatement } from '../lib/workflow.js'
import { DataTable } from './SimpleUI.jsx'

// Monthly statement with the calculation shown: approved services at the agreed rate, then the agreed service charge.
export default function SupplierStatement({ db, supplierId, month }) {
  const supplier = byId(db.suppliers, supplierId)
  const statement = supplierStatement(db, supplierId, month)
  return <>
    <DataTable rows={statement.items} empty="No supplier services recorded for this month." columns={[
      { key: 'date', label: 'Date', render: row => formatDate(row.date) },
      { key: 'description', label: 'Approved service' },
      { key: 'calculation', label: 'Calculation', render: row => row.quantity ? `${row.quantity} × ${money(row.unitRate)}` : 'Amount entered directly' },
      { key: 'amount', label: 'Amount', render: row => money(row.amount) },
    ]} />
    {statement.items.length > 0 && <dl className="statement-calculation" aria-label="Statement calculation">
      <div><dt>Approved services subtotal</dt><dd>{money(statement.subtotal)}</dd></div>
      <div><dt>Service charge ({statement.serviceChargeRate}% per {supplier?.name || 'supplier'} agreement, demonstration value)</dt><dd>{money(statement.serviceCharge)}</dd></div>
      <div className="statement-total"><dt>Amount payable</dt><dd>{money(statement.total)}</dd></div>
    </dl>}
  </>
}
