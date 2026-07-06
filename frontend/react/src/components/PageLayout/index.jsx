import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftOutlined,
  BellOutlined,
  HomeOutlined,
  InboxOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Layout, Menu } from 'antd'
import useAuthStore from '../../store/authStore'
import styles from './index.module.css'

const { Sider, Header, Content } = Layout

const MAIN_MENU_ITEMS = [
  { key: '/dashboard', icon: <HomeOutlined />, label: '首页' },
  {
    key: '/products',
    icon: <InboxOutlined />,
    label: '产品',
    children: [
      { key: '/products', label: '产品详情' },
      { key: '/products/categories', label: '产品类型' },
    ],
  },
  {
    key: '/orders',
    icon: <ShoppingCartOutlined />,
    label: '订单',
    children: [
      { key: '/ordermanagement', label: '订单管理' },
      { key: '/orders/refunds', label: '退款管理' },
    ],
  },
  { key: '/customers', icon: <UserOutlined />, label: '顾客' },
]

const SETTINGS_MENU_ITEMS = [{ key: '/settings', icon: <SettingOutlined />, label: '设置' }]

function getSelectedKeys(pathname) {
  if (pathname.startsWith('/ordermanagement')) return ['/ordermanagement']
  if (pathname.startsWith('/orders/refunds')) return ['/orders/refunds']
  if (/^\/orders\/\d+/.test(pathname)) return ['/ordermanagement']
  if (pathname.startsWith('/settings')) return ['/settings']
  if (pathname.startsWith('/products/categories')) return ['/products/categories']
  if (pathname.startsWith('/products')) return ['/products']
  if (pathname.startsWith('/customers')) return ['/customers']
  if (pathname.startsWith('/dashboard')) return ['/dashboard']
  if (pathname.startsWith('/orders')) return ['/orders']
  return []
}

function getDefaultOpenKeys(pathname) {
  const keys = []
  if (pathname.startsWith('/orders') || pathname.startsWith('/ordermanagement')) keys.push('/orders')
  if (pathname.startsWith('/products')) keys.push('/products')
  return keys
}

function getAvatarLetter(adminInfo) {
  const name = adminInfo?.name || adminInfo?.nickname || adminInfo?.phone || '管理员'
  return String(name).charAt(0).toUpperCase()
}

export default function PageLayout({ title, actions, onBack, children }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const adminInfo = useAuthStore((state) => state.adminInfo)

  const selectedKeys = useMemo(() => getSelectedKeys(pathname), [pathname])
  const [openKeys, setOpenKeys] = useState(() => getDefaultOpenKeys(pathname))

  const displayName = adminInfo?.name || adminInfo?.nickname || adminInfo?.phone || '管理员'
  const displayEmail = adminInfo?.email || ''

  const handleMenuClick = ({ key }) => {
    navigate(key)
  }

  return (
    <Layout className={styles.root}>
      <Sider className={styles.sider} width={220} collapsedWidth={0} trigger={null}>
        <div className={styles.siderInner}>
          <div className={styles.brand}>
            <h2 className={styles.brandTitle}>B2B Manager</h2>
            <p className={styles.brandSubtitle}>Admin Dashboard</p>
          </div>

          <div className={styles.menuArea}>
            <Menu
              className={styles.mainMenu}
              mode="inline"
              selectedKeys={selectedKeys}
              openKeys={openKeys}
              onOpenChange={setOpenKeys}
              items={MAIN_MENU_ITEMS}
              onClick={handleMenuClick}
            />
            <Menu
              className={styles.settingsMenu}
              mode="inline"
              selectedKeys={selectedKeys}
              items={SETTINGS_MENU_ITEMS}
              onClick={handleMenuClick}
            />
          </div>

          <div className={styles.profile}>
            <div className={styles.avatar} aria-hidden="true">
              {getAvatarLetter(adminInfo)}
            </div>
            <div className={styles.profileInfo}>
              <p className={styles.profileName}>{displayName}</p>
              {displayEmail ? <p className={styles.profileEmail}>{displayEmail}</p> : null}
            </div>
          </div>
        </div>
      </Sider>

      <Layout className={styles.main}>
        <Header className={styles.header}>
          <div className={styles.headerLeft}>
            {onBack ? (
              <button type="button" className={styles.backBtn} aria-label="返回" onClick={onBack}>
                <ArrowLeftOutlined />
              </button>
            ) : null}
            <h1 className={styles.pageTitle}>{title}</h1>
          </div>
          <div className={styles.headerRight}>
            <button type="button" className={styles.iconBtn} aria-label="通知">
              <BellOutlined />
            </button>
            <button type="button" className={styles.iconBtn} aria-label="帮助">
              <QuestionCircleOutlined />
            </button>
            {actions ? <div className={styles.actions}>{actions}</div> : null}
          </div>
        </Header>
        <Content className={styles.content}>{children}</Content>
      </Layout>
    </Layout>
  )
}
