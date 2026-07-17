import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  DownloadOutlined,
  EditOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  RollbackOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons'
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Skeleton,
  Spin,
  Steps,
  Table,
  Timeline,
  message,
} from 'antd'
import dayjs from 'dayjs'
import PageLayout from '../../components/PageLayout'
import { formatProductDisplayName } from '../../services/product'
import {
  exportOrders,
  getOrderDetail,
  getOrderLogistics,
  shipOrder,
  updateOrderStatus,
  confirmDelivery,
  updateShipTime,
  unshipOrder,
} from '../../services/order'
import { getShippers } from '../../services/shipper'
import {
  ORDER_STATUS,
  getOrderProgress,
  getOrderStatusMeta,
  isOrderCompleted,
  normalizeOrderStatus,
} from '../../utils/orderStatus'
import styles from './index.module.css'

/** 配送方式 express_way */
const EXPRESS_WAY_COURIER = 0
const EXPRESS_WAY_SELF = 1

/** 物流简化状态：3=已签收，4=问题件 */
const LOGISTICS_STATE_SIGNED = 3
const LOGISTICS_STATE_PROBLEM = 4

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

function formatShipDate(value) {
  if (!value) return null
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : String(value)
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

function LogisticsStateTag({ state, label }) {
  if (!label) return null
  let toneClass = styles.toneShipped
  if (state === LOGISTICS_STATE_SIGNED) {
    toneClass = styles.toneSuccess
  } else if (state === LOGISTICS_STATE_PROBLEM) {
    toneClass = styles.toneDanger
  }
  return (
    <span className={`${styles.statusBadge} ${toneClass}`}>
      {label}
    </span>
  )
}

function LogisticsTrackingCard({
  order,
  shipperNameMap,
  logistics,
  loading,
  error,
}) {
  const trackingNo = order.tracking_no || '—'
  const shipperCode = order.shipper_code || order.express_company
  const shipperName =
    (shipperCode && shipperNameMap[shipperCode]) ||
    order.express_company ||
    shipperCode ||
    '—'
  const lastUpdated = formatDateTime(logistics?.last_update_time)
  const tracks = logistics?.tracks ?? []

  return (
    <div className={styles.card}>
      {logistics?.delayed ? (
        <Alert
          className={styles.logisticsAlert}
          type="warning"
          showIcon
          message={logistics.delay_hint || '物流信息暂时无法刷新'}
        />
      ) : null}

      <div className={styles.logisticsCardHeader}>
        <div className={styles.logisticsTitleBlock}>
          <CardTitle>物流跟踪</CardTitle>
          <p className={styles.logisticsMeta}>
            <span>快递单号：{trackingNo}</span>
            <span className={styles.logisticsMetaDivider} aria-hidden="true">
              ·
            </span>
            <span>快递公司：{shipperName}</span>
          </p>
        </div>
        <div className={styles.logisticsHeaderRight}>
          {logistics?.state_label ? (
            <LogisticsStateTag state={logistics.state} label={logistics.state_label} />
          ) : null}
          {lastUpdated ? (
            <span className={styles.logisticsUpdatedAt}>最后更新于 {lastUpdated}</span>
          ) : null}
        </div>
      </div>

      {loading ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : error ? (
        <Alert type="error" showIcon message={error} />
      ) : logistics?.no_tracking ? (
        <Empty description="暂无可查物流信息" />
      ) : tracks.length === 0 ? (
        <Empty description="暂无物流轨迹" />
      ) : (
        <Timeline
          className={styles.logisticsTimeline}
          mode="left"
          items={tracks.map((track, index) => ({
            key: `${track.time}-${index}`,
            label: <span className={styles.timelineTrackTime}>{track.time}</span>,
            children: <span className={styles.timelineTrackStation}>{track.station}</span>,
          }))}
        />
      )}
    </div>
  )
}

function PendingFulfillmentCard() {
  return (
    <div className={styles.card}>
      <CardTitle>配送安排</CardTitle>
      <p className={styles.deliveryCompletedNote}>待发货，尚未选择配送方式</p>
    </div>
  )
}

function DeliveryScheduleCard({
  order,
  confirming,
  unshipping,
  onConfirmDelivery,
  onUpdateShipTime,
  onUnship,
}) {
  const [editing, setEditing] = useState(false)
  const [draftDate, setDraftDate] = useState(null)
  const [submittingSchedule, setSubmittingSchedule] = useState(false)

  const orderStatus = normalizeOrderStatus(order.status)
  const shipDate = formatShipDate(order.ship_time)
  const isPendingReceive = orderStatus === ORDER_STATUS.PENDING_RECEIVE
  const isCompleted = orderStatus === ORDER_STATUS.COMPLETED
  const canConfirm = Boolean(shipDate) && isPendingReceive
  const canEditSchedule = isPendingReceive

  const startEdit = (initialDate) => {
    setDraftDate(initialDate ? dayjs(initialDate) : null)
    setEditing(true)
  }

  const handleCancelEdit = () => {
    setEditing(false)
    setDraftDate(null)
  }

  const handleSubmitSchedule = async () => {
    if (!draftDate || !draftDate.isValid()) {
      message.error('请填写正确的日期格式')
      return
    }

    setSubmittingSchedule(true)
    try {
      await onUpdateShipTime(dayjs(draftDate).format('YYYY-MM-DD'))
      setEditing(false)
      setDraftDate(null)
    } catch {
      // 错误提示由 request 拦截器或父级处理
    } finally {
      setSubmittingSchedule(false)
    }
  }

  return (
    <div className={styles.card}>
      <CardTitle>配送安排</CardTitle>
      <div className={styles.deliveryScheduleBody}>
        {editing ? (
          <div className={styles.deliveryScheduleEditRow}>
            <DatePicker
              className={styles.deliveryScheduleDatePicker}
              value={draftDate}
              onChange={setDraftDate}
              placeholder="选择预计送达日期"
            />
            <Button
              type="primary"
              loading={submittingSchedule}
              onClick={handleSubmitSchedule}
            >
              确认
            </Button>
            <Button disabled={submittingSchedule} onClick={handleCancelEdit}>
              取消
            </Button>
          </div>
        ) : (
          <div className={styles.deliveryScheduleRow}>
            <p className={styles.deliveryScheduleLine}>
              预计送达时间：
              {shipDate ? (
                <span className={styles.deliveryScheduleValue}>{shipDate}</span>
              ) : (
                <span className={styles.deliverySchedulePending}>暂未排期</span>
              )}
            </p>
            {canEditSchedule && !shipDate ? (
              <Button type="link" className={styles.deliveryScheduleAction} onClick={() => startEdit(null)}>
                填写排期
              </Button>
            ) : null}
            {canEditSchedule && shipDate ? (
              <Button
                type="link"
                className={styles.deliveryScheduleAction}
                icon={<EditOutlined />}
                onClick={() => startEdit(shipDate)}
              >
                修改
              </Button>
            ) : null}
          </div>
        )}

        {isPendingReceive ? (
          <div className={styles.deliveryScheduleActions}>
            {canConfirm ? (
              <Popconfirm
                title="确认该订单已送达买家？"
                description="此操作不可撤销"
                okText="确认送达"
                cancelText="取消"
                onConfirm={onConfirmDelivery}
              >
                <Button type="primary" loading={confirming}>
                  确认已送达
                </Button>
              </Popconfirm>
            ) : null}
            <Popconfirm
              title="撤销发货后订单将退回待发货状态，需要重新选择配送方式并发货，确认撤销？"
              okText="确认撤销"
              cancelText="取消"
              okButtonProps={{ danger: true }}
              onConfirm={onUnship}
            >
              <Button danger loading={unshipping}>
                撤销发货
              </Button>
            </Popconfirm>
          </div>
        ) : null}

        {!canConfirm && isCompleted ? (
          <p className={styles.deliveryCompletedNote}>
            已于 {formatDateTime(order.updated_at) ?? '—'} 完成
          </p>
        ) : null}
      </div>
    </div>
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
  const [shipperOptions, setShipperOptions] = useState([])
  const [logistics, setLogistics] = useState(null)
  const [logisticsLoading, setLogisticsLoading] = useState(false)
  const [logisticsError, setLogisticsError] = useState(null)
  const [confirmingDelivery, setConfirmingDelivery] = useState(false)
  const [unshipping, setUnshipping] = useState(false)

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
    getShippers()
      .then((list) => {
        if (!cancelled) setShipperOptions(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (!cancelled) setShipperOptions([])
      })
    return () => {
      cancelled = true
    }
  }, [])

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

  const shipperNameMap = useMemo(() => {
    const map = {}
    shipperOptions.forEach((item) => {
      if (item?.code) {
        map[item.code] = item.name
      }
    })
    return map
  }, [shipperOptions])

  useEffect(() => {
    if (
      !order?.id ||
      order.express_way == null ||
      Number(order.express_way) === EXPRESS_WAY_SELF
    ) {
      setLogistics(null)
      setLogisticsError(null)
      setLogisticsLoading(false)
      return undefined
    }

    let cancelled = false

    async function fetchLogistics() {
      setLogisticsLoading(true)
      setLogisticsError(null)
      try {
        const data = await getOrderLogistics(order.id)
        if (!cancelled) {
          setLogistics(data)
        }
      } catch (error) {
        if (!cancelled) {
          setLogistics(null)
          setLogisticsError(error?.message || '物流信息加载失败，请稍后重试')
        }
      } finally {
        if (!cancelled) {
          setLogisticsLoading(false)
        }
      }
    }

    fetchLogistics()
    return () => {
      cancelled = true
    }
  }, [order?.id, order?.express_way])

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
    if (isOrderCompleted(order.status)) {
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
      isOrderCompleted(order.status) ? formatDateTime(order.updated_at) : null,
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

  const orderStatus = order ? normalizeOrderStatus(order.status) : ''
  const isSelfDelivery = Number(order?.express_way) === EXPRESS_WAY_SELF
  const isFulfillmentPending =
    order?.express_way == null && orderStatus === ORDER_STATUS.PENDING_SHIP

  const handleUnship = async () => {
    setUnshipping(true)
    try {
      await unshipOrder(order.id)
      message.success('已撤销发货，订单退回待发货状态')
      await loadOrder()
    } catch (error) {
      const code = error?.code
      if (code === 40404) {
        navigate(ORDER_MANAGEMENT_PATH)
        return
      }
      if (code === 44014) {
        await loadOrder()
      }
    } finally {
      setUnshipping(false)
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

  const handleUpdateShipTime = async (shipTime) => {
    try {
      await updateShipTime(order.id, shipTime)
      message.success('排期已更新')
      await loadOrder()
    } catch (error) {
      if (error?.code === 44012) {
        await loadOrder()
      }
      throw error
    }
  }

  const handleConfirmDelivery = async () => {
    setConfirmingDelivery(true)
    try {
      await confirmDelivery(order.id)
      message.success('已确认送达')
      await loadOrder()
    } catch (error) {
      const code = error?.code
      if (code === 44009) {
        message.error('非自行配送订单')
        return
      }
      if (code === 44010) {
        message.error('请先完成仓库排期')
        return
      }
      if (code === 44011) {
        message.error('订单当前状态不支持此操作')
        await loadOrder()
        return
      }
      if (error?.name === 'ApiError') {
        if (error.code === 44011) {
          await loadOrder()
        }
        return
      }
      message.error(error?.message || '确认送达失败，请稍后重试')
    } finally {
      setConfirmingDelivery(false)
    }
  }

  const handleShipExpressWayChange = (event) => {
    const way = Number(event.target.value)
    if (way === EXPRESS_WAY_COURIER) {
      shipForm.setFieldsValue({
        ship_time: undefined,
      })
    } else if (way === EXPRESS_WAY_SELF) {
      shipForm.setFieldsValue({
        shipper_code: undefined,
        tracking_no: undefined,
        customer_name: undefined,
      })
    }
  }

  const handleOpenShipModal = () => {
    shipForm.resetFields()
    setShipOpen(true)
  }

  const handleShipSubmit = async () => {
    try {
      const values = await shipForm.validateFields()
      const expressWay = Number(values.express_way)
      if (expressWay !== EXPRESS_WAY_COURIER && expressWay !== EXPRESS_WAY_SELF) {
        message.warning('请选择配送方式')
        return
      }

      setShipSubmitting(true)

      if (expressWay === EXPRESS_WAY_SELF) {
        const payload = { express_way: EXPRESS_WAY_SELF }
        if (values.ship_time) {
          const shipTime = dayjs(values.ship_time).format('YYYY-MM-DD')
          if (!dayjs(shipTime, 'YYYY-MM-DD', true).isValid()) {
            message.error('请填写正确的日期格式')
            return
          }
          payload.ship_time = shipTime
        }
        await shipOrder(order.id, payload)
      } else {
        const shipperCode = Array.isArray(values.shipper_code)
          ? values.shipper_code[0]
          : values.shipper_code
        const payload = {
          express_way: EXPRESS_WAY_COURIER,
          shipper_code: String(shipperCode || '').trim(),
          tracking_no: String(values.tracking_no || '').trim(),
        }
        const shipper = shipperOptions.find((item) => item.code === payload.shipper_code)
        if (shipper?.requireCustomerName && values.customer_name) {
          payload.customer_name = String(values.customer_name).trim()
        }
        await shipOrder(order.id, payload)
      }

      message.success('发货成功')
      setShipOpen(false)
      shipForm.resetFields()
      await loadOrder()
    } catch (error) {
      if (error?.errorFields) return
      if (error?.name === 'ApiError') {
        if (error.code === 44006) {
          await loadOrder()
        }
        return
      }
      if (error?.code === 44006) {
        message.error('订单状态不支持发货')
        await loadOrder()
        return
      }
      message.error(error?.message || '发货失败，请稍后重试')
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
      {orderStatus === ORDER_STATUS.REFUNDING ? (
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
      {orderStatus === ORDER_STATUS.PENDING_SHIP ? (
        <Button type="primary" icon={<SendOutlined />} onClick={handleOpenShipModal}>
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

            {isSelfDelivery ? (
              <DeliveryScheduleCard
                order={order}
                confirming={confirmingDelivery}
                unshipping={unshipping}
                onConfirmDelivery={handleConfirmDelivery}
                onUpdateShipTime={handleUpdateShipTime}
                onUnship={handleUnship}
              />
            ) : isFulfillmentPending ? (
              <PendingFulfillmentCard />
            ) : (
              <LogisticsTrackingCard
                order={order}
                shipperNameMap={shipperNameMap}
                logistics={logistics}
                loading={logisticsLoading}
                error={logisticsError}
              />
            )}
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
            name="express_way"
            label="配送方式"
            rules={[{ required: true, message: '请选择配送方式' }]}
          >
            <Radio.Group
              className={styles.shipExpressWayGroup}
              onChange={handleShipExpressWayChange}
            >
              <Radio value={EXPRESS_WAY_COURIER}>快递发货</Radio>
              <Radio value={EXPRESS_WAY_SELF}>自行配送</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, next) => prev.express_way !== next.express_way}
          >
            {({ getFieldValue }) => {
              const expressWay = Number(getFieldValue('express_way'))

              if (expressWay === EXPRESS_WAY_SELF) {
                return (
                  <Form.Item
                    name="ship_time"
                    label="预计送达日期"
                    rules={[
                      {
                        validator: (_, value) => {
                          if (!value) {
                            return Promise.resolve()
                          }
                          return dayjs(value).isValid()
                            ? Promise.resolve()
                            : Promise.reject(new Error('请选择有效的日期'))
                        },
                      },
                    ]}
                  >
                    <DatePicker
                      className={styles.shipDatePicker}
                      placeholder="选择预计送达日期（选填）"
                    />
                  </Form.Item>
                )
              }

              if (expressWay === EXPRESS_WAY_COURIER) {
                return (
                  <>
                    <Form.Item
                      name="shipper_code"
                      label="快递公司"
                      rules={[{ required: true, message: '请选择快递公司' }]}
                    >
                      <Select
                        showSearch
                        placeholder="请选择快递公司"
                        optionFilterProp="label"
                        options={shipperOptions.map((item) => ({
                          label: item.name,
                          value: item.code,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name="tracking_no"
                      label="运单号"
                      rules={[
                        { required: true, whitespace: true, message: '请输入运单号' },
                      ]}
                    >
                      <Input placeholder="请输入运单号" />
                    </Form.Item>
                    <Form.Item
                      noStyle
                      shouldUpdate={(prev, next) => prev.shipper_code !== next.shipper_code}
                    >
                      {({ getFieldValue: getShipperCode }) => {
                        const code = getShipperCode('shipper_code')
                        const shipper = shipperOptions.find((item) => item.code === code)
                        if (!shipper?.requireCustomerName) return null
                        return (
                          <Form.Item
                            name="customer_name"
                            label="寄件人尾号"
                            rules={[
                              {
                                required: true,
                                whitespace: true,
                                message: '请填写寄件人尾号',
                              },
                            ]}
                          >
                            <Input placeholder="寄件人手机后 4 位" maxLength={4} />
                          </Form.Item>
                        )
                      }}
                    </Form.Item>
                  </>
                )
              }

              return null
            }}
          </Form.Item>
        </Form>
      </Modal>
    </PageLayout>
  )
}
