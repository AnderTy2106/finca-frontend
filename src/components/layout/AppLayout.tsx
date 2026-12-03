import { Outlet } from 'react-router-dom'
import { ConsultantBanner } from './ConsultantBanner'
import { Header } from './Header'
import { Navbar } from './Navbar'

export function AppLayout() {
  return (
    <div className="flex-1 flex flex-col min-h-screen fade-in">
      <Header />
      <Navbar />
      <ConsultantBanner />
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  )
}
