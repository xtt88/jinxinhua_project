import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  DownloadOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  RollbackOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons'
import {
  Button,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Spin,
  Steps,
  Table,
  message,
} from 'antd'
import dayjs from 'dayjs'
import PageLayout from '../../components/PageLayout'
import { formatProductDisplayName } from '../../services/product'
import {
  exportOrders,
  getOrderDetail,
  shipOrder,
  updateOrderStatus,
} from '../../services/order'
import {
  ORDER_STATUS,
  getOrderProgress,
  getOrderStatusMeta,
} from '../../utils/orderStatus'
import styles from './index.module.css'

const EXPRESS_OPTIONS = [
  '顺丰速运',
  '圆通速递',
  '中通快递',
  '韵达快递',
  '申通快递',
  'EMS',
  '京东物流',
]

const TONE_CLASS_MAP = {
  pending: styles.tonePending,
  paid: styles.tonePaid,
  shipped: styles.toneShipped,
  success: styles.toneSuccess,
  neutral: styles.toneNeutral,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
}

const MAIN_STEP_TITLES = ['提交订单', '已付款', '已发货', '已完成']
const ORDER_MANAGEMENT_PATH = '/ordermanagement'

function formatDateTime(value) {
  if (!value) return null
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD HH:mm') : null
}

