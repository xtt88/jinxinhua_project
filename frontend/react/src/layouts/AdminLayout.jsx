import { useMemo } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { DashboardOutlined, ShoppingCartOutlined, ShopOutlined } from '@ant-design/icons'
import { Layout, Menu, theme } from 'antd'
import { clearAuth } from '../auth'

const { Header, Sider, Content } = Layout

const menuItems = [
  { key: '/admin/products', icon: <ShopOutlined />, label: '商品管理' },
  { key: '/admin/orders', icon: <ShoppingCartOutlined />, label: '订单管理' },
  { key: '/admin/dashboard', icon: <DashboardOutlined />, label: '数据看板' },
]

export default function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken()

  const selectedKeys = useMemo(() => {
    const match = menuItems.find((item) => location.pathname.startsWith(item.key))
    return match ? [match.key] : []
  }, [location.pathname])

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider breakpoint="lg" collapsedWidth="0" theme="dark">
        <div
          style={{
            height: 64,
            margin: 16,
            borderRadius: borderRadiusLG,
            background: 'rgba(255,255,255,0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          管理后台
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selectedKeys}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            padding: '0 24px',
            background: colorBgContainer,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            borderBottom: '1px solid rgba(0,0,0,0.06)',
          }}
        >
          <a
            href="#logout"
            onClick={(e) => {
              e.preventDefault()
              clearAuth()
              navigate('/login', { replace: true })
            }}
            style={{ color: 'inherit' }}
          >
            退出登录
          </a>
        </Header>
        <Content style={{ margin: 24 }}>
          <div
            style={{
              padding: 24,
              minHeight: 360,
              background: colorBgContainer,
              borderRadius: borderRadiusLG,
            }}
          >
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  )
}
