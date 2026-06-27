import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftOutlined,
  BoldOutlined,
  InboxOutlined,
  ItalicOutlined,
  LinkOutlined,
  OrderedListOutlined,
  RightOutlined,
} from '@ant-design/icons'
import {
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
  Upload,
  message,
} from 'antd'
import PageLayout from '../../../components/PageLayout'
import {
  createProduct,
  createSku,
  deleteSku,
  getProductById,
  updateProduct,
  updateProductStatus,
  updateSku,
} from '../../../services/product'
import { uploadImage } from '../../../services/upload'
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

function buildAttributesFromSpecs(specRows, attributeKeys) {
  const attributes = {}
  for (const row of specRows) {
    if (!row.key || !row.value?.trim()) continue
    attributes[row.key] = row.value.trim()
  }

  if (attributeKeys.length === 0) {
    return Object.keys(attributes).length === 0 ? {} : null
  }

  const expectedSet = new Set(attributeKeys)
  const actualKeys = Object.keys(attributes)
  const missing = attributeKeys.filter((key) => !actualKeys.includes(key))
  const extra = actualKeys.filter((key) => !expectedSet.has(key))

  if (missing.length > 0 || extra.length > 0) {
    return null
  }

  return attributes
}

function createEmptySpecRow() {
  return { id: crypto.randomUUID(), key: undefined, value: '' }
}

function treeToCascaderOptions(tree) {
  return (tree || []).map((node) => {
    const option = { value: node.id, label: node.name }
    if (node.children?.length) {
      option.children = [
        { value: node.id, label: '不限' },
        ...node.children.map((child) => ({
          value: child.id,
          label: child.name,
        })),
      ]
    }
    return option
  })
}

function buildCategoryPath(tree, categoryId) {
  if (!categoryId) return []
  for (const node of tree || []) {
    if (node.id === categoryId) return [node.id]
    for (const child of node.children || []) {
      if (child.id === categoryId) return [node.id, child.id]
    }
  }
  return [categoryId]
}

