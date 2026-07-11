import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FileOutlined,
  FilterOutlined,
  FolderOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import {
  Alert,
  Button,
  Dropdown,
  Empty,
  Input,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Tree,
  message,
} from 'antd'
import PageLayout from '../../components/PageLayout'
import {
  deleteProduct,
  deleteSku,
  formatProductDisplayName,
  formatProductPriceRange,
  getProductList,
  MOCK_SKUS,
  resolveCategoryBreadcrumb,
} from '../../services/product'
import useCategoryStore from '../../store/categoryStore'
import styles from './index.module.css'

const ALL_PRODUCTS_KEY = '__all__'

const STATUS_FILTER_OPTIONS = [
  { value: '', label: '全部' },
  { value: 1, label: '销售中' },
  { value: 0, label: '待上架' },
  { value: 'delisted', label: '已下架' },
]

const SKU_STATUS_MAP = {
  1: { label: '销售中', className: styles.statusActive },
  0: { label: '已下架', className: styles.statusDelisted },
}

const ATTRIBUTE_TAG_COLORS = ['blue', 'green', 'orange', 'purple', 'cyan']

const PRODUCT_STATUS_MAP = {
  active: { label: '销售中', className: styles.statusActive },
  pending: { label: '待上架', className: styles.statusPending },
  delisted: { label: '已下架', className: styles.statusDelisted },
}

const PAGE_SIZE = 20

