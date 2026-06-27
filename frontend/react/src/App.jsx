import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import useAuthStore from './store/authStore'
import { antdTheme } from './styles/antd-theme'
import AuthGuard from './components/AuthGuard'
import AdminLayout from './layouts/AdminLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Products from './pages/Products'
import AddProduct from './pages/Products/AddProduct'
import ProductCategories from './pages/Products/Categories'
import OrdersDeliver from './pages/OrdersDeliver'
import OrdersRefunds from './pages/OrdersRefunds'
import Customers from './pages/Customers'
import Settings from './pages/Settings'

function LoginGate() {
  const isAuthenticated = useAuthStore((state) => Boolean(state.token))

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return <Login />
}

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={antdTheme}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginGate />} />
          <Route
            path="/"
            element={
              <AuthGuard>
                <AdminLayout />
              </AuthGuard>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="products/categories" element={<ProductCategories />} />
            <Route path="products/add" element={<AddProduct />} />
            <Route path="products/edit/:id" element={<AddProduct />} />
            <Route path="orders" element={<Navigate to="/orders/deliver" replace />} />
            <Route path="orders/deliver" element={<OrdersDeliver />} />
            <Route path="orders/refunds" element={<OrdersRefunds />} />
            <Route path="customers" element={<Customers />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  )
}
