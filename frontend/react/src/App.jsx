import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import useAuthStore from './store/authStore'
import { devBypassLogin } from './config/devBypass'
import { antdTheme } from './styles/antd-theme'
import AuthGuard from './components/AuthGuard'
import AdminLayout from './layouts/AdminLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Products from './pages/Products'
import AddProduct from './pages/Products/AddProduct'
import ProductCategories from './pages/Products/Categories'
import OrderManagement from './pages/OrderManagement'
import OrderDetail from './pages/OrderDetail'
import Customers from './pages/Customers'
import Settings from './pages/Settings'
import { ORDER_STATUS } from './utils/orderStatus'

function LoginGate() {
  const isAuthenticated = useAuthStore((state) => Boolean(state.token))

  if (devBypassLogin || isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return <Login />
}

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={antdTheme}>
      <AntdApp>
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
              <Route path="orders" element={<Navigate to="/ordermanagement" replace />} />
              <Route path="orders/deliver" element={<Navigate to="/ordermanagement" replace />} />
              <Route path="ordermanagement" element={<OrderManagement />} />
              <Route
                path="orders/refunds"
                element={
                  <OrderManagement
                    initialStatusFilter={ORDER_STATUS.REFUNDING}
                    initialActiveCard={ORDER_STATUS.REFUNDING}
                  />
                }
              />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="customers" element={<Customers />} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  )
}
