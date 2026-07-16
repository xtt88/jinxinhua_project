import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftOutlined,
  BoldOutlined,
  CloseOutlined,
  InboxOutlined,
  ItalicOutlined,
  LinkOutlined,
  OrderedListOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
} from '@ant-design/icons'
import {
  App,
  Button,
  Cascader,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tooltip,
  Upload,
} from 'antd'
import PageLayout from '../../../components/PageLayout'
import { USE_MOCK } from '../../../config/api'
import {
  createProduct,
  createSku,
  deleteSku,
  getProductById,
  updateProduct,
  updateProductStatus,
  updateSku,
} from '../../../services/product'
import { resolveUploadFileUrl, uploadImage } from '../../../services/upload'
import useCategoryStore from '../../../store/categoryStore'
import styles from './index.module.css'

const { TextArea } = Input
const { Dragger } = Upload

const MAX_IMAGES = 10
const VISIBLE_THUMBNAILS = 4
const PRODUCT_STATUS_OPTIONS = [
  { value: 1, label: '销售中' },
  { value: 0, label: '待上架' },
]

/** 新建产品保存后跳转编辑页时，跨 Route remount 传递「可创建 SKU」提示标记 */
let pendingSkuHintAfterCreate = false

/** 级联选择器「不限」选项 value，勿与真实分类 ID 混用 */
const CATEGORY_UNLIMITED_VALUE = '__UNLIMITED__'

const CATEGORY_PATH_RULES = [
  { required: true, message: '请选择完整的产品类型' },
  {
    validator: (_, value) => {
      if (!Array.isArray(value) || value.length < 2) {
        return Promise.reject(new Error('请选择完整的产品类型'))
      }
      const level2 = value[1]
      if (level2 === undefined || level2 === null || level2 === '') {
        return Promise.reject(new Error('请选择完整的产品类型'))
      }
      return Promise.resolve()
    },
  },
]

function yuanToFen(yuan) {
  return Math.round(Number(yuan) * 100)
}

function fenToYuan(fen) {
  return Number(fen) / 100
}

function formatSpecCombo(attributes) {
  const entries = Object.entries(attributes || {})
  if (entries.length === 0) return '—'
  return entries.map(([key, value]) => `${key}:${value}`).join(' / ')
}

