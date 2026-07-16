import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FileOutlined,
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
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Tree,
  Upload,
  message,
} from 'antd'
import PageLayout from '../../components/PageLayout'
import {
  batchDeleteProducts,
  batchImportProducts,
  deleteProduct,
  deleteSku,
  downloadImportTemplate,
  formatProductDisplayName,
  formatProductPriceRange,
  getProductList,
  getSkuList,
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
  const [importOpen, setImportOpen] = useState(false)
  const [importCategoryId, setImportCategoryId] = useState(undefined)
  const [importFile, setImportFile] = useState(null)
  const [importSubmitting, setImportSubmitting] = useState(false)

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

  const handleBulkMenuClick = async ({ key }) => {
    if (key !== 'delete') {
      message.info('批量上下架接口尚未开放')
      return
    }
    if (selectedRowKeys.length === 0) return
    Modal.confirm({
      title: '确认批量删除？',
      content: `将删除选中的 ${selectedRowKeys.length} 个商品（含关联 SKU）`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          const result = await batchDeleteProducts({
            ids: selectedRowKeys.map(Number),
            cascade: true,
          })
          const okCount = result?.successIds?.length ?? selectedRowKeys.length
          const failCount = result?.failed?.length ?? 0
          message.success(
            failCount > 0
              ? `已删除 ${okCount} 个，失败 ${failCount} 个`
              : `已删除 ${okCount} 个商品`,
          )
          setSelectedRowKeys([])
          fetchProducts()
        } catch (error) {
          message.error(error?.message || '批量删除失败')
        }
      },
    })
  }

  const leafCategoryOptions = useMemo(() => {
    const options = []
    for (const parent of categoryTree || []) {
      for (const child of parent.children || []) {
        options.push({
          value: child.id,
          label: `${parent.name} › ${child.name}`,
        })
      }
    }
    return options
  }, [categoryTree])

  const handleDownloadTemplate = async () => {
    if (!importCategoryId) {
      message.warning('请先选择二级分类')
      return
    }
    try {
      const blob = await downloadImportTemplate(importCategoryId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `product-import-template-${importCategoryId}.xlsx`
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      message.error(error?.message || '模板下载失败')
    }
  }

  const handleImportSubmit = async () => {
    if (!importCategoryId) {
      message.warning('请选择二级分类')
      return
    }
    if (!importFile) {
      message.warning('请上传 Excel 文件')
      return
    }
    setImportSubmitting(true)
    try {
      const result = await batchImportProducts({
        categoryId: importCategoryId,
        file: importFile,
      })
      const successCount = result?.successCount ?? result?.created?.length ?? 0
      const failCount = result?.failed?.length ?? 0
      message.success(
        failCount > 0
          ? `导入完成：成功 ${successCount}，失败 ${failCount}`
          : `导入成功 ${successCount} 条`,
      )
      setImportOpen(false)
      setImportFile(null)
      fetchProducts()
    } catch (error) {
      message.error(error?.message || '导入失败')
    } finally {
      setImportSubmitting(false)
    }
  }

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
            <Button icon={<FileOutlined />} onClick={() => setImportOpen(true)}>
              批量导入
            </Button>
            <Dropdown
              menu={{ items: bulkMenuItems, onClick: handleBulkMenuClick }}
              trigger={['click']}
            >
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

      <Modal
        title="批量导入商品"
        open={importOpen}
        onCancel={() => {
          setImportOpen(false)
          setImportFile(null)
        }}
        onOk={handleImportSubmit}
        confirmLoading={importSubmitting}
        okText="开始导入"
        destroyOnClose
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <div style={{ marginBottom: 8 }}>二级分类</div>
            <Select
              style={{ width: '100%' }}
              placeholder="请选择二级分类"
              options={leafCategoryOptions}
              value={importCategoryId}
              onChange={setImportCategoryId}
              showSearch
              optionFilterProp="label"
            />
          </div>
          <Button onClick={handleDownloadTemplate} disabled={!importCategoryId}>
            下载导入模板
          </Button>
          <Upload
            accept=".xlsx,.xls"
            maxCount={1}
            beforeUpload={(file) => {
              setImportFile(file)
              return false
            }}
            onRemove={() => setImportFile(null)}
            fileList={
              importFile
                ? [
                    {
                      uid: '-1',
                      name: importFile.name,
                      status: 'done',
                      originFileObj: importFile,
                    },
                  ]
                : []
            }
          >
            <Button icon={<FileOutlined />}>选择 Excel 文件</Button>
          </Upload>
        </Space>
      </Modal>
    </div>
  )
}

function SkuTab({ onNavigate }) {
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [skus, setSkus] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState([])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setKeyword(keywordInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput])

  const fetchSkus = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, pageSize: PAGE_SIZE }
      if (keyword) params.keyword = keyword
      const res = await getSkuList(params)
      setSkus(res.list ?? [])
      setTotal(res.total ?? 0)
    } catch {
      setSkus([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [keyword, page])

  useEffect(() => {
    fetchSkus()
  }, [fetchSkus])

  const handleDelete = async (id) => {
    try {
      await deleteSku(id)
      message.success('SKU 已删除')
      fetchSkus()
    } catch (error) {
      message.error(error?.message || '删除失败，请重试')
    }
  }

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
          {productName || '—'}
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
          {Object.entries(attributes || {}).map(([key, value], index) => (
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
      render: (price) => formatPrice(Number(price) || 0),
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: 140,
      render: (stock) => {
        const meta = getStockMeta(Number(stock) || 0)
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
        Number(isDefault) === 1 ? (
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
        const meta = SKU_STATUS_MAP[status] || SKU_STATUS_MAP[0]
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
            onConfirm={() => handleDelete(record.id)}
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

  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <Input
            className={styles.searchInput}
            placeholder="搜索SKU编码或产品名称"
            prefix={<SearchOutlined />}
            allowClear
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.tableWrapper}>
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={skus}
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
          }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total,
            showSizeChanger: false,
            onChange: setPage,
            showTotal: (count, range) => `显示 ${range[0]}-${range[1]} / 共 ${count} 项`,
          }}
          locale={{ emptyText: <Empty description="暂无 SKU 数据" /> }}
        />
      </div>
    </>
  )
}

export default function Products() {
  const navigate = useNavigate()

  const tabItems = [
    {
      key: 'product',
      label: '产品',
      children: <ProductTab onNavigate={navigate} />,
    },
    {
      key: 'sku',
      label: 'SKU',
      children: <SkuTab onNavigate={navigate} />,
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
