import { useEffect, useState } from 'react'
import { Card, Col, Row, Spin, Statistic } from 'antd'
import { useNavigate } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { getOrderList } from '../services/order'
import { getProductList } from '../services/product'
import { ORDER_STATUS } from '../utils/orderStatus'

export default function Dashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    products: 0,
    orders: 0,
    pendingShip: 0,
    refunding: 0,
  })

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const [productsRes, ordersRes, pendingShipRes, refundingRes] = await Promise.all([
          getProductList({ page: 1, pageSize: 1 }),
          getOrderList({ page: 1, pageSize: 1 }),
          getOrderList({ status: ORDER_STATUS.PENDING_SHIP, page: 1, pageSize: 1 }),
          getOrderList({ status: ORDER_STATUS.REFUNDING, page: 1, pageSize: 1 }),
        ])
        if (!cancelled) {
          setStats({
            products: productsRes.total ?? 0,
            orders: ordersRes.total ?? 0,
            pendingShip: pendingShipRes.total ?? 0,
            refunding: refundingRes.total ?? 0,
          })
        }
      } catch {
        if (!cancelled) {
          setStats({ products: 0, orders: 0, pendingShip: 0, refunding: 0 })
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <PageLayout title="首页">
      <Spin spinning={loading}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} md={6}>
            <Card hoverable onClick={() => navigate('/products')}>
              <Statistic title="商品总数" value={stats.products} />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card hoverable onClick={() => navigate('/ordermanagement')}>
              <Statistic title="订单总数" value={stats.orders} />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card hoverable onClick={() => navigate('/orders/deliver')}>
              <Statistic title="待发货" value={stats.pendingShip} />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card hoverable onClick={() => navigate('/orders/refunds')}>
              <Statistic title="退款中" value={stats.refunding} />
            </Card>
          </Col>
        </Row>
      </Spin>
    </PageLayout>
  )
}
