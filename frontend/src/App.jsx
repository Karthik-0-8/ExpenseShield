import { Routes, Route, Navigate } from 'react-router-dom'
import { UserProvider, useUser } from './context/UserContext'
import TopHeader from './components/TopHeader'
import Sidebar from './components/Sidebar'
import ExpensesPage from './pages/ExpensesPage'
import PoliciesPage from './pages/PoliciesPage'
import ApprovalsPage from './pages/ApprovalsPage'
import ReimbursementsPage from './pages/ReimbursementsPage'
import ClaimDetailPage from './pages/ClaimDetailPage'

function ProtectedRoute({ children }) {
  const { role } = useUser()
  return role === 'admin' ? children : <Navigate to="/expenses" replace />
}

function Layout() {
  return (
    <div className="flex flex-col h-screen">
      <TopHeader />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-gray-50">
          <Routes>
            <Route path="/" element={<Navigate to="/expenses" replace />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/policies" element={<ProtectedRoute><PoliciesPage /></ProtectedRoute>} />
            <Route path="/approvals" element={<ProtectedRoute><ApprovalsPage /></ProtectedRoute>} />
            <Route path="/reimbursements" element={<ReimbursementsPage />} />
            <Route path="/claim/:expenseId" element={<ClaimDetailPage />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <UserProvider>
      <Layout />
    </UserProvider>
  )
}