export default function AddProduct() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = !!id
  const [form] = Form.useForm()
  const descriptionRef = useRef(null)

  const [activeTab, setActiveTab] = useState('single')
  const categoryTree = useCategoryStore((state) => state.categoryTree)
  const loadingCategories = useCategoryStore((state) => state.loading)
  const loadCategories = useCategoryStore((state) => state.loadCategories)
  const [loadingProduct, setLoadingProduct] = useState(isEdit)
  const [loadedCategoryId, setLoadedCategoryId] = useState(null)

  const [productId, setProductId] = useState(null)
  const [attributeKeys, setAttributeKeys] = useState([])
  const [mainImages, setMainImages] = useState([])
  const [uploading, setUploading] = useState(false)
  const [savingProduct, setSavingProduct] = useState(false)

  const [skus, setSkus] = useState([])
  const [skuPanelOpen, setSkuPanelOpen] = useState(false)
  const [editingSku, setEditingSku] = useState(null)
  const [specRows, setSpecRows] = useState([createEmptySpecRow()])
  const [skuPrice, setSkuPrice] = useState(null)
  const [skuStock, setSkuStock] = useState(null)
  const [savingSku, setSavingSku] = useState(false)

  const [imageScrollOffset, setImageScrollOffset] = useState(0)
  const [isDirty, setIsDirty] = useState(false)
  const [cancelModalOpen, setCancelModalOpen] = useState(false)

  const productStatus = Form.useWatch('status', form)

  const categoryCascaderOptions = useMemo(
    () => treeToCascaderOptions(categoryTree),
    [categoryTree],
  )

  const specPreview = useMemo(() => {
    const parts = specRows
      .filter((row) => row.key && row.value?.trim())
      .map((row) => `${row.key}:${row.value.trim()}`)
    return parts.length > 0 ? parts.join(' / ') : ''
  }, [specRows])

  const visibleImages = useMemo(() => {
    return mainImages.slice(imageScrollOffset, imageScrollOffset + VISIBLE_THUMBNAILS)
  }, [mainImages, imageScrollOffset])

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
        setAttributeKeys(data.attribute_keys || [])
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

  const markDirty = useCallback(() => {
    setIsDirty(true)
  }, [])

  const resetSkuPanel = useCallback(() => {
    setSpecRows([createEmptySpecRow()])
    setSkuPrice(null)
    setSkuStock(null)
    setEditingSku(null)
  }, [])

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
      category_id: categoryPath[categoryPath.length - 1],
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
      navigate('/products')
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
    if (sku) {
      setEditingSku(sku)
      const attrs = sku.attributes || {}
      let rows
      if (attributeKeys.length > 0) {
        rows = attributeKeys.map((key) => ({
          id: crypto.randomUUID(),
          key,
          value: attrs[key] || '',
        }))
      } else if (Object.keys(attrs).length > 0) {
        rows = Object.entries(attrs).map(([key, value]) => ({
          id: crypto.randomUUID(),
          key,
          value,
        }))
      } else {
        rows = [createEmptySpecRow()]
      }
      setSpecRows(rows)
      setSkuPrice(fenToYuan(sku.price))
      setSkuStock(sku.stock)
    } else {
      resetSkuPanel()
    }
    setSkuPanelOpen(true)
  }

  const closeSkuPanel = () => {
    setSkuPanelOpen(false)
    resetSkuPanel()
  }

  const handleAddSpecRow = () => {
    setSpecRows((prev) => [...prev, createEmptySpecRow()])
  }

  const handleRemoveSpecRow = (rowId) => {
    setSpecRows((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((row) => row.id !== rowId)
    })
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

    const attributes = buildAttributesFromSpecs(specRows, attributeKeys)
    if (attributes === null) {
      if (attributeKeys.length === 0) {
        message.error('当前商品暂无规格维度，请仅填写价格与库存，或清空规格行')
      } else {
        message.error(
          `规格维度须与商品 attribute_keys 完全一致：${attributeKeys.join('、')}`,
        )
      }
      return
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
    } catch {
      // request 层已 message.error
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
      if (result?.fileUrl) {
        setMainImages((prev) => [...prev, result.fileUrl])
        markDirty()
        message.success('图片上传成功')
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

  const specKeyOptions = useMemo(() => {
    return attributeKeys.map((key) => ({ value: key, label: key }))
  }, [attributeKeys])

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
              rules={[
                {
                  required: true,
                  type: 'array',
                  min: 1,
                  message: '请选择产品类型',
                },
              ]}
            >
              <Cascader
                className={styles.categoryCascader}
                options={categoryCascaderOptions}
                placeholder="请先选择一级分类"
                changeOnSelect
                loading={loadingCategories}
              />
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
          <Table
            className={styles.skuTable}
            rowKey={(record) => record.id || record.sku_code}
            columns={skuColumns}
            dataSource={skus}
            pagination={false}
            locale={{
              emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无 SKU" />,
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

              {attributeKeys.length > 0 ? (
                <>
                  {specRows.map((row) => (
                    <div key={row.id} className={styles.specRow}>
                      <Select
                        className={styles.specRowSelect}
                        placeholder="规格名"
                        value={row.key}
                        options={specKeyOptions}
                        disabled={Boolean(editingSku?.id)}
                        onChange={(value) => {
                          setSpecRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, key: value } : item,
                            ),
                          )
                        }}
                      />
                      <Input
                        className={styles.specRowInput}
                        placeholder="输入规格值，如 30ml"
                        value={row.value}
                        disabled={Boolean(editingSku?.id)}
                        onChange={(e) => {
                          const value = e.target.value
                          setSpecRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, value } : item,
                            ),
                          )
                        }}
                      />
                      {!editingSku?.id && specRows.length > 1 ? (
                        <Button type="text" onClick={() => handleRemoveSpecRow(row.id)}>
                          删除
                        </Button>
                      ) : null}
                    </div>
                  ))}

                  {!editingSku?.id ? (
                    <button type="button" className={styles.addSpecLink} onClick={handleAddSpecRow}>
                      + 添加规格维度
                    </button>
                  ) : null}
                </>
              ) : (
                <p className={styles.skuSaveHint}>
                  当前商品尚未配置规格维度（attribute_keys），添加 SKU 时仅需填写价格与库存。
                </p>
              )}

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

              {attributeKeys.length > 0 ? (
                <div className={styles.previewSection}>
                  <span className={styles.previewLabel}>预览：</span>
                  {specPreview ? (
                    <span className={styles.previewPill}>{specPreview}</span>
                  ) : (
                    <span className={styles.previewEmpty}>请填写规格维度</span>
                  )}
                </div>
              ) : null}

              {!currentProductIdForSku ? (
                <p className={styles.skuSaveHint}>请先保存产品基本信息</p>
              ) : null}

              <Space direction="vertical" style={{ width: '100%' }} size={8}>
                <Button
                  type="primary"
                  block
                  loading={savingSku}
                  disabled={!currentProductIdForSku}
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
                      <img src={url} alt="产品图片" />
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
    </>
  )
}