function formatPrice(value) {
  return `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function getInventoryMeta(inventory) {
  if (inventory === 0) {
    return { dotClass: styles.dotOut, text: '0件在库 (缺货)' }
  }
  if (inventory < 10) {
    return { dotClass: styles.dotLow, text: `${inventory}件在库 (缺货)` }
  }
  return { dotClass: styles.dotNormal, text: `${inventory.toLocaleString('zh-CN')}件在库` }
}

function getStockMeta(stock) {
  if (stock === 0) {
    return { dotClass: styles.dotOut, text: '0件（缺货）' }
  }
  if (stock < 10) {
    return { dotClass: styles.dotLow, text: `${stock}件（缺货）` }
  }
  return { dotClass: styles.dotNormal, text: `${stock.toLocaleString('zh-CN')}件` }
}

function buildCategoryTreeData(tree) {
  return [
    {
      key: ALL_PRODUCTS_KEY,
      title: '全部产品',
      icon: <FolderOutlined />,
      isLeaf: true,
    },
    ...(tree || []).map((parent) => ({
      key: String(parent.id),
      title: parent.name,
      icon: <FolderOutlined />,
      level: 1,
      children: (parent.children || []).map((child) => ({
        key: String(child.id),
        title: child.name,
        icon: <FileOutlined />,
        level: 2,
        isLeaf: true,
      })),
    })),
  ]
}

function ProductTab({ onNavigate }) {
  const categoryTree = useCategoryStore((state) => state.categoryTree)
  const loadCategories = useCategoryStore((state) => state.loadCategories)

  const [keywordInput, setKeywordInput] = useState('')
  const [query, setQuery] = useState({
    keyword: '',
    status: '',
    categoryId: null,
    page: 1,
  })
  const [selectedCategoryKey, setSelectedCategoryKey] = useState(ALL_PRODUCTS_KEY)
  const [expandedKeys, setExpandedKeys] = useState([])
  const [treeCollapsed, setTreeCollapsed] = useState(false)
  const [categoryTreeLoading, setCategoryTreeLoading] = useState(true)
  const [categoryTreeError, setCategoryTreeError] = useState(null)

  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState([])

  const requestParams = useMemo(() => {
    const params = {
      page: query.page,
      pageSize: PAGE_SIZE,
    }
    if (query.keyword) {
      params.keyword = query.keyword
    }
    if (query.status !== '' && query.status != null) {
      params.status = query.status
    }
    if (query.categoryId != null) {
      params.category_id = query.categoryId
    }
    return params
  }, [query])

  const showCategoryColumn = useMemo(() => {
    if (selectedCategoryKey === ALL_PRODUCTS_KEY) return true
    return categoryTree.some((parent) => String(parent.id) === selectedCategoryKey)
  }, [selectedCategoryKey, categoryTree])

  const treeData = useMemo(() => buildCategoryTreeData(categoryTree), [categoryTree])

  useEffect(() => {
    let cancelled = false

    async function loadTree() {
      setCategoryTreeLoading(true)
      setCategoryTreeError(null)
      try {
        await loadCategories()
        if (cancelled) return
        const tree = useCategoryStore.getState().categoryTree
        if (!Array.isArray(tree)) {
          throw new Error('分类数据格式错误')
        }
      } catch {
        if (!cancelled) {
          setCategoryTreeError('分类加载失败，请刷新重试')
        }
      } finally {
        if (!cancelled) {
          setCategoryTreeLoading(false)
        }
      }
    }

    loadTree()
    return () => {
      cancelled = true
    }
  }, [loadCategories])

  useEffect(() => {
    if (categoryTree.length > 0) {
      setExpandedKeys(categoryTree.map((node) => String(node.id)))
    }
  }, [categoryTree])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery((prev) => {
        const nextKeyword = keywordInput.trim()
        if (prev.keyword === nextKeyword) return prev
        return { ...prev, keyword: nextKeyword, page: 1 }
      })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput])

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getProductList(requestParams)
      setProducts(res.list ?? [])
      setTotal(res.total ?? 0)
    } catch {
      setProducts([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [requestParams])

  useEffect(() => {
    if (categoryTreeLoading) return undefined
    if (categoryTreeError && categoryTree.length === 0) return undefined
    fetchProducts()
    return undefined
  }, [fetchProducts, categoryTreeLoading, categoryTreeError, categoryTree.length])

  const handleDeleteProduct = useCallback(async (id) => {
    try {
      await deleteProduct(id)
      message.success('产品已删除')
      fetchProducts()
    } catch (error) {
      message.error(error?.message || '删除失败，请重试')
    }
  }, [fetchProducts])

  const handleCategorySelect = (keys) => {
    if (!keys?.length) return
    const key = keys[0]
    setSelectedCategoryKey(key)
    setQuery((prev) => ({
      ...prev,
      page: 1,
      categoryId: key === ALL_PRODUCTS_KEY ? null : Number(key),
    }))
  }

  const columns = useMemo(() => {
    const baseColumns = [
      {
        title: '缩略图',
        dataIndex: 'thumbnail',
        key: 'thumbnail',
        width: 72,
        render: (thumbnail, record) => {
          const displayName = formatProductDisplayName(record.brand_name, record.product_name)
          return thumbnail ? (
            <img src={thumbnail} alt={displayName} className={styles.thumbnail} />
          ) : (
            <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
          )
        },
      },
      {
        title: '产品名称',
        dataIndex: 'name',
        key: 'name',
        render: (_, record) => {
          const displayName = formatProductDisplayName(record.brand_name, record.product_name)
          return (
            <button
              type="button"
              className={styles.productName}
              onClick={() => onNavigate(`/products/edit/${record.id}`)}
            >
              {displayName}
            </button>
          )
        },
      },
    ]

    if (showCategoryColumn) {
      baseColumns.push({
        title: '分类',
        dataIndex: 'category_id',
        key: 'category',
        width: 180,
        render: (categoryId) => (
          <span className={styles.categoryBreadcrumb}>
            {resolveCategoryBreadcrumb(categoryId, categoryTree)}
          </span>
        ),
      })
    }

    baseColumns.push(
      {
        title: '状态',
        dataIndex: 'status',
        key: 'status',
        width: 100,
        render: (status) => {
          const meta = PRODUCT_STATUS_MAP[status]
          return (
            <span className={`${styles.statusBadge} ${meta.className}`}>{meta.label}</span>
          )
        },
      },
      {
        title: '库存',
        dataIndex: 'inventory',
        key: 'inventory',
        width: 140,
        render: (inventory) => {
          const meta = getInventoryMeta(inventory)
          return (
            <span className={styles.inventoryCell}>
              <span className={`${styles.inventoryDot} ${meta.dotClass}`} aria-hidden="true" />
              {meta.text}
            </span>
          )
        },
      },
      {
        title: '价格',
        dataIndex: 'priceLabel',
        key: 'price',
        width: 160,
        render: (_, record) =>
          record.priceLabel ??
          formatProductPriceRange(record.minPriceFen, record.maxPriceFen),
      },
      {
        title: '供应商',
        dataIndex: 'supplier',
        key: 'supplier',
        width: 120,
      },
      {
        title: '操作',
        key: 'actions',
        width: 100,
        render: (_, record) => (
          <Space size={4}>
            <Button
              type="text"
              className={styles.actionBtn}
              icon={<EditOutlined />}
              aria-label="编辑"
              onClick={() => onNavigate(`/products/edit/${record.id}`)}
            />
            <Popconfirm
              title="确定要删除该产品吗？"
              okText="确定"
              cancelText="取消"
              onConfirm={() => handleDeleteProduct(record.id)}
            >
              <Button
                type="text"
                className={styles.actionBtn}
                icon={<DeleteOutlined />}
                aria-label="删除"
              />
            </Popconfirm>
          </Space>
        ),
      },
    )

    return baseColumns
  }, [categoryTree, handleDeleteProduct, onNavigate, showCategoryColumn])

  const bulkMenuItems = [
    { key: 'publish', label: '批量上架', disabled: selectedRowKeys.length === 0 },
    { key: 'unpublish', label: '批量下架', disabled: selectedRowKeys.length === 0 },
    { key: 'delete', label: '批量删除', disabled: selectedRowKeys.length === 0 },
  ]

  return (
    <div className={styles.productLayout}>
      {!treeCollapsed ? (
        <aside className={styles.categorySidebar}>
          <div className={styles.categorySidebarHeader}>
            <span className={styles.categorySidebarTitle}>产品分类</span>
            <Button
              type="text"
              className={styles.treeCollapseBtn}
              icon={<MenuFoldOutlined />}
              aria-label="收起分类树"
              onClick={() => setTreeCollapsed(true)}
            />
          </div>
          <Spin spinning={categoryTreeLoading}>
            {categoryTreeError && categoryTree.length === 0 ? (
              <Alert type="error" message={categoryTreeError} showIcon className={styles.treeError} />
            ) : (
              <Tree
                blockNode
                showIcon
                selectedKeys={[selectedCategoryKey]}
                expandedKeys={expandedKeys}
                treeData={treeData}
                className={styles.categoryTree}
                onExpand={setExpandedKeys}
                onSelect={handleCategorySelect}
              />
            )}
          </Spin>
        </aside>
      ) : null}

      <div className={styles.productMain}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            {treeCollapsed ? (
              <Button
                type="text"
                className={styles.treeExpandBtn}
                icon={<MenuUnfoldOutlined />}
                aria-label="展开分类树"
                onClick={() => setTreeCollapsed(false)}
              />
            ) : null}
            <Input
              className={styles.searchInput}
              placeholder="搜索产品名称、SKU或供应商"
              prefix={<SearchOutlined />}
              allowClear
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
            />
            <Select
              className={styles.statusFilter}
              placeholder="状态"
              allowClear
              options={STATUS_FILTER_OPTIONS}
              value={query.status === '' ? undefined : query.status}
              onChange={(value) => {
                setQuery((prev) => ({
                  ...prev,
                  status: value ?? '',
                  page: 1,
                }))
              }}
            />
          </div>
          <div className={styles.toolbarRight}>
            <Dropdown menu={{ items: bulkMenuItems }} trigger={['click']}>
              <Button>批量操作</Button>
            </Dropdown>
            <Button
              type="text"
              className={styles.exportBtn}
              icon={<DownloadOutlined />}
              aria-label="下载导出"
            />
          </div>
        </div>

        <div className={styles.tableWrapper}>
          <Table
            rowKey="id"
            loading={loading}
            columns={columns}
            dataSource={products}
            rowSelection={{
              selectedRowKeys,
              onChange: setSelectedRowKeys,
            }}
            pagination={{
              current: query.page,
              pageSize: PAGE_SIZE,
              total,
              showSizeChanger: false,
              onChange: (page) => {
                setQuery((prev) => ({ ...prev, page }))
              },
              showTotal: (count, range) => `显示 ${range[0]}-${range[1]} / 共 ${count} 项`,
            }}
          />
        </div>
      </div>
    </div>
  )
}

function SkuTab({ skus, onDelete, onNavigate }) {
  const [search, setSearch] = useState('')
  const [selectedRowKeys, setSelectedRowKeys] = useState([])
  const [currentPage, setCurrentPage] = useState(1)

  const filteredSkus = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return skus
    return skus.filter(
      (item) =>
        item.sku_code.toLowerCase().includes(keyword) ||
        item.product_name.toLowerCase().includes(keyword),
    )
  }, [skus, search])

  const paginatedSkus = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredSkus.slice(start, start + PAGE_SIZE)
  }, [filteredSkus, currentPage])

  const columns = [
    {
      title: 'SKU编码',
      dataIndex: 'sku_code',
      key: 'sku_code',
      width: 180,
      render: (skuCode) => <span className={styles.skuCode}>{skuCode}</span>,
    },
    {
      title: '图片',
      dataIndex: 'image',
      key: 'image',
      width: 72,
      render: (image, record) =>
        image ? (
          <img src={image} alt={record.sku_code} className={styles.thumbnail} />
        ) : (
          <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
        ),
    },
    {
      title: '所属产品',
      dataIndex: 'product_name',
      key: 'product_name',
      render: (productName, record) => (
        <button
          type="button"
          className={styles.productLink}
          onClick={() => onNavigate(`/products/edit/${record.product_id}`)}
        >
          {productName}
        </button>
      ),
    },
    {
      title: '规格',
      dataIndex: 'attributes',
      key: 'attributes',
      width: 220,
      render: (attributes) => (
        <Space size={[4, 4]} wrap className={styles.attributeTags}>
          {Object.entries(attributes).map(([key, value], index) => (
            <Tag key={key} color={ATTRIBUTE_TAG_COLORS[index % ATTRIBUTE_TAG_COLORS.length]}>
              {key}: {value}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: '价格',
      dataIndex: 'price',
      key: 'price',
      width: 120,
      render: (price) => formatPrice(price),
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: 140,
      render: (stock) => {
        const meta = getStockMeta(stock)
        return (
          <span className={styles.inventoryCell}>
            <span className={`${styles.inventoryDot} ${meta.dotClass}`} aria-hidden="true" />
            {meta.text}
          </span>
        )
      },
    },
    {
      title: '默认SKU',
      dataIndex: 'is_default',
      key: 'is_default',
      width: 100,
      render: (isDefault) =>
        isDefault ? (
          <Tag color="blue">默认</Tag>
        ) : (
          <span className={styles.defaultNo}>否</span>
        ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => {
        const meta = SKU_STATUS_MAP[status]
        return (
          <span className={`${styles.statusBadge} ${meta.className}`}>{meta.label}</span>
        )
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Space size={4}>
          <Button
            type="text"
            className={styles.actionBtn}
            icon={<EditOutlined />}
            aria-label="编辑"
            onClick={() => onNavigate(`/products/edit/${record.product_id}`)}
          />
          <Popconfirm
            title="确定要删除该 SKU 吗？"
            okText="确定"
            cancelText="取消"
            onConfirm={() => onDelete(record.id)}
          >
            <Button
              type="text"
              className={styles.actionBtn}
              icon={<DeleteOutlined />}
              aria-label="删除"
            />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const bulkMenuItems = [
    { key: 'publish', label: '批量上架', disabled: selectedRowKeys.length === 0 },
    { key: 'unpublish', label: '批量下架', disabled: selectedRowKeys.length === 0 },
    { key: 'delete', label: '批量删除', disabled: selectedRowKeys.length === 0 },
  ]

  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <Input
            className={styles.searchInput}
            placeholder="搜索SKU编码或产品名称"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setCurrentPage(1)
            }}
          />
          <Button icon={<FilterOutlined />}>筛选</Button>
        </div>
        <div className={styles.toolbarRight}>
          <Dropdown menu={{ items: bulkMenuItems }} trigger={['click']}>
            <Button>批量操作</Button>
          </Dropdown>
          <Button
            type="text"
            className={styles.exportBtn}
            icon={<DownloadOutlined />}
            aria-label="下载导出"
          />
        </div>
      </div>

      <div className={styles.tableWrapper}>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={paginatedSkus}
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
          }}
          pagination={{
            current: currentPage,
            pageSize: PAGE_SIZE,
            total: filteredSkus.length,
            showSizeChanger: false,
            onChange: (page) => setCurrentPage(page),
            showTotal: (total, range) => `显示 ${range[0]}-${range[1]} / 共 ${total} 项`,
          }}
        />
      </div>
    </>
  )
}

export default function Products() {
  const navigate = useNavigate()
  const [skus, setSkus] = useState(MOCK_SKUS)

  const handleDeleteSku = async (id) => {
    try {
      await deleteSku(id)
      setSkus((prev) => prev.filter((item) => item.id !== id))
      message.success('SKU 已删除')
    } catch (error) {
      message.error(error?.message || '删除失败，请重试')
    }
  }

  const tabItems = [
    {
      key: 'product',
      label: '产品',
      children: <ProductTab onNavigate={navigate} />,
    },
    {
      key: 'sku',
      label: 'SKU',
      children: (
        <SkuTab skus={skus} onDelete={handleDeleteSku} onNavigate={navigate} />
      ),
    },
    {
      key: 'type',
      label: '类型',
      children: <Empty description="暂未开发" />,
    },
  ]

  return (
    <PageLayout
      title="产品管理"
      actions={
        <Button type="primary" onClick={() => navigate('/products/add')}>
          + 添加产品
        </Button>
      }
    >
      <div className={styles.panel}>
        <Tabs defaultActiveKey="product" items={tabItems} />
      </div>
    </PageLayout>
  )
}
