import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FilterOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import {
  Button,
  Dropdown,
  Empty,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import PageLayout from '../../components/PageLayout'
import { MOCK_SKUS } from '../../services/product'
import useCategoryStore from '../../store/categoryStore'
import styles from './index.module.css'

const MOCK_PRODUCTS = [
  {
    id: '1',
    name: '工业级电动钻 GT-500',
    sku: 'HW-9902-X',
    status: 'active',
    inventory: 120,
    price: 299.0,
    type: '五金工具',
    supplier: '汇众工业',
    thumbnail: null,
  },
  {
    id: '2',
    name: '重型搬运推车 300KG',
    sku: 'LG-7721-M',
    status: 'pending',
    inventory: 0,
    price: 850.0,
    type: '物流设备',
    supplier: '捷力物流',
    thumbnail: null,
  },
  {
    id: '3',
    name: '人体工学办公椅 Pro',
    sku: 'OF-1044-B',
    status: 'active',
    inventory: 45,
    price: 1299.0,
    type: '办公家具',
    supplier: '宜居办公',
    thumbnail: null,
  },
  {
    id: '4',
    name: '大功率户外LED投光灯',
    sku: 'EL-5520-L',
    status: 'delisted',
    inventory: 8,
    price: 420.0,
    type: '电气照明',
    supplier: '雷士工业',
    thumbnail: null,
  },
  {
    id: '5',
    name: '加厚瓦楞纸箱 50型',
    sku: 'PK-2288-S',
    status: 'active',
    inventory: 2500,
    price: 2.5,
    type: '包装材料',
    supplier: '捷力物流',
    thumbnail: null,
  },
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

function ProductTab({ products, onDelete, onNavigate }) {
  const flatCategories = useCategoryStore((state) => state.flatCategories)

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState(undefined)
  const [selectedRowKeys, setSelectedRowKeys] = useState([])
  const [currentPage, setCurrentPage] = useState(1)

  const categoryOptions = useMemo(
    () =>
      flatCategories.map((item) => ({
        value: item.id,
        label: item.name,
      })),
    [flatCategories],
  )

  const filteredProducts = useMemo(() => {
    let result = products
    const keyword = search.trim().toLowerCase()

    if (typeFilter != null) {
      const category = flatCategories.find((item) => item.id === typeFilter)
      if (category) {
        result = result.filter((item) => item.type === category.name)
      }
    }

    if (!keyword) return result
    return result.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.sku.toLowerCase().includes(keyword),
    )
  }, [products, search, typeFilter, flatCategories])

  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredProducts.slice(start, start + PAGE_SIZE)
  }, [filteredProducts, currentPage])

  const columns = [
    {
      title: '缩略图',
      dataIndex: 'thumbnail',
      key: 'thumbnail',
      width: 72,
      render: (thumbnail, record) =>
        thumbnail ? (
          <img src={thumbnail} alt={record.name} className={styles.thumbnail} />
        ) : (
          <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
        ),
    },
    {
      title: '产品名称',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <button
          type="button"
          className={styles.productName}
          onClick={() => onNavigate(`/products/${record.id}`)}
        >
          {name}
        </button>
      ),
    },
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
      dataIndex: 'price',
      key: 'price',
      width: 120,
      render: (price) => formatPrice(price),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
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
            placeholder="搜索产品名称、SKU或供应商"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setCurrentPage(1)
            }}
          />
          <Select
            className={styles.typeFilter}
            placeholder="类型"
            allowClear
            options={categoryOptions}
            value={typeFilter}
            onChange={(value) => {
              setTypeFilter(value)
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
          dataSource={paginatedProducts}
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
          }}
          pagination={{
            current: currentPage,
            pageSize: PAGE_SIZE,
            total: filteredProducts.length,
            showSizeChanger: false,
            onChange: (page) => setCurrentPage(page),
            showTotal: (total, range) => `显示 ${range[0]}-${range[1]} / 共 ${total} 项`,
          }}
        />
      </div>
    </>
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
          onClick={() => onNavigate(`/products/${record.product_id}`)}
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
            onClick={() => onNavigate(`/products/${record.product_id}`)}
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
  const [products, setProducts] = useState(MOCK_PRODUCTS)
  const [skus, setSkus] = useState(MOCK_SKUS)

  const categoryTree = useCategoryStore((state) => state.categoryTree)
  const loadCategories = useCategoryStore((state) => state.loadCategories)

  useEffect(() => {
    if (categoryTree.length === 0) {
      loadCategories()
    }
  }, [categoryTree.length, loadCategories])

  const handleDeleteProduct = (id) => {
    setProducts((prev) => prev.filter((item) => item.id !== id))
  }

  const handleDeleteSku = (id) => {
    setSkus((prev) => prev.filter((item) => item.id !== id))
  }

  const tabItems = [
    {
      key: 'product',
      label: '产品',
      children: (
        <ProductTab
          products={products}
          onDelete={handleDeleteProduct}
          onNavigate={navigate}
        />
      ),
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
