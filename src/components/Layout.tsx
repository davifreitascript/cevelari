
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import ScrollProgress from './ScrollProgress'

function Layout() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'

  return (
    <div className="min-h-screen">
      <ScrollProgress />
      <Header />

      <div className={isHome ? '' : 'pt-[76px]'}>
        <Outlet />
      </div>

      <Footer />
    </div>
  )
}

export default Layout