function formatPrice(yuan) {
  return Number(yuan).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function findCategoryNode(tree, categoryId) {
  if (!categoryId) return null
  for (const node of tree || []) {
    if (node.id === categoryId) return node
    for (const child of node.children || []) {
      if (child.id === categoryId) return child
    }
  }
  return null
}

function getSchemaKeysFromCategory(category) {
  const keys = category?.attribute_schema?.keys
  return Array.isArray(keys) ? keys : []
}

function buildAttributesPayload(requiredSpecs, extraSpecs) {
  const attributes = {}
  for (const field of requiredSpecs || []) {
    if (field?.key && field?.value?.trim()) {
      attributes[field.key] = field.value.trim()
    }
  }
  for (const field of extraSpecs || []) {
    const key = field?.key?.trim()
    if (key && field?.value?.trim()) {
      attributes[key] = field.value.trim()
    }
  }
  return attributes
}

/** 与后端 SKU 唯一约束一致：同一商品下规格键值组合不可重复 */
function isSameAttributes(a, b) {
  const left = a || {}
  const right = b || {}
  const leftKeys = Object.keys(left).sort()
  const rightKeys = Object.keys(right).sort()
  if (leftKeys.length !== rightKeys.length) return false
  return leftKeys.every(
    (key, index) =>
      key === rightKeys[index] && String(left[key]) === String(right[key]),
  )
}

function createExtraSpecKeyRules(form, fieldIndex) {
  return [
    {
      validator: (_, key) => {
        const trimmedKey = key?.trim?.() || ''
        const rowValue = form.getFieldValue(['extraSpecs', fieldIndex, 'value'])?.trim?.() || ''

        if (!trimmedKey && !rowValue) {
          return Promise.resolve()
        }
        if (!trimmedKey || !rowValue) {
          return Promise.reject(new Error('规格名和规格值需同时填写'))
        }

        const requiredKeys = (form.getFieldValue('requiredSpecs') || [])
          .map((row) => row?.key)
          .filter(Boolean)
        if (requiredKeys.includes(trimmedKey)) {
          return Promise.reject(new Error('规格名重复'))
        }

        const extraSpecs = form.getFieldValue('extraSpecs') || []
        const hasDuplicate = extraSpecs.some(
          (row, index) => index !== fieldIndex && row?.key?.trim() === trimmedKey,
        )
        if (hasDuplicate) {
          return Promise.reject(new Error('规格名重复'))
        }

        return Promise.resolve()
      },
    },
  ]
}

function createExtraSpecValueRules(form, fieldIndex) {
  return [
    {
      validator: (_, value) => {
        const trimmedValue = value?.trim?.() || ''
        const rowKey = form.getFieldValue(['extraSpecs', fieldIndex, 'key'])?.trim?.() || ''

        if (!trimmedValue && !rowKey) {
          return Promise.resolve()
        }
        if (!trimmedValue || !rowKey) {
          return Promise.reject(new Error('规格名和规格值需同时填写'))
        }

        return Promise.resolve()
      },
    },
  ]
}

function treeToCascaderOptions(tree) {
  return (tree || []).map((node) => {
    const childOptions = (node.children || []).map((child) => ({
      value: child.id,
      label: child.name,
    }))
    return {
      value: node.id,
      label: node.name,
      children: [{ value: CATEGORY_UNLIMITED_VALUE, label: '不限' }, ...childOptions],
    }
  })
}

// 临时方案：选"不限"时直接用一级分类 ID
// TODO: 待后端确认 category_id 语义后可能需要调整
function resolveCategoryId(selectedPath) {
  const [level1Id, level2Value] = selectedPath
  if (level2Value === CATEGORY_UNLIMITED_VALUE) {
    return level1Id
  }
  return level2Value
}

function buildCategoryPath(tree, categoryId) {
  if (!categoryId) return []
  for (const node of tree || []) {
    if (node.id === categoryId) {
      return [node.id, CATEGORY_UNLIMITED_VALUE]
    }
    for (const child of node.children || []) {
      if (child.id === categoryId) {
        return [node.id, child.id]
      }
    }
  }
  return [categoryId]
}

function resolveEffectiveCategoryPath(categoryPath, loadedCategoryId, categoryTree) {
  if (Array.isArray(categoryPath) && categoryPath.length >= 2) {
    return categoryPath
  }
  if (loadedCategoryId && categoryTree.length > 0) {
    return buildCategoryPath(categoryTree, loadedCategoryId)
  }
  return []
}

export default function AddProduct() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { message, modal } = App.useApp()
  const isEdit = !!id
  const [form] = Form.useForm()
  const [skuForm] = Form.useForm()
  const descriptionRef = useRef(null)

  const [activeTab, setActiveTab] = useState('single')
  const categoryTree = useCategoryStore((state) => state.categoryTree)
  const loadingCategories = useCategoryStore((state) => state.loading)
  const loadCategories = useCategoryStore((state) => state.loadCategories)
  const [loadingProduct, setLoadingProduct] = useState(isEdit)
  const [loadedCategoryId, setLoadedCategoryId] = useState(null)

  const [productId, setProductId] = useState(null)
  const [mainImages, setMainImages] = useState([])
  const [uploading, setUploading] = useState(false)
  const [savingProduct, setSavingProduct] = useState(false)

  const [skus, setSkus] = useState([])
  const [skuPanelOpen, setSkuPanelOpen] = useState(false)
  const [editingSku, setEditingSku] = useState(null)
  const [skuPrice, setSkuPrice] = useState(null)
  const [skuStock, setSkuStock] = useState(null)
  const [savingSku, setSavingSku] = useState(false)

  const [imageScrollOffset, setImageScrollOffset] = useState(0)
  const [imagePreviewIndex, setImagePreviewIndex] = useState(null)
  const [isDirty, setIsDirty] = useState(false)
  const [cancelModalOpen, setCancelModalOpen] = useState(false)

  const imagePreviewOpen =
    imagePreviewIndex !== null && mainImages.length > 0

  const productStatus = Form.useWatch('status', form)
  const categoryPath = Form.useWatch('category_path', form)

  const effectiveCategoryPath = useMemo(
    () => resolveEffectiveCategoryPath(categoryPath, loadedCategoryId, categoryTree),
    [categoryPath, loadedCategoryId, categoryTree],
  )

  const schemaKeys = useMemo(() => {
    if (effectiveCategoryPath[1] === CATEGORY_UNLIMITED_VALUE) {
      return []
    }
    const categoryId = resolveCategoryId(effectiveCategoryPath)
    if (!categoryId) return []
    const category = findCategoryNode(categoryTree, categoryId)
    return getSchemaKeysFromCategory(category)
  }, [categoryTree, effectiveCategoryPath])

  const watchedRequiredSpecs = Form.useWatch('requiredSpecs', skuForm) || []
  const watchedExtraSpecs = Form.useWatch('extraSpecs', skuForm) || []

  const specPreview = useMemo(() => {
    const parts = []
    for (const row of watchedRequiredSpecs) {
      if (row?.key && row?.value?.trim()) {
        parts.push(`${row.key}:${row.value.trim()}`)
      }
    }
    for (const row of watchedExtraSpecs) {
      const key = row?.key?.trim()
      if (key && row?.value?.trim()) {
        parts.push(`${key}:${row.value.trim()}`)
      }
    }
    return parts.length > 0 ? parts.join(' / ') : ''
  }, [watchedRequiredSpecs, watchedExtraSpecs])

  const visibleImages = useMemo(() => {
    return mainImages.slice(imageScrollOffset, imageScrollOffset + VISIBLE_THUMBNAILS)
  }, [mainImages, imageScrollOffset])

  const categoryCascaderOptions = useMemo(
    () => treeToCascaderOptions(categoryTree),
    [categoryTree],
  )

  const canScrollImagesForward =
    imageScrollOffset + VISIBLE_THUMBNAILS < mainImages.length

  const currentProductIdForSku = isEdit ? Number(id) : productId

  useEffect(() => {
    if (categoryTree.length === 0) {
      loadCategories()
    }
  }, [categoryTree.length, loadCategories])

  useEffect(() => {
    if (!isEdit || !loadedCategoryId || categoryTree.length === 0) return
    form.setFieldValue(
      'category_path',
      buildCategoryPath(categoryTree, loadedCategoryId),
    )
  }, [isEdit, loadedCategoryId, categoryTree, form])

  useEffect(() => {
    if (!isEdit) return undefined

    let cancelled = false

    async function loadProduct() {
      setLoadingProduct(true)
      try {
        const data = await getProductById(id)
        if (cancelled) return

        form.setFieldsValue({
          product_name: data.product_name,
          brand_name: data.brand_name,
          status: data.status,
          description: data.description || '',
        })
        setLoadedCategoryId(data.category_id)
        setProductId(data.id)
        setMainImages(Array.isArray(data.main_images) ? data.main_images : [])
        setSkus(Array.isArray(data.skus) ? data.skus : [])
        setIsDirty(false)
      } catch {
        if (!cancelled) {
          navigate('/products')
        }
      } finally {
        if (!cancelled) {
          setLoadingProduct(false)
        }
      }
    }

    loadProduct()
    return () => {
      cancelled = true
    }
  }, [form, id, isEdit, navigate])

  useEffect(() => {
    if (!isEdit || loadingProduct || !pendingSkuHintAfterCreate) return undefined

    const timer = window.setTimeout(() => {
      pendingSkuHintAfterCreate = false
      message.info('现在可以创建SKU', 2)
    }, 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [isEdit, loadingProduct, id])

  useEffect(() => {
    if (imagePreviewIndex !== null && imagePreviewIndex >= mainImages.length) {
      setImagePreviewIndex(mainImages.length > 0 ? mainImages.length - 1 : null)
    }
  }, [imagePreviewIndex, mainImages.length])

  useEffect(() => {
    if (!imagePreviewOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'ArrowLeft') {
        setImagePreviewIndex((prev) => {
          if (prev === null) return 0
          return prev > 0 ? prev - 1 : mainImages.length - 1
        })
      } else if (event.key === 'ArrowRight') {
        setImagePreviewIndex((prev) => {
          if (prev === null) return 0
          return prev < mainImages.length - 1 ? prev + 1 : 0
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [imagePreviewOpen, mainImages.length])

  useEffect(() => {
    if (!skuPanelOpen || editingSku) return
    const currentRequired = skuForm.getFieldValue('requiredSpecs') || []
    const nextRequired = schemaKeys.map((key) => {
      const existing = currentRequired.find((row) => row?.key === key)
      return { key, value: existing?.value || '' }
    })
    skuForm.setFieldsValue({ requiredSpecs: nextRequired })
  }, [schemaKeys, skuPanelOpen, editingSku, skuForm])

  const markDirty = useCallback(() => {
    setIsDirty(true)
  }, [])

  const resetSkuPanel = useCallback(() => {
    skuForm.resetFields()
    setSkuPrice(null)
    setSkuStock(null)
    setEditingSku(null)
  }, [skuForm])

  const buildSkuSpecFormValues = useCallback(
    (attrs = {}) => {
      const requiredSpecs = schemaKeys.map((key) => ({
        key,
        value: attrs[key] || '',
      }))
      const extraSpecs = Object.entries(attrs)
        .filter(([key]) => !schemaKeys.includes(key))
        .map(([key, value]) => ({ key, value }))
      return { requiredSpecs, extraSpecs }
    },
    [schemaKeys],
  )

  const handleBack = () => {
    if (isDirty) {
      setCancelModalOpen(true)
      return
    }
    navigate('/products')
  }

  const handleCancel = () => {
    handleBack()
  }

  const buildProductPayload = (values) => {
    const categoryPath = values.category_path || []
    return {
      category_id: resolveCategoryId(categoryPath),
      brand_name: values.brand_name?.trim(),
      product_name: values.product_name?.trim(),
      description: values.description?.trim() || undefined,
      main_images: mainImages,
    }
  }

  const saveProductBasicInfo = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch {
      message.error('请完善必填项后再保存')
      return false
    }

    const payload = buildProductPayload(values)
    setSavingProduct(true)

    try {
      let product
      if (isEdit) {
        product = await updateProduct(Number(id), payload)
        message.success('产品信息已更新')
      } else if (productId) {
        product = await updateProduct(productId, payload)
        message.success('产品信息已更新')
      } else {
        product = await createProduct(payload)
        message.success('产品已保存')
      }

      const targetStatus = values.status
      if (product.status !== targetStatus) {
        await updateProductStatus(product.id, targetStatus)
      }

      setIsDirty(false)
      if (USE_MOCK && !isEdit && !productId) {
        pendingSkuHintAfterCreate = true
        navigate(`/products/edit/${product.id}`)
      } else {
        navigate('/products')
      }
      return true
    } catch {
      return false
    } finally {
      setSavingProduct(false)
    }
  }

  const handleSaveProduct = async () => {
    await saveProductBasicInfo()
  }

  const openSkuPanel = (sku = null) => {
    const attrs = sku?.attributes || {}
    const { requiredSpecs, extraSpecs } = buildSkuSpecFormValues(attrs)
    skuForm.setFieldsValue({ requiredSpecs, extraSpecs })

    if (sku) {
      setEditingSku(sku)
      setSkuPrice(fenToYuan(sku.price))
      setSkuStock(sku.stock)
    } else {
      setEditingSku(null)
      setSkuPrice(null)
      setSkuStock(null)
    }
    setSkuPanelOpen(true)
  }

  const closeSkuPanel = () => {
    setSkuPanelOpen(false)
    resetSkuPanel()
  }

  const handleSaveSku = async () => {
    const currentProductId = isEdit ? Number(id) : productId
    if (!currentProductId) {
      message.warning('请先保存产品基本信息')
      return
    }

    if (skuPrice === null || skuPrice === undefined || Number(skuPrice) < 0) {
      message.error('请填写有效的价格')
      return
    }

    if (skuStock === null || skuStock === undefined || Number(skuStock) < 0) {
      message.error('请填写有效的库存')
      return
    }

    let attributes = {}
    if (!editingSku?.id) {
      try {
        await skuForm.validateFields(['requiredSpecs', 'extraSpecs'])
      } catch {
        return
      }
      const specValues = skuForm.getFieldsValue(['requiredSpecs', 'extraSpecs'])
      attributes = buildAttributesPayload(
        specValues.requiredSpecs,
        specValues.extraSpecs,
      )

      const isDuplicate = skus.some((sku) =>
        isSameAttributes(sku.attributes, attributes),
      )
      if (isDuplicate) {
        modal.error({
          title: '无法添加 SKU',
          content: '该规格组合已存在，请修改规格后再添加',
          okText: '知道了',
        })
        return
      }
    }

    setSavingSku(true)
    try {
      const payload = {
        price: yuanToFen(skuPrice),
        stock: Number(skuStock),
      }

      if (editingSku?.id) {
        const updated = await updateSku(editingSku.id, {
          price: payload.price,
          stock: payload.stock,
          status: editingSku.status ?? 1,
          is_default: editingSku.is_default ?? 0,
        })
        setSkus((prev) =>
          prev.map((item) =>
            item.id === editingSku.id
              ? { ...item, ...updated, attributes: item.attributes }
              : item,
          ),
        )
        message.success('SKU 已更新')
      } else {
        const created = await createSku({
          product_id: currentProductId,
          price: payload.price,
          stock: payload.stock,
          attributes,
        })
        setSkus((prev) => [...prev, created])
        message.success('SKU 已添加')
      }

      closeSkuPanel()
    } catch (error) {
      // ApiError 已由 request 层 message 提示；Mock 等其它错误在此补提示
      if (error?.name === 'ApiError') return
      const errorMsg = error?.message || 'SKU 保存失败，请稍后重试'
      if (errorMsg.includes('规格组合已存在')) {
        modal.error({
          title: '无法添加 SKU',
          content: errorMsg,
          okText: '知道了',
        })
      } else {
        message.error(errorMsg)
      }
    } finally {
      setSavingSku(false)
    }
  }

  const handleDeleteSku = async (skuId) => {
    try {
      await deleteSku(skuId)
      setSkus((prev) => prev.filter((item) => item.id !== skuId))
      if (editingSku?.id === skuId) {
        closeSkuPanel()
      }
      message.success('SKU 已删除')
    } catch {
      // request 层已 message.error
    }
  }

  const handleUpload = async (file) => {
    if (mainImages.length >= MAX_IMAGES) {
      message.warning(`最多上传 ${MAX_IMAGES} 张图片`)
      return Upload.LIST_IGNORE
    }

    const isValidType = ['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)
    if (!isValidType) {
      message.error('仅支持 JPG、PNG 格式')
      return Upload.LIST_IGNORE
    }

    if (file.size > 5 * 1024 * 1024) {
      message.error('图片大小不能超过 5MB')
      return Upload.LIST_IGNORE
    }

    setUploading(true)
    try {
      const result = await uploadImage(file)
      const fileUrl = resolveUploadFileUrl(result)
      if (fileUrl) {
        setMainImages((prev) => [...prev, fileUrl])
        markDirty()
        message.success('图片上传成功')
      } else {
        message.error('上传成功但未返回图片地址')
      }
    } catch {
      // request 层已 message.error
    } finally {
      setUploading(false)
    }

    return false
  }

  const handleRemoveImage = (url) => {
    setMainImages((prev) => prev.filter((item) => item !== url))
    setImageScrollOffset(0)
    markDirty()
  }

  const openImagePreview = (url) => {
    const index = mainImages.indexOf(url)
    if (index >= 0) {
      setImagePreviewIndex(index)
    }
  }

  const closeImagePreview = () => {
    setImagePreviewIndex(null)
  }

  const showPrevImage = () => {
    setImagePreviewIndex((prev) => {
      if (prev === null) return 0
      return prev > 0 ? prev - 1 : mainImages.length - 1
    })
  }

  const showNextImage = () => {
    setImagePreviewIndex((prev) => {
      if (prev === null) return 0
      return prev < mainImages.length - 1 ? prev + 1 : 0
    })
  }

  const applyDescriptionFormat = (type) => {
    const el = descriptionRef.current?.resizableTextArea?.textArea
    if (!el) return

    const value = form.getFieldValue('description') || ''
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? value.length
    const selected = value.slice(start, end) || '文本'

    let insertion = selected
    if (type === 'bold') {
      insertion = `**${selected}**`
    } else if (type === 'italic') {
      insertion = `*${selected}*`
    } else if (type === 'list') {
      insertion = `\n- ${selected}`
    } else if (type === 'link') {
      const url = window.prompt('请输入链接地址')
      if (!url) return
      insertion = `[${selected}](${url})`
    }

    const nextValue = value.slice(0, start) + insertion + value.slice(end)
    form.setFieldValue('description', nextValue)
    markDirty()

    requestAnimationFrame(() => {
      el.focus()
      const cursor = start + insertion.length
      el.setSelectionRange(cursor, cursor)
    })
  }

  const skuColumns = [
    {
      title: '规格组合',
      dataIndex: 'attributes',
      key: 'attributes',
      render: (attributes) => formatSpecCombo(attributes),
    },
    {
      title: '价格(¥)',
      dataIndex: 'price',
      key: 'price',
      width: 120,
      render: (price) => formatPrice(fenToYuan(price)),
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: 100,
    },
    {
      title: '操作',
      key: 'actions',
      width: isEdit ? 120 : 80,
      render: (_, record) => (
        <Space size={8}>
          <button type="button" className={styles.editLink} onClick={() => openSkuPanel(record)}>
            编辑
          </button>
          {isEdit ? (
            <Popconfirm
              title="确定要删除该 SKU 吗？"
              okText="确定"
              cancelText="取消"
              onConfirm={() => handleDeleteSku(record.id)}
            >
              <button type="button" className={styles.deleteLink}>
                删除
              </button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ]

  const categoryTypeDisabled = isEdit && skus.length > 0

  const categoryCascader = (
    <Cascader
      className={styles.categoryCascader}
      options={categoryCascaderOptions}
      placeholder="请先选择一级分类"
      loading={loadingCategories}
      disabled={categoryTypeDisabled}
    />
  )

  const pageTitle = (
    <div className={styles.pageTitleRow}>
      <button type="button" className={styles.backBtn} aria-label="返回" onClick={handleBack}>
        <ArrowLeftOutlined />
      </button>
      <span>{isEdit ? '编辑产品' : '添加产品'}</span>
    </div>
  )

  const headerActions = (
    <>
      <Button onClick={handleCancel}>取消</Button>
      <Button type="primary" loading={savingProduct} onClick={handleSaveProduct}>
        保存
      </Button>
    </>
  )

  const singleProductContent = (
    <div className={styles.columns}>
      <div className={styles.leftColumn}>
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>基本信息</h2>
          <Form
            form={form}
            layout="vertical"
            initialValues={{ status: 1 }}
            onValuesChange={markDirty}
          >
            <Form.Item
              name="product_name"
              label={<span className={styles.requiredLabel}>名称</span>}
              rules={[{ required: true, message: '请输入产品名称' }]}
            >
              <Input placeholder="例如：无线蓝牙耳机" />
            </Form.Item>

            <Form.Item
              name="brand_name"
              label={<span className={styles.requiredLabel}>品牌名</span>}
              rules={[{ required: true, message: '请输入品牌名' }]}
            >
              <Input placeholder="例如：耐克" />
            </Form.Item>

            <Form.Item
              name="category_path"
              label={<span className={styles.requiredLabel}>类型</span>}
              rules={CATEGORY_PATH_RULES}
            >
              {categoryTypeDisabled ? (
                <Tooltip title="该产品已添加 SKU，如需修改类型请先删除全部 SKU">
                  <span className={styles.categoryCascaderWrap}>{categoryCascader}</span>
                </Tooltip>
              ) : (
                categoryCascader
              )}
            </Form.Item>

            <Form.Item
              name="status"
              label={<span className={styles.requiredLabel}>产品状态</span>}
              rules={[{ required: true, message: '请选择产品状态' }]}
            >
              <Select options={PRODUCT_STATUS_OPTIONS} />
            </Form.Item>

            <div
              className={`${styles.statusBanner} ${
                productStatus === 1 ? styles.statusBannerActive : styles.statusBannerPending
              }`}
            >
              <span
                className={`${styles.statusDot} ${
                  productStatus === 1 ? styles.statusDotActive : styles.statusDotPending
                }`}
                aria-hidden="true"
              />
              {productStatus === 1
                ? '当前产品对外部渠道可见'
                : '当前产品已隐藏，不对外展示'}
            </div>

            <Form.Item label="描述">
              <div>
                <div className={styles.descriptionToolbar}>
                  <button
                    type="button"
                    className={styles.formatBtn}
                    aria-label="加粗"
                    onClick={() => applyDescriptionFormat('bold')}
                  >
                    <BoldOutlined />
                  </button>
                  <button
                    type="button"
                    className={styles.formatBtn}
                    aria-label="斜体"
                    onClick={() => applyDescriptionFormat('italic')}
                  >
                    <ItalicOutlined />
                  </button>
                  <button
                    type="button"
                    className={styles.formatBtn}
                    aria-label="列表"
                    onClick={() => applyDescriptionFormat('list')}
                  >
                    <OrderedListOutlined />
                  </button>
                  <button
                    type="button"
                    className={styles.formatBtn}
                    aria-label="链接"
                    onClick={() => applyDescriptionFormat('link')}
                  >
                    <LinkOutlined />
                  </button>
                </div>
                <Form.Item name="description" noStyle>
                  <TextArea
                    ref={descriptionRef}
                    className={styles.descriptionInput}
                    rows={5}
                    placeholder="输入产品详细描述..."
                  />
                </Form.Item>
              </div>
            </Form.Item>
          </Form>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>SKU 管理</h2>
          {currentProductIdForSku ? (
            <>
              <Table
                className={styles.skuTable}
                rowKey={(record) => record.id || record.sku_code}
                columns={skuColumns}
                dataSource={skus}
                pagination={false}
                locale={{
                  emptyText: (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无 SKU" />
                  ),
                }}
              />

              {!skuPanelOpen ? (
                <Button className={styles.addSkuBtn} onClick={() => openSkuPanel()}>
                  + 添加 SKU
                </Button>
              ) : null}

              {skuPanelOpen ? (
                <div className={styles.skuPanel}>
                  <h3 className={styles.skuPanelTitle}>
                    {editingSku ? '编辑 SKU' : '添加 SKU'}
                  </h3>

                  <Form form={skuForm} layout="vertical" component={false}>
                    <div className={styles.specSection}>
                      <span className={styles.specSectionLabel}>规格</span>

                      {schemaKeys.length > 0 || watchedExtraSpecs.length > 0 || editingSku ? (
                        <div className={styles.specColumnHeader}>
                          <span>规格</span>
                          <span>值</span>
                        </div>
                      ) : null}

                      {schemaKeys.length === 0 ? (
                        <p className={styles.skuSaveHint}>
                          当前分类未配置规格模板，可选择性添加扩展规格
                        </p>
                      ) : null}

                      <Form.List name="requiredSpecs">
                        {(fields) => (
                          <>
                            {fields.map(({ key, name, ...restField }) => {
                              const specKey =
                                skuForm.getFieldValue(['requiredSpecs', name, 'key']) ||
                                schemaKeys[name] ||
                                ''
                              return (
                                <div key={key} className={styles.specRow}>
                                  <div className={styles.specKeyLocked}>{specKey}</div>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'value']}
                                    className={styles.specValueItem}
                                    rules={
                                      editingSku
                                        ? []
                                        : [{ required: true, message: `请输入${specKey}` }]
                                    }
                                  >
                                    <Input
                                      placeholder={`请输入${specKey}`}
                                      disabled={Boolean(editingSku?.id)}
                                    />
                                  </Form.Item>
                                  <Form.Item {...restField} name={[name, 'key']} hidden>
                                    <Input />
                                  </Form.Item>
                                </div>
                              )
                            })}
                          </>
                        )}
                      </Form.List>

                      <Form.List name="extraSpecs">
                        {(fields, { add, remove }) => (
                          <>
                            {fields.map(({ key, name, ...restField }) => (
                              <div key={key} className={styles.specRow}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'key']}
                                  className={styles.specKeyItem}
                                  rules={
                                    editingSku
                                      ? []
                                      : createExtraSpecKeyRules(skuForm, name)
                                  }
                                >
                                  <Input
                                    placeholder="规格名"
                                    disabled={Boolean(editingSku?.id)}
                                    onChange={() => {
                                      skuForm.validateFields([
                                        ['extraSpecs', name, 'value'],
                                      ])
                                    }}
                                  />
                                </Form.Item>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'value']}
                                  className={styles.specValueItem}
                                  rules={
                                    editingSku
                                      ? []
                                      : createExtraSpecValueRules(skuForm, name)
                                  }
                                >
                                  <Input
                                    placeholder="规格值"
                                    disabled={Boolean(editingSku?.id)}
                                    onChange={() => {
                                      skuForm.validateFields([
                                        ['extraSpecs', name, 'key'],
                                      ])
                                    }}
                                  />
                                </Form.Item>
                                {!editingSku?.id ? (
                                  <button
                                    type="button"
                                    className={styles.specRemoveBtn}
                                    aria-label="删除规格"
                                    onClick={() => remove(name)}
                                  >
                                    <CloseOutlined />
                                  </button>
                                ) : null}
                              </div>
                            ))}

                            {!editingSku?.id ? (
                              <Button
                                type="dashed"
                                block
                                className={styles.addSpecBtn}
                                icon={<PlusOutlined />}
                                onClick={() => add({ key: '', value: '' })}
                              >
                                添加规格
                              </Button>
                            ) : null}
                          </>
                        )}
                      </Form.List>
                    </div>
                  </Form>

                  <hr className={styles.panelDivider} />

                  <div className={styles.priceStockRow}>
                    <div>
                      <label className={styles.requiredLabel}>价格（¥）</label>
                      <InputNumber
                        style={{ width: '100%', marginTop: 8 }}
                        min={0}
                        precision={2}
                        prefix="¥"
                        placeholder="0.00"
                        value={skuPrice}
                        onChange={setSkuPrice}
                      />
                    </div>
                    <div>
                      <label className={styles.requiredLabel}>库存</label>
                      <InputNumber
                        style={{ width: '100%', marginTop: 8 }}
                        min={0}
                        precision={0}
                        placeholder="0"
                        value={skuStock}
                        onChange={setSkuStock}
                      />
                    </div>
                  </div>

                  {specPreview ? (
                    <div className={styles.previewSection}>
                      <span className={styles.previewLabel}>预览</span>
                      <span className={styles.previewPill}>{specPreview}</span>
                    </div>
                  ) : null}

                  <Space direction="vertical" style={{ width: '100%' }} size={8}>
                    <Button
                      type="primary"
                      block
                      loading={savingSku}
                      onClick={handleSaveSku}
                    >
                      保存 SKU
                    </Button>
                    <Button block onClick={closeSkuPanel}>
                      取消
                    </Button>
                  </Space>
                </div>
              ) : null}
            </>
          ) : (
            <div className={styles.skuPlaceholder}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="保存产品基本信息后，可在编辑产品页面添加 SKU"
              />
            </div>
          )}
        </div>
      </div>

      <div className={styles.rightColumn}>
        <div className={`${styles.card} ${styles.imageCard}`}>
          <div className={styles.imageCardTitle}>
            <h2 className={styles.imageCardTitleText}>图片</h2>
            <span className={styles.imageCount}>
              {mainImages.length}/{MAX_IMAGES}
            </span>
          </div>

          <Dragger
            className={styles.uploadArea}
            showUploadList={false}
            multiple={false}
            accept=".jpg,.jpeg,.png"
            disabled={uploading || mainImages.length >= MAX_IMAGES}
            beforeUpload={handleUpload}
          >
            <p className={styles.uploadIcon}>
              <InboxOutlined />
            </p>
            <p className={styles.uploadText}>点击上传图片或将图片拖拽到此处</p>
            <p className={styles.uploadHint}>支持 JPG, PNG 格式（最大 5MB）</p>
          </Dragger>

          {mainImages.length > 0 ? (
            <div className={styles.existingImages}>
              <p className={styles.existingTitle}>已有图片</p>
              <div className={styles.thumbnailRow}>
                <div className={styles.thumbnailList}>
                  {visibleImages.map((url) => (
                    <div key={url} className={styles.thumbnailItem}>
                      <button
                        type="button"
                        className={styles.thumbnailPreviewBtn}
                        aria-label="查看大图"
                        onClick={() => openImagePreview(url)}
                      >
                        <img src={url} alt="产品图片" />
                      </button>
                      <button
                        type="button"
                        className={styles.thumbnailRemove}
                        aria-label="删除图片"
                        onClick={() => handleRemoveImage(url)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                {mainImages.length > VISIBLE_THUMBNAILS ? (
                  <button
                    type="button"
                    className={styles.scrollMoreBtn}
                    aria-label="查看更多图片"
                    disabled={!canScrollImagesForward}
                    onClick={() => {
                      if (canScrollImagesForward) {
                        setImageScrollOffset((prev) => prev + 1)
                      }
                    }}
                  >
                    <RightOutlined />
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )

  const tabItems = [
    {
      key: 'single',
      label: '添加单个产品',
      children: singleProductContent,
    },
    {
      key: 'batch',
      label: '批量添加',
      children: (
        <div className={styles.batchPlaceholder}>
          <Empty description="批量添加功能暂未开放" />
        </div>
      ),
    },
  ]

  return (
    <>
      <PageLayout title={pageTitle} actions={headerActions}>
        <Spin spinning={loadingProduct}>
          <Tabs
            className={styles.pageTabs}
            activeKey={activeTab}
            items={tabItems}
            onChange={setActiveTab}
          />
        </Spin>
      </PageLayout>

      <Modal
        title="确认离开"
        open={cancelModalOpen}
        okText="离开"
        cancelText="继续编辑"
        okButtonProps={{ danger: true }}
        onOk={() => navigate('/products')}
        onCancel={() => setCancelModalOpen(false)}
      >
        当前有未保存的内容，确定要离开吗？
      </Modal>

      <Modal
        title={`图片 ${imagePreviewIndex !== null ? imagePreviewIndex + 1 : 0} / ${mainImages.length}`}
        open={imagePreviewOpen}
        onCancel={closeImagePreview}
        footer={null}
        centered
        width="auto"
        destroyOnClose
        className={styles.imagePreviewModal}
      >
        <div className={styles.imagePreviewBody}>
          {mainImages.length > 1 ? (
            <button
              type="button"
              className={styles.imagePreviewNav}
              aria-label="上一张"
              onClick={showPrevImage}
            >
              <LeftOutlined />
            </button>
          ) : null}
          <img
            src={mainImages[imagePreviewIndex ?? 0]}
            alt={`产品图片 ${(imagePreviewIndex ?? 0) + 1}`}
            className={styles.imagePreviewImage}
          />
          {mainImages.length > 1 ? (
            <button
              type="button"
              className={styles.imagePreviewNav}
              aria-label="下一张"
              onClick={showNextImage}
            >
              <RightOutlined />
            </button>
          ) : null}
        </div>
      </Modal>
    </>
  )
}
