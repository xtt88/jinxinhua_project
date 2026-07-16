import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  DatePicker,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tooltip,
  message,
} from 'antd'
import dayjs from 'dayjs'
import PageLayout from '../../components/PageLayout'
import { getOrderList, shipOrder, updateOrderStatus, confirmDelivery } from '../../services/order'
import { getShippers } from '../../services/shipper'
import {
  ORDER_STATUS,
  getStatusDisplay,
  normalizeOrderStatus,
} from '../../utils/orderStatus'
import styles from './index.module.css'

const PAGE_SIZE = 20
const CARD_FILTER_ALL = 'all'
/** 自行配送 express_way */
const EXPRESS_WAY_SELF = 1

const TONE_CLASS_MAP = {
  pending: styles.tonePending,
  paid: styles.tonePaid,
  neutral: styles.toneNeutral,
  shipped: styles.toneShipped,
  success: styles.toneSuccess,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
}

function formatDateTime(value) {
  if (!value) return '—'
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD HH:mm') : '—'
}

function formatAmount(fen) {
  if (fen == null) return '—'
  return `¥${(Number(fen) / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatFallback(value) {
  return value ?? '未知'
}

function formatBuyerLine(name, phone) {
  return `${formatFallback(name)} | ${formatFallback(phone)}`
}

function formatAddress(addressSnap) {
  if (!addressSnap) return '未知'
  const { province, city, district, detail } = addressSnap
  const text = `${province || ''}${city || ''}${district || ''}${detail || ''}`.trim()
  return text || '未知'
}

function formatItemsText(itemsPreview, itemsCount) {
  const name = itemsPreview?.product_name || '—'
  if (!itemsCount || itemsCount <= 1) return name
  return `${name} 等${itemsCount}件`
}

function StatusBadge({ statusType }) {
  const { label, tone } = statusType
  return <span className={`${styles.statusBadge} ${TONE_CLASS_MAP[tone]}`}>{label}</span>
}

function StatCard({ label, value, active, clickable, onClick }) {
  const className = [
    styles.statCard,
    clickable ? styles.statCardClickable : '',
    active ? styles.statCardActive : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      className={className}
      onClick={clickable ? onClick : undefined}
      onKeyDown={
        clickable
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick?.()
              }
            }
          : undefined
      }
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
    >
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statValue}>{value}</p>
    </div>
  )
}

export default function OrderManagement({ initialStatusFilter, initialActiveCard }) {
  const navigate = useNavigate()

  const [stats, setStats] = useState({ total: 0, pendingShip: 0, refunding: 0 })
  const [statsLoading, setStatsLoading] = useState(true)

  const [activeCard, setActiveCard] = useState(initialActiveCard ?? CARD_FILTER_ALL)
  const [queryStatus, setQueryStatus] = useState(initialStatusFilter)
  const [queryOrderNo, setQueryOrderNo] = useState('')
  const [page, setPage] = useState(1)

  const [draftProduct, setDraftProduct] = useState('')
  const [draftCustomer, setDraftCustomer] = useState('')
  const [draftOrderNo, setDraftOrderNo] = useState('')
  const [draftDateRange, setDraftDateRange] = useState(null)

  const [orders, setOrders] = useState([])
  const [total, setTotal] = useState(0)
  const [tableLoading, setTableLoading] = useState(true)
  const [reloadToken, setReloadToken] = useState(0)

  const [shipOpen, setShipOpen] = useState(false)
  const [shippingRecord, setShippingRecord] = useState(null)
  const [shipperCode, setShipperCode] = useState(undefined)
  const [trackingNo, setTrackingNo] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [shipDate, setShipDate] = useState(null)
  const [shipSubmitting, setShipSubmitting] = useState(false)

  const [waybillOpen, setWaybillOpen] = useState(false)
  const [waybillOrder, setWaybillOrder] = useState(null)
  const [shipperOptions, setShipperOptions] = useState([])

  const todayLabel = useMemo(() => dayjs().format('YYYY-MM-DD'), [])

  const selectedShipper = useMemo(
    () => shipperOptions.find((item) => item.code === shipperCode),
    [shipperOptions, shipperCode],
  )
  const shipperNeedsCustomerName = Boolean(selectedShipper?.requireCustomerName)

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

  const fetchStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const [allRes, pendingRes, refundingRes] = await Promise.all([
        getOrderList({ page: 1, pageSize: 1 }),
        getOrderList({ status: ORDER_STATUS.PENDING_SHIP, page: 1, pageSize: 1 }),
        getOrderList({ status: ORDER_STATUS.REFUNDING, page: 1, pageSize: 1 }),
      ])
      setStats({
        total: allRes.total ?? 0,
        pendingShip: pendingRes.total ?? 0,
        refunding: refundingRes.total ?? 0,
      })
    } catch {
      // 错误已由 request 拦截器提示
    } finally {
      setStatsLoading(false)
    }
  }, [])

  const listParams = useMemo(() => {
    const params = { page, pageSize: PAGE_SIZE }
    if (queryStatus !== undefined && queryStatus !== null && queryStatus !== '') {
      params.status = queryStatus
    }
    if (queryOrderNo) {
      params.order_no = queryOrderNo
    }
    return params
  }, [page, queryOrderNo, queryStatus])

  useEffect(() => {
    let cancelled = false

    async function loadStats() {
      setStatsLoading(true)
      try {
        const [allRes, pendingRes, refundingRes] = await Promise.all([
          getOrderList({ page: 1, pageSize: 1 }),
          getOrderList({ status: ORDER_STATUS.PENDING_SHIP, page: 1, pageSize: 1 }),
          getOrderList({ status: ORDER_STATUS.REFUNDING, page: 1, pageSize: 1 }),
        ])
        if (!cancelled) {
          setStats({
            total: allRes.total ?? 0,
            pendingShip: pendingRes.total ?? 0,
            refunding: refundingRes.total ?? 0,
          })
        }
      } catch {
        // 错误已由 request 拦截器提示
      } finally {
        if (!cancelled) {
          setStatsLoading(false)
        }
      }
    }

    loadStats()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadOrders() {
      setTableLoading(true)
      try {
        const data = await getOrderList(listParams)
        if (!cancelled) {
          setOrders(data.list ?? [])
          setTotal(data.total ?? 0)
        }
      } catch {
        if (!cancelled) {
          setOrders([])
          setTotal(0)
        }
      } finally {
        if (!cancelled) {
          setTableLoading(false)
        }
      }
    }

    loadOrders()
    return () => {
      cancelled = true
    }
  }, [listParams, reloadToken])

  const handleAllCardClick = () => {
    setActiveCard(CARD_FILTER_ALL)
    setQueryStatus(undefined)
    setPage(1)
  }

  const handleStatusCardClick = (cardStatus) => {
    if (activeCard === cardStatus) {
      setActiveCard(CARD_FILTER_ALL)
      setQueryStatus(undefined)
    } else {
      setActiveCard(cardStatus)
      setQueryStatus(cardStatus)
    }
    setPage(1)
  }

  const handleSearch = () => {
    setQueryOrderNo(draftOrderNo.trim())
    setPage(1)
  }

  const handleReset = () => {
    setDraftProduct('')
    setDraftCustomer('')
    setDraftOrderNo('')
    setDraftDateRange(null)
    setQueryOrderNo('')
    setActiveCard(CARD_FILTER_ALL)
    setQueryStatus(undefined)
    setPage(1)
  }

  const refreshAll = async () => {
    await fetchStats()
    setReloadToken((token) => token + 1)
  }

  const openDetail = (record) => {
    navigate(`/orders/${record.id}`)
  }

  const openShipModal = (record) => {
    setShippingRecord(record)
    setShipperCode(undefined)
    setTrackingNo('')
    setCustomerName('')
    setShipDate(null)
    setShipOpen(true)
  }

  const handleShipSubmit = async () => {
    const isSelf = Number(shippingRecord?.express_way) === EXPRESS_WAY_SELF
    if (isSelf) {
      if (!shipDate) {
        message.warning('请选择预计送达日期')
        return
      }
    } else {
      if (!shipperCode) {
        message.warning('请选择快递公司')
        return
      }
      if (!trackingNo.trim()) {
        message.warning('请填写快递单号')
        return
      }
      if (shipperNeedsCustomerName && !customerName.trim()) {
        message.warning('该快递需填写寄件人手机尾号')
        return
      }
    }
    setShipSubmitting(true)
    try {
      if (isSelf) {
        await shipOrder(shippingRecord.id, {
          ship_time: shipDate.format('YYYY-MM-DD'),
        })
      } else {
        await shipOrder(shippingRecord.id, {
          shipper_code: shipperCode,
          tracking_no: trackingNo.trim(),
          ...(shipperNeedsCustomerName
            ? { customer_name: customerName.trim() }
            : {}),
        })
      }
      message.success(isSelf ? '排期成功' : '发货成功')
      setShipOpen(false)
      setShippingRecord(null)
      setShipperCode(undefined)
      setTrackingNo('')
      setCustomerName('')
      setShipDate(null)
      await refreshAll()
    } catch {
      // 错误已由 request 拦截器提示
    } finally {
      setShipSubmitting(false)
    }
  }

  const handleRefund = async (record) => {
    try {
      await updateOrderStatus(record.id, ORDER_STATUS.REFUNDED)
      message.success('退款处理完成')
      await refreshAll()
    } catch {
      // 错误已由 request 拦截器提示
    }
  }

  const handleConfirmDelivery = async (record) => {
    try {
      await confirmDelivery(record.id)
      message.success('已确认配送完成')
      await refreshAll()
    } catch {
      // 错误已由 request 拦截器提示
    }
  }

  const openWaybillModal = (record) => {
    setWaybillOrder(record)
    setWaybillOpen(true)
  }

  const columns = [
    {
      title: '订单号',
      dataIndex: 'order_no',
      key: 'order_no',
      width: 140,
      render: (orderNo, record) => (
        <button
          type="button"
          className={`${styles.orderLink} ${styles.orderNoCell}`}
          onClick={() => openDetail(record)}
        >
          {orderNo}
        </button>
      ),
    },
    {
      title: '日期',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (value) => formatDateTime(value),
    },
    {
      title: '买家',
      key: 'buyer',
      width: 180,
      render: (_, record) => {
        const addressText = formatAddress(record.address_snap)
        return (
          <div className={styles.buyerCell}>
            <p className={styles.buyerLine}>
              {formatBuyerLine(record.buyer_name, record.buyer_phone)}
            </p>
            <Tooltip title={addressText}>
              <p className={styles.buyerAddress}>{addressText}</p>
            </Tooltip>
          </div>
        )
      },
    },
    {
      title: '实付金额',
      dataIndex: 'pay_amount',
      key: 'pay_amount',
      width: 120,
      render: (value) => formatAmount(value),
    },
    {
      title: '支付状态',
      key: 'pay_status',
      width: 100,
      render: (_, record) => {
        const { pay } = getStatusDisplay(record.status)
        return <StatusBadge statusType={pay} />
      },
    },
    {
      title: '发货状态',
      key: 'ship_status',
      width: 100,
      render: (_, record) => {
        const { ship } = getStatusDisplay(record.status)
        return <StatusBadge statusType={ship} />
      },
    },
    {
      title: '商品',
      key: 'items',
      render: (_, record) => (
        <span className={styles.productName}>
          {formatItemsText(record.items_preview, record.items_count)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_, record) => {
        const actions = []
        const status = normalizeOrderStatus(record.status)

        if (status === ORDER_STATUS.PENDING_SHIP) {
          actions.push(
            <Button key="ship" type="link" className={styles.actionLink} onClick={() => openShipModal(record)}>
              去发货
            </Button>,
          )
        } else if (status === ORDER_STATUS.REFUNDING) {
          actions.push(
            <Popconfirm
              key="refund"
              title="确认同意退款？"
              description="此操作将把订单标记为已退款，且不可撤销。"
              okText="确认退款"
              cancelText="取消"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleRefund(record)}
            >
              <Button type="link" className={styles.actionLink}>
                退款处理
              </Button>
            </Popconfirm>,
          )
        } else if (status === ORDER_STATUS.PENDING_RECEIVE) {
          if (Number(record.express_way) === EXPRESS_WAY_SELF) {
            actions.push(
              <Popconfirm
                key="confirm-delivery"
                title="确认配送已完成？"
                description="确认后订单将标记为已完成。"
                okText="确认完成"
                cancelText="取消"
                onConfirm={() => handleConfirmDelivery(record)}
              >
                <Button type="link" className={styles.actionLink}>
                  确认配送完成
                </Button>
              </Popconfirm>,
            )
          } else {
            actions.push(
              <Button
                key="waybill"
                type="link"
                className={styles.actionLink}
                onClick={() => openWaybillModal(record)}
              >
                查看运单信息
              </Button>,
            )
          }
        } else {
          actions.push(
            <Button key="view" type="link" className={styles.actionLink} onClick={() => openDetail(record)}>
              查看
            </Button>,
          )
        }

        return <Space size={0} wrap>{actions}</Space>
      },
    },
  ]

  return (
    <PageLayout title="订单管理">
      <div className={styles.page}>
        <Spin spinning={statsLoading}>
          <div className={styles.statRow}>
            <StatCard label="今日" value={todayLabel} />
            <StatCard
              label="订单数"
              value={stats.total}
              clickable
              active={activeCard === CARD_FILTER_ALL}
              onClick={handleAllCardClick}
            />
            <StatCard
              label="待发货"
              value={stats.pendingShip}
              clickable
              active={activeCard === ORDER_STATUS.PENDING_SHIP}
              onClick={() => handleStatusCardClick(ORDER_STATUS.PENDING_SHIP)}
            />
            <StatCard
              label="退款中"
              value={stats.refunding}
              clickable
              active={activeCard === ORDER_STATUS.REFUNDING}
              onClick={() => handleStatusCardClick(ORDER_STATUS.REFUNDING)}
            />
          </div>
        </Spin>

        <div className={styles.filterPanel}>
          <div className={styles.filterForm}>
            <div className={styles.filterItem}>
              <span className={styles.filterLabel}>商品</span>
              <Tooltip title="暂不支持，接口未开放商品筛选">
                <Input
                  placeholder="商品名称"
                  value={draftProduct}
                  onChange={(event) => setDraftProduct(event.target.value)}
                  disabled
                />
              </Tooltip>
            </div>
            <div className={styles.filterItem}>
              <span className={styles.filterLabel}>客户</span>
              <Tooltip title="暂不支持，接口未开放客户筛选">
                <Input
                  placeholder="客户姓名/手机号"
                  value={draftCustomer}
                  onChange={(event) => setDraftCustomer(event.target.value)}
                  disabled
                />
              </Tooltip>
            </div>
            <div className={styles.filterItem}>
              <span className={styles.filterLabel}>订单号</span>
              <Input
                placeholder="精确匹配订单号"
                value={draftOrderNo}
                onChange={(event) => setDraftOrderNo(event.target.value)}
                onPressEnter={handleSearch}
                allowClear
              />
            </div>
            <div className={styles.filterItem}>
              <span className={styles.filterLabel}>下单时间</span>
              <Tooltip title="暂不支持，接口未开放时间筛选">
                <DatePicker.RangePicker
                  value={draftDateRange}
                  onChange={setDraftDateRange}
                  style={{ width: '100%' }}
                  disabled
                />
              </Tooltip>
            </div>
            <div className={styles.filterActions}>
              <Button type="primary" className={styles.filterButton} onClick={handleSearch}>
                查询
              </Button>
              <Button className={styles.filterButton} onClick={handleReset}>
                重置
              </Button>
            </div>
          </div>
        </div>

        <div className={styles.tablePanel}>
          <div className={styles.tableWrapper}>
            <Table
              rowKey="id"
              columns={columns}
              dataSource={orders}
              loading={tableLoading}
              locale={{ emptyText: <Empty description="暂无订单" /> }}
              scroll={{ x: 1100 }}
              pagination={{
                current: page,
                pageSize: PAGE_SIZE,
                total,
                showSizeChanger: false,
                showTotal: (count) => `共 ${count} 条`,
                onChange: (nextPage) => setPage(nextPage),
              }}
            />
          </div>
        </div>
      </div>

      <Modal
        title={Number(shippingRecord?.express_way) === EXPRESS_WAY_SELF ? '排期配送' : '发货'}
        open={shipOpen}
        onCancel={() => {
          setShipOpen(false)
          setShippingRecord(null)
          setShipperCode(undefined)
          setTrackingNo('')
          setCustomerName('')
          setShipDate(null)
        }}
        onOk={handleShipSubmit}
        confirmLoading={shipSubmitting}
        okText={Number(shippingRecord?.express_way) === EXPRESS_WAY_SELF ? '确认排期' : '确认发货'}
        destroyOnClose
      >
        <p>订单号：{shippingRecord?.order_no}</p>
        {Number(shippingRecord?.express_way) === EXPRESS_WAY_SELF ? (
          <div className={styles.filterItem}>
            <span className={styles.filterLabel}>预计送达</span>
            <DatePicker
              style={{ width: '100%' }}
              value={shipDate}
              onChange={setShipDate}
              placeholder="选择预计送达日期"
            />
          </div>
        ) : (
          <>
            <div className={styles.filterItem}>
              <span className={styles.filterLabel}>快递公司</span>
              <Select
                style={{ width: '100%' }}
                placeholder="请选择快递公司"
                value={shipperCode}
                onChange={setShipperCode}
                options={shipperOptions.map((item) => ({
                  label: item.name,
                  value: item.code,
                }))}
              />
            </div>
            <div className={styles.filterItem}>
              <span className={styles.filterLabel}>快递单号</span>
              <Input
                placeholder="请输入快递单号"
                value={trackingNo}
                onChange={(event) => setTrackingNo(event.target.value)}
                onPressEnter={handleShipSubmit}
              />
            </div>
            {shipperNeedsCustomerName ? (
              <div className={styles.filterItem}>
                <span className={styles.filterLabel}>手机尾号</span>
                <Input
                  placeholder="寄件人手机后 4 位"
                  value={customerName}
                  maxLength={4}
                  onChange={(event) => setCustomerName(event.target.value)}
                />
              </div>
            ) : null}
          </>
        )}
      </Modal>

      <Modal
        title="运单信息"
        open={waybillOpen}
        onCancel={() => {
          setWaybillOpen(false)
          setWaybillOrder(null)
        }}
        footer={[
          <Button key="close" onClick={() => setWaybillOpen(false)}>
            关闭
          </Button>,
        ]}
        destroyOnClose
      >
        {waybillOrder ? (
          <div className={styles.detailGrid}>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>订单号</span>
              <span className={styles.detailValue}>{waybillOrder.order_no}</span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>微信支付单号</span>
              <span className={styles.detailValue}>{waybillOrder.wx_pay_no || '—'}</span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>支付时间</span>
              <span className={styles.detailValue}>{formatDateTime(waybillOrder.pay_time)}</span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>发货状态</span>
              <span className={styles.detailValue}>
                <StatusBadge statusType={getStatusDisplay(waybillOrder.status).ship} />
              </span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>更新时间</span>
              <span className={styles.detailValue}>{formatDateTime(waybillOrder.updated_at)}</span>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageLayout>
  )
}
