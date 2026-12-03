import { Routes, Route, Navigate } from 'react-router-dom'
import { UserProvider } from './context/UserContext'
import Sidebar from './components/Sidebar'
import ExpensesPage from './pages/ExpensesPage'
import PoliciesPage from './pages/PoliciesPage'
import ApprovalsPage from './pages/ApprovalsPage'
import ReimbursementsPage from './pages/ReimbursementsPage'

export default function App() {
  return (
    <UserProvider>
      <div className="flex h-screen bg-gray-50 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6">
          <Routes>
            <Route path="/" element={<Navigate to="/expenses" replace />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/policies" element={<PoliciesPage />} />
            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/reimbursements" element={<ReimbursementsPage />} />
          </Routes>
        </main>
      </div>
    </UserProvider>
  )
}
