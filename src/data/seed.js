const date = (offset) => {
  const value = new Date()
  value.setDate(value.getDate() + offset)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

export const roles = ['Administrator', 'Project Manager', 'Client', 'Software Engineer', 'Finance Officer', 'Supplier', 'Management']
export const rolePeople = { Administrator: ['Alex Morgan', 'AM'], 'Project Manager': ['Sarah Mitchell', 'SM'], Client: ['Olivia Tan', 'OT'], 'Software Engineer': ['Marcus Lee', 'ML'], 'Finance Officer': ['Emma Wilson', 'EW'], Supplier: ['Ethan Price', 'EP'], Management: ['Helen Carter', 'HC'] }

export const seedData = () => ({
  clients: [
    { id: 'C-101', name: 'Meridian Health Group', industry: 'Healthcare', contact: 'Olivia Tan', email: 'olivia@meridian.example', phone: '+65 6123 4800', status: 'Active' },
    { id: 'C-102', name: 'Atlas Financial', industry: 'Financial services', contact: 'Daniel Wong', email: 'daniel@atlas.example', phone: '+65 6123 4821', status: 'Active' },
    { id: 'C-103', name: 'Northstar Logistics', industry: 'Logistics', contact: 'Aisha Rahman', email: 'aisha@northstar.example', phone: '+65 6123 4845', status: 'Active' },
    { id: 'C-104', name: 'Crestview Education', industry: 'Education', contact: 'Wei Chen', email: 'wei@crestview.example', phone: '+65 6123 4862', status: 'Active' },
    { id: 'C-105', name: 'Horizon Retail Co.', industry: 'Retail', contact: 'Sophia Lim', email: 'sophia@horizon.example', phone: '+65 6123 4888', status: 'Prospect' },
  ],
  employees: [
    { id: 'E-101', name: 'Sarah Mitchell', role: 'Project Manager', department: 'Delivery', email: 'sarah@novatech.example', allocation: 82, skills: 'Planning, client communication', availability: 'Available' },
    { id: 'E-102', name: 'Marcus Lee', role: 'Software Engineer', department: 'Engineering', email: 'marcus@novatech.example', allocation: 74, skills: 'React, API integration', availability: 'Available' },
    { id: 'E-103', name: 'Priya Nair', role: 'UI/UX Designer', department: 'Design', email: 'priya@novatech.example', allocation: 68, skills: 'Interface design, research', availability: 'Available' },
    { id: 'E-104', name: 'James Carter', role: 'Software Engineer', department: 'Engineering', email: 'james@novatech.example', allocation: 91, skills: 'Backend development, databases', availability: 'Limited' },
    { id: 'E-105', name: 'Mei Lin', role: 'QA Engineer', department: 'Quality', email: 'mei@novatech.example', allocation: 56, skills: 'Testing, accessibility', availability: 'Available' },
    { id: 'E-106', name: 'Amir Hassan', role: 'Business Analyst', department: 'Strategy', email: 'amir@novatech.example', allocation: 61, skills: 'Requirements, documentation', availability: 'Available' },
  ],
  suppliers: [
    { id: 'S-101', name: 'CloudHarbor Systems', category: 'Cloud infrastructure', contact: 'Ethan Price', email: 'ethan@cloudharbor.example', serviceDescription: 'Managed cloud server hosting', rateAmount: 1400, rateUnit: 'server-month', serviceChargeRate: 5, status: 'Approved' },
    { id: 'S-102', name: 'PixelForge Studio', category: 'Design services', contact: 'Nina Das', email: 'nina@pixelforge.example', serviceDescription: 'UI design support', rateAmount: 130, rateUnit: 'hour', serviceChargeRate: 3, status: 'Approved' },
    { id: 'S-103', name: 'SecureStack Labs', category: 'Security testing', contact: 'Lucas Reed', email: 'lucas@securestack.example', serviceDescription: 'Penetration testing', rateAmount: 1950, rateUnit: 'test day', serviceChargeRate: 4, status: 'Pending Approval' },
  ],
  requests: [
    { id: 'R-101', clientId: 'C-101', title: 'Patient Mobile Companion', requirements: 'Mobile access to appointments and care plans.', estimatedBudget: 85000, expectedDate: date(90), status: 'Submitted', proposal: null, initialPayment: 0, projectId: null },
    { id: 'R-102', clientId: 'C-101', title: 'Clinic Analytics Portal', requirements: 'Operational reports for clinic managers.', estimatedBudget: 65000, expectedDate: date(75), status: 'Proposal Sent', proposal: { cost: 62000, dueDate: date(75), deliverables: 'Dashboard, reports and user guide', terms: 'Initial payment required before confirmation.', sentOn: date(-4), responseDeadline: date(10) }, initialPayment: 0, projectId: null },
    { id: 'R-103', clientId: 'C-101', title: 'Referral Tracking System', requirements: 'Track referrals between partner clinics.', estimatedBudget: 54000, expectedDate: date(65), status: 'Approved', proposal: { cost: 52000, dueDate: date(65), deliverables: 'Referral register and status reports', terms: 'Initial payment required before confirmation.', sentOn: date(-17), responseDeadline: date(-3) }, decidedOn: date(-9), initialPayment: 0, projectId: null },
    // Demonstration record: the client did not answer before the deadline, so the app cancels it automatically on load.
    { id: 'R-104', clientId: 'C-101', title: 'Pharmacy Stock Alerts', requirements: 'Low-stock alerts for clinic pharmacies.', estimatedBudget: 30000, expectedDate: date(60), status: 'Proposal Sent', proposal: { cost: 28000, dueDate: date(60), deliverables: 'Alert service and admin screen', terms: 'Initial payment required before confirmation.', sentOn: date(-16), responseDeadline: date(-2) }, initialPayment: 0, projectId: null },
  ],
  projects: [
    { id: 'P-101', name: 'Patient Portal Redesign', code: 'NOVA-001', clientId: 'C-101', managerId: 'E-101', description: 'A modern digital care experience for patients and clinicians.', startDate: date(-70), dueDate: date(24), budget: 185000, spent: 112400, status: 'Active', openIssues: 0 },
    { id: 'P-102', name: 'Core Banking Dashboard', code: 'NOVA-002', clientId: 'C-102', managerId: 'E-101', description: 'Unified operational analytics for banking teams.', startDate: date(-95), dueDate: date(17), budget: 240000, spent: 168500, status: 'Active', openIssues: 1 },
    { id: 'P-103', name: 'Fleet Operations Platform', code: 'NOVA-003', clientId: 'C-103', managerId: 'E-101', description: 'Real-time fleet management and dispatch workflows.', startDate: date(-120), dueDate: date(-8), budget: 156000, spent: 149800, status: 'Active', openIssues: 3 },
    { id: 'P-104', name: 'Learning Management Suite', code: 'NOVA-004', clientId: 'C-104', managerId: 'E-101', description: 'Flexible course delivery and student administration.', startDate: date(-190), dueDate: date(-20), budget: 128000, spent: 119200, status: 'Completed', openIssues: 0 },
    { id: 'P-105', name: 'Commerce Experience Refresh', code: 'NOVA-005', clientId: 'C-105', managerId: 'E-101', description: 'Customer-facing storefront and conversion improvements.', startDate: date(-12), dueDate: date(65), budget: 98000, spent: 12600, status: 'Active', openIssues: 0 },
    { id: 'P-106', name: 'Care Coordination Pilot', code: 'NOVA-006', clientId: 'C-101', managerId: 'E-101', description: 'A completed pilot awaiting client acceptance.', startDate: date(-90), dueDate: date(-5), budget: 75000, spent: 72000, status: 'Completed', openIssues: 0, clientAccepted: false },
  ],
  tasks: [
    { id: 'T-101', projectId: 'P-101', title: 'Finalize patient onboarding flow', assigneeId: 'E-103', dueDate: date(2), status: 'In Progress', priority: 'High' },
    { id: 'T-102', projectId: 'P-101', title: 'Integrate appointment API', assigneeId: 'E-102', dueDate: date(6), status: 'In Progress', priority: 'High' },
    { id: 'T-103', projectId: 'P-101', title: 'Complete accessibility review', assigneeId: 'E-105', dueDate: date(12), status: 'To Do', priority: 'Medium' },
    { id: 'T-104', projectId: 'P-101', title: 'Approve design system', assigneeId: 'E-103', dueDate: date(-14), status: 'Done', priority: 'Medium' },
    { id: 'T-105', projectId: 'P-101', title: 'Define security requirements', assigneeId: 'E-106', dueDate: date(-30), status: 'Done', priority: 'High' },
    { id: 'T-106', projectId: 'P-102', title: 'Build transaction insights view', assigneeId: 'E-102', dueDate: date(4), status: 'In Progress', priority: 'High' },
    { id: 'T-107', projectId: 'P-102', title: 'Resolve data mapping issues', assigneeId: 'E-104', dueDate: date(-2), status: 'To Do', priority: 'Critical' },
    { id: 'T-108', projectId: 'P-102', title: 'Validate reporting requirements', assigneeId: 'E-106', dueDate: date(-7), status: 'Done', priority: 'Medium' },
    { id: 'T-109', projectId: 'P-103', title: 'Complete route optimization', assigneeId: 'E-104', dueDate: date(-5), status: 'In Progress', priority: 'Critical' },
    { id: 'T-110', projectId: 'P-103', title: 'Run dispatch integration tests', assigneeId: 'E-105', dueDate: date(-1), status: 'To Do', priority: 'High' },
    { id: 'T-111', projectId: 'P-103', title: 'Ship driver mobile prototype', assigneeId: 'E-102', dueDate: date(-25), status: 'Done', priority: 'High' },
    { id: 'T-112', projectId: 'P-104', title: 'Complete production handover', assigneeId: 'E-105', dueDate: date(-22), status: 'Done', priority: 'Medium' },
    { id: 'T-113', projectId: 'P-104', title: 'Publish admin guide', assigneeId: 'E-106', dueDate: date(-24), status: 'Done', priority: 'Low' },
    { id: 'T-114', projectId: 'P-105', title: 'Interview retail stakeholders', assigneeId: 'E-106', dueDate: date(5), status: 'To Do', priority: 'Medium' },
    { id: 'T-115', projectId: 'P-105', title: 'Create storefront wireframes', assigneeId: 'E-103', dueDate: date(11), status: 'To Do', priority: 'Medium' },
    { id: 'T-116', projectId: 'P-106', title: 'Deliver pilot handover', assigneeId: 'E-102', dueDate: date(-8), status: 'Done', priority: 'Medium' },
  ],
  milestones: [
    { id: 'M-101', projectId: 'P-101', title: 'Discovery & planning', dueDate: date(-35), completed: true },
    { id: 'M-102', projectId: 'P-101', title: 'Design approval', dueDate: date(-10), completed: true },
    { id: 'M-103', projectId: 'P-101', title: 'Beta release', dueDate: date(13), completed: false },
    { id: 'M-104', projectId: 'P-101', title: 'Go live', dueDate: date(24), completed: false },
    { id: 'M-105', projectId: 'P-102', title: 'Requirements sign-off', dueDate: date(-45), completed: true },
    { id: 'M-106', projectId: 'P-102', title: 'Integration complete', dueDate: date(6), completed: false },
    { id: 'M-107', projectId: 'P-102', title: 'Release', dueDate: date(17), completed: false },
    { id: 'M-108', projectId: 'P-103', title: 'Platform build', dueDate: date(-18), completed: true },
    { id: 'M-109', projectId: 'P-103', title: 'System testing', dueDate: date(-4), completed: false },
    { id: 'M-110', projectId: 'P-104', title: 'Handover', dueDate: date(-22), completed: true },
    { id: 'M-111', projectId: 'P-105', title: 'Discovery', dueDate: date(15), completed: false },
    { id: 'M-112', projectId: 'P-105', title: 'Design approval', dueDate: date(35), completed: false },
    { id: 'M-113', projectId: 'P-106', title: 'Pilot handover', dueDate: date(-7), completed: true },
  ],
  changes: [
    { id: 'CR-101', projectId: 'P-101', title: 'Add multilingual patient intake', requestedBy: 'Olivia Tan', date: date(-3), description: 'Support translated intake forms for three additional languages.', estimatedCost: 18500, additionalDays: 12, resources: 2, status: 'Awaiting Client' },
    { id: 'CR-102', projectId: 'P-102', title: 'Expand audit log retention', requestedBy: 'Daniel Wong', date: date(-7), description: 'Extend audit log retention and add export controls.', estimatedCost: 9200, additionalDays: 7, resources: 1, status: 'Pending Evaluation' },
    { id: 'CR-103', projectId: 'P-103', title: 'Offline driver mode', requestedBy: 'Aisha Rahman', date: date(-18), description: 'Enable essential driver actions while offline.', estimatedCost: 24000, additionalDays: 18, resources: 2, status: 'Approved' },
  ],
  meetings: [
    { id: 'MT-101', title: 'Patient portal sprint review', projectId: 'P-101', date: date(1), time: '10:00', type: 'Sprint review', attendees: 'Delivery team, client', agenda: 'Demo of onboarding flow; review open defects; agree next sprint scope', outcomes: '', organiser: 'Project Manager', status: 'Scheduled' },
    { id: 'MT-102', title: 'Banking integration checkpoint', projectId: 'P-102', date: date(3), time: '14:30', type: 'Project update', attendees: 'Project team', agenda: 'Data mapping issue status; integration milestone risk', outcomes: '', organiser: 'Project Manager', status: 'Scheduled' },
    { id: 'MT-103', title: 'Fleet release readiness', projectId: 'P-103', date: date(5), time: '11:00', type: 'Planning', attendees: 'Delivery team, client', agenda: 'Release checklist; overdue testing tasks; revised go-live date', outcomes: '', organiser: 'Project Manager', status: 'Scheduled' },
  ],
  finance: [
    { id: 'F-101', projectId: 'P-101', type: 'Invoice', description: 'Design milestone', amount: 42000, date: date(-12), status: 'Paid' },
    { id: 'F-102', projectId: 'P-102', type: 'Invoice', description: 'Integration milestone', amount: 68000, date: date(-5), status: 'Pending' },
    { id: 'F-103', projectId: 'P-103', type: 'Expense', description: 'Security testing services', amount: 7800, date: date(-9), status: 'Recorded' },
    { id: 'F-104', projectId: 'P-104', type: 'Invoice', description: 'Final delivery', amount: 32000, date: date(-28), status: 'Paid' },
  ],
  supplierPayments: [
    { id: 'SP-101', supplierId: 'S-101', month: date(-20).slice(0, 7), date: date(-12), description: 'Cloud hosting services', quantity: 3, unitRate: 1400, amount: 4200 },
    { id: 'SP-102', supplierId: 'S-101', month: date(-20).slice(0, 7), date: date(-10), description: 'Additional storage', amount: 800 },
    { id: 'SP-103', supplierId: 'S-102', month: date(-20).slice(0, 7), date: date(-8), description: 'Design support', quantity: 20, unitRate: 130, amount: 2600 },
  ],
  feedback: [],
  issues: [],
  activities: [
    { id: 'A-101', text: 'Sarah submitted a change impact preview', projectId: 'P-101', when: '2 hours ago', type: 'change' },
    { id: 'A-102', text: 'Marcus updated transaction insights', projectId: 'P-102', when: '5 hours ago', type: 'task' },
    { id: 'A-103', text: 'Learning Management Suite was completed', projectId: 'P-104', when: 'Yesterday', type: 'project' },
    { id: 'A-104', text: 'Fleet release deadline passed', projectId: 'P-103', when: '2 days ago', type: 'alert' },
  ],
})