function formatAmount(fen) {
  if (fen == null) return '—'
  return `¥${(Number(fen) / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatAddress(addressSnap) {
  if (!addressSnap) return null
  const { province, city, district, detail } = addressSnap
  const text = `${province || ''}${city || ''}${district || ''}${detail || ''}`.trim()
  return text || null
}

function sumItemQuantity(items = []) {
  return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
}

function getProductName(productSnap) {
  if (!productSnap) return '—'
  if (productSnap.brand_name || productSnap.product_name) {
    return formatProductDisplayName(productSnap.brand_name, productSnap.product_name)
  }
  return productSnap.name || '—'
}

function StatusBadge({ meta }) {
  return (
    <span className={`${styles.statusBadge} ${TONE_CLASS_MAP[meta.tone]}`}>
      {meta.label}
    </span>
  )
}

function CardTitle({ children }) {
  return (
    <h3 className={styles.cardTitle}>
      <span className={styles.cardTitleBar} aria-hidden="true" />
      {children}
    </h3>
  )
}

export default function OrderDetail() {
  const navigate = useNavigate()
  const { id } = useParams()
  const [shipForm] = Form.useForm()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [shipOpen, setShipOpen] = useState(false)
  const [shipSubmitting, setShipSubmitting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const loadOrder = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getOrderDetail(id)
      setOrder(data)
    } catch {
      setOrder(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    let cancelled = false

    async function fetchOrder() {
      setLoading(true)
      try {
        const data = await getOrderDetail(id)
        if (!cancelled) {
          setOrder(data)
        }
      } catch {
        if (!cancelled) {
          setOrder(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchOrder()
    return () => {
      cancelled = true
    }
  }, [id])

  const itemQuantity = useMemo(() => sumItemQuantity(order?.items), [order?.items])
  const statusMeta = useMemo(
    () => (order ? getOrderStatusMeta(order.status) : null),
    [order],
  )
  const progress = useMemo(
    () => (order ? getOrderProgress(order.status) : { current: 0, branchTag: null }),
    [order],
  )

  const stepsCurrent = useMemo(() => {
    if (!order) return 0
    if (order.status === ORDER_STATUS.COMPLETED) {
      return MAIN_STEP_TITLES.length
    }
    return progress.current
  }, [order, progress])

  const stepItems = useMemo(() => {
    if (!order) return []

    const timestamps = [
      formatDateTime(order.created_at),
      formatDateTime(order.pay_time),
      formatDateTime(order.ship_time),
      order.status >= ORDER_STATUS.COMPLETED ? formatDateTime(order.updated_at) : null,
    ]

    return MAIN_STEP_TITLES.map((title, index) => ({
      title,
      description: timestamps[index] ?? undefined,
    }))
  }, [order])

  const timelineItems = useMemo(() => {
    if (!order) return []
    return [
      {
        key: 'updated',
        label: '最近更新',
        time: formatDateTime(order.updated_at),
        active: true,
      },
      {
        key: 'pay',
        label: '支付成功',
        time: formatDateTime(order.pay_time),
        active: Boolean(order.pay_time),
      },
      {
        key: 'created',
        label: '订单创建',
        time: formatDateTime(order.created_at),
        active: true,
      },
    ]
  }, [order])

  const hasRecipientInfo = Boolean(
    order?.buyer_name || order?.buyer_phone || formatAddress(order?.address_snap),
  )

  const handleExport = async () => {
    if (!order?.order_no) return
    setExporting(true)
    try {
      const data = await exportOrders({ order_no: order.order_no })
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `order-${order.order_no}.json`
      link.click()
      URL.revokeObjectURL(url)
      message.success('导出成功')
    } catch {
      // 错误已由 request 拦截器提示
    } finally {
      setExporting(false)
    }
  }

  const handleRefund = async () => {
    try {
      await updateOrderStatus(order.id, ORDER_STATUS.REFUNDED)
      message.success('退款处理完成')
      await loadOrder()
    } catch {
      // 错误已由 request 拦截器提示
    }
  }

  const handleShipSubmit = async () => {
    try {
      const values = await shipForm.validateFields()
      const expressCompany = Array.isArray(values.express_company)
        ? values.express_company[0]
        : values.express_company
      setShipSubmitting(true)
      await shipOrder(order.id, {
        express_company: String(expressCompany || '').trim(),
        tracking_no: String(values.tracking_no || '').trim(),
      })
      message.success('发货成功')
      setShipOpen(false)
      shipForm.resetFields()
      await loadOrder()
    } catch (error) {
      if (error?.errorFields) return
    } finally {
      setShipSubmitting(false)
    }
  }

  const productColumns = [
    {
      title: '图片',
      key: 'image',
      width: 72,
      render: (_, record) => {
        const image = record.product_snap?.main_images?.[0]
        return image ? (
          <img src={image} alt={getProductName(record.product_snap)} className={styles.thumbnail} />
        ) : (
          <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
        )
      },
    },
    {
      title: '商品名称',
      key: 'name',
      render: (_, record) => (
        <span className={styles.productName}>{getProductName(record.product_snap)}</span>
      ),
    },
    {
      title: '售价',
      dataIndex: 'unit_price',
      key: 'unit_price',
      width: 120,
      render: (value) => formatAmount(value),
    },
    {
      title: '件',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 72,
    },
    {
      title: '总计',
      dataIndex: 'subtotal',
      key: 'subtotal',
      width: 120,
      render: (value) => formatAmount(value),
    },
  ]

  const headerActions = (
    <div className={styles.headerActions}>
      <Button
        className={styles.exportBtn}
        icon={<DownloadOutlined />}
        loading={exporting}
        onClick={handleExport}
      >
        导出
      </Button>
      {order?.status === ORDER_STATUS.REFUNDING ? (
        <Popconfirm
          title="确认同意退款？"
          description="此操作将把订单标记为已退款，且不可撤销。"
          okText="确认退款"
          cancelText="取消"
          okButtonProps={{ danger: true }}
          onConfirm={handleRefund}
        >
          <Button className={styles.refundBtn} icon={<RollbackOutlined />}>
            退款处理
          </Button>
        </Popconfirm>
      ) : null}
      {order?.status === ORDER_STATUS.PAID ? (
        <Button type="primary" icon={<SendOutlined />} onClick={() => setShipOpen(true)}>
          发货
        </Button>
      ) : null}
    </div>
  )

  return (
    <PageLayout
      title={order ? `订单 #${order.order_no}` : '订单详情'}
      actions={order ? headerActions : null}
      onBack={() => navigate(ORDER_MANAGEMENT_PATH)}
    >
      <Spin spinning={loading}>
        {!order && !loading ? (
          <Empty description="订单不存在或已删除">
            <Button type="primary" onClick={() => navigate(ORDER_MANAGEMENT_PATH)}>
              返回订单列表
            </Button>
          </Empty>
        ) : null}

        {order ? (
          <div className={styles.page}>
            <div className={styles.progressPanel}>
              <div className={styles.progressRow}>
                <Steps
                  className={styles.steps}
                  current={stepsCurrent}
                  items={stepItems}
                />
                {progress.branchTag ? (
                  <span
                    className={`${styles.branchTag} ${
                      progress.branchTag.tone === 'neutral'
                        ? styles.branchNeutral
                        : styles.branchDanger
                    }`}
                  >
                    {progress.branchTag.label}
                  </span>
                ) : null}
              </div>
            </div>

            <div className={styles.topGrid}>
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <CardTitle>基本信息</CardTitle>
                  {statusMeta ? <StatusBadge meta={statusMeta} /> : null}
                </div>
                <Descriptions column={2} size="small">
                  <Descriptions.Item label="订单ID">{order.order_no}</Descriptions.Item>
                  <Descriptions.Item label="订单创建时间">
                    {formatDateTime(order.created_at) ?? '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="商品件数">{itemQuantity}</Descriptions.Item>
                  <Descriptions.Item label="总金额">{formatAmount(order.total_amount)}</Descriptions.Item>
                  <Descriptions.Item label="客户ID">{order.user_id}</Descriptions.Item>
                  <Descriptions.Item label="备注">
                    {order.remark ? (
                      order.remark
                    ) : (
                      <span className={styles.remarkEmpty}>无备注</span>
                    )}
                  </Descriptions.Item>
                </Descriptions>
              </div>

              <div className={styles.card}>
                <CardTitle>收货人信息</CardTitle>
                {!hasRecipientInfo ? (
                  <p className={styles.recipientEmpty}>用户未填写收货地址</p>
                ) : (
                  <div className={styles.recipientList}>
                    <div className={styles.recipientItem}>
                      <UserOutlined className={styles.recipientIcon} />
                      <div className={styles.recipientContent}>
                        <span className={styles.recipientLabel}>姓名</span>
                        <span className={styles.recipientValue}>
                          {order.buyer_name ?? '未知'}
                        </span>
                      </div>
                    </div>
                    <div className={styles.recipientItem}>
                      <PhoneOutlined className={styles.recipientIcon} />
                      <div className={styles.recipientContent}>
                        <span className={styles.recipientLabel}>电话</span>
                        <span className={styles.recipientValue}>
                          {order.buyer_phone ?? '未知'}
                        </span>
                      </div>
                    </div>
                    <div className={styles.recipientItem}>
                      <EnvironmentOutlined className={styles.recipientIcon} />
                      <div className={styles.recipientContent}>
                        <span className={styles.recipientLabel}>地址</span>
                        <span className={styles.recipientValue}>
                          {formatAddress(order.address_snap) ?? '用户未填写收货地址'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={styles.bottomGrid}>
              <div className={styles.card}>
                <CardTitle>商品信息</CardTitle>
                <div className={styles.tableWrapper}>
                  <Table
                    rowKey="id"
                    columns={productColumns}
                    dataSource={order.items ?? []}
                    pagination={false}
                    locale={{ emptyText: <Empty description="暂无商品" /> }}
                  />
                </div>
                <div className={styles.summaryRow}>
                  <div className={styles.summaryItem}>
                    <span>总金额</span>
                    <span className={styles.summaryValue}>{formatAmount(order.total_amount)}</span>
                  </div>
                  <div className={styles.summaryItem}>
                    <span>运费</span>
                    <span className={styles.summaryValue}>{formatAmount(order.freight)}</span>
                  </div>
                  <div className={styles.summaryItem}>
                    <span>实付金额</span>
                    <span className={`${styles.summaryValue} ${styles.summaryPayable}`}>
                      {formatAmount(order.pay_amount)}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.card}>
                <CardTitle>订单时间线</CardTitle>
                <div className={styles.timeline}>
                  {timelineItems.map((item) => (
                    <div key={item.key} className={styles.timelineItem}>
                      <span
                        className={`${styles.timelineDot} ${
                          item.active ? '' : styles.timelineDotMuted
                        }`}
                        aria-hidden="true"
                      />
                      <div className={styles.timelineBody}>
                        <span
                          className={`${styles.timelineLabel} ${
                            item.active ? '' : styles.timelineLabelMuted
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className={styles.timelineTime}>{item.time ?? '—'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </Spin>

      <Modal
        title="发货"
        open={shipOpen}
        onCancel={() => {
          setShipOpen(false)
          shipForm.resetFields()
        }}
        onOk={handleShipSubmit}
        confirmLoading={shipSubmitting}
        okText="确认发货"
        destroyOnClose
      >
        <Form form={shipForm} layout="vertical" preserve={false}>
          <Form.Item
            name="express_company"
            label="快递公司"
            rules={[{ required: true, message: '请选择或输入快递公司' }]}
          >
            <Select
              showSearch
              placeholder="请选择或输入快递公司"
              options={EXPRESS_OPTIONS.map((name) => ({ label: name, value: name }))}
              mode="tags"
              maxCount={1}
            />
          </Form.Item>
          <Form.Item
            name="tracking_no"
            label="运单号"
            rules={[{ required: true, whitespace: true, message: '请输入运单号' }]}
          >
            <Input placeholder="请输入运单号" />
          </Form.Item>
        </Form>
      </Modal>
    </PageLayout>
  )
}
