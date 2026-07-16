import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SearchOutlined, MinusCircleOutlined, PlusOutlined } from '@ant-design/icons'
import {
  Breadcrumb,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Spin,
  Table,
  message,
} from 'antd'
import PageLayout from '../../../components/PageLayout'
import { USE_MOCK } from '../../../config/api'
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from '../../../services/category'
import useCategoryStore from '../../../store/categoryStore'
import styles from './index.module.css'

const PAGE_SIZE = 10
const MAX_ATTRIBUTE_KEYS = 10

function createAttributeKeyRules(form) {
  return [
    { required: true, whitespace: true, message: '请输入规格维度名称' },
    {
      validator: (_, value) => {
        const trimmed = value?.trim()
        if (!trimmed) return Promise.resolve()
        const keys = form.getFieldValue('attributeKeys') || []
        const duplicateCount = keys.filter((key) => key?.trim() === trimmed).length
        if (duplicateCount > 1) {
          return Promise.reject(new Error('规格维度名称不能重复'))
        }
        return Promise.resolve()
      },
    },
  ]
}

function filterCategoryRows(rows, keyword) {
  const trimmed = keyword.trim().toLowerCase()
  if (!trimmed) return rows
  return rows.filter((row) => row.name.toLowerCase().includes(trimmed))
}

function getDeleteConfirmDescription(level) {
  return level === 1
    ? '删除后该分类及其所有子分类将无法恢复'
    : '删除后该分类将无法恢复'
}

const DELETE_BLOCKED_CONTENT = {
  children: '该分类下还有子分类，无法直接删除。请先处理子分类后再试。',
  products: '该分类下还有商品，无法直接删除。请先处理分类下商品后再试。',
}

function getDeleteBlockedContent(errorMsg) {
  if (!errorMsg) return null
  if (/子分类/.test(errorMsg)) return DELETE_BLOCKED_CONTENT.children
  if (/商品/.test(errorMsg)) return DELETE_BLOCKED_CONTENT.products
  return null
}

function hasChildCategories(categoryId, flatCategories) {
  return flatCategories.some((item) => item.parent_id === categoryId)
}

export default function ProductCategories() {
  const navigate = useNavigate()
  const [form] = Form.useForm()

  const categoryTree = useCategoryStore((state) => state.categoryTree)
  const flatCategories = useCategoryStore((state) => state.flatCategories)
  const loading = useCategoryStore((state) => state.loading)
  const loadCategories = useCategoryStore((state) => state.loadCategories)
  const resetCategories = useCategoryStore((state) => state.resetCategories)

  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deleteBlockedOpen, setDeleteBlockedOpen] = useState(false)
  const [deleteBlockedContent, setDeleteBlockedContent] = useState('')

  const openDeleteBlockedModal = useCallback((content) => {
    setDeleteBlockedContent(content)
    setDeleteBlockedOpen(true)
  }, [])

  const closeDeleteBlockedModal = useCallback(() => {
    setDeleteBlockedOpen(false)
    setDeleteBlockedContent('')
  }, [])

  const levelWatch = Form.useWatch('level', form)
  const isEditMode = Boolean(editingRecord)

  useEffect(() => {
    if (!modalOpen || isEditMode) return
    if (levelWatch === 1) {
      form.setFieldValue('attributeKeys', [])
    }
  }, [levelWatch, modalOpen, isEditMode, form])

  useEffect(() => {
    if (categoryTree.length === 0) {
      loadCategories()
    }
  }, [categoryTree.length, loadCategories])

  const filteredRows = useMemo(
    () => filterCategoryRows(flatCategories, search),
    [flatCategories, search],
  )

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredRows.slice(start, start + PAGE_SIZE)
  }, [filteredRows, currentPage])

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
    if (currentPage > maxPage) {
      setCurrentPage(maxPage)
    }
  }, [filteredRows.length, currentPage])

  const level1Options = useMemo(
    () =>
      categoryTree.map((node) => ({
        value: node.id,
        label: node.name,
      })),
    [categoryTree],
  )

  const openAddModal = () => {
    setEditingRecord(null)
    form.resetFields()
    form.setFieldsValue({ level: 1, attributeKeys: [] })
    setModalOpen(true)
  }

  const openEditModal = (record) => {
    setEditingRecord(record)
    form.setFieldsValue({
      name: record.name,
      level: record.level,
      parent_id: record.level === 2 ? record.parent_id : undefined,
      attributeKeys: record.attribute_schema?.keys?.length
        ? [...record.attribute_schema.keys]
        : [],
    })
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditingRecord(null)
    form.resetFields()
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      setSaving(true)

      if (editingRecord) {
        const payload = { name: values.name.trim() }
        const isLevel2 = editingRecord.level === 2

        if (isLevel2) {
          const keys = (values.attributeKeys || [])
            .map((key) => key?.trim())
            .filter(Boolean)
          payload.attribute_schema = keys.length > 0 ? { keys } : null
        }

        await updateCategory(editingRecord.id, payload)
        message.success('更新成功')
        closeModal()
        await loadCategories()
      } else {
        const level = values.level
        const parentId = level === 1 ? 0 : values.parent_id
        const payload = {
          name: values.name.trim(),
          level,
          parent_id: parentId,
        }

        if (level === 2 && values.attributeKeys?.length > 0) {
          const keys = values.attributeKeys
            .map((key) => key?.trim())
            .filter(Boolean)
          if (keys.length > 0) {
            payload.attribute_schema = { keys }
          }
        }

        await createCategory(payload)
        message.success('添加成功')
        closeModal()
        await loadCategories()
      }
    } catch (err) {
      if (err?.errorFields) return
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = useCallback(
    async (id, record) => {
      if (record?.level === 1 && hasChildCategories(id, flatCategories)) {
        openDeleteBlockedModal(DELETE_BLOCKED_CONTENT.children)
        return
      }

      try {
        await deleteCategory(id)
        message.success('删除成功')
        await loadCategories()
      } catch (error) {
        const rawMsg = error?.response?.data?.msg || error?.message
        const blockedContent = getDeleteBlockedContent(rawMsg)
        if (blockedContent) {
          openDeleteBlockedModal(blockedContent)
          return
        }
        message.error(rawMsg || '删除失败，请重试')
      }
    },
    [flatCategories, loadCategories, openDeleteBlockedModal],
  )

  const columns = [
    {
      title: '分类名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '层级',
      dataIndex: 'level',
      key: 'level',
      width: 120,
      render: (level) => (
        <span
          className={`${styles.levelBadge} ${
            level === 1 ? styles.levelBadgePrimary : styles.levelBadgeSecondary
          }`}
        >
          {level === 1 ? '一级分类' : '二级分类'}
        </span>
      ),
    },
    {
      title: '上级分类',
      dataIndex: 'parentName',
      key: 'parentName',
      width: 160,
      render: (parentName) =>
        parentName ? parentName : <span className={styles.parentDash}>—</span>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space size={4} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={styles.editLink}
            onClick={() => openEditModal(record)}
          >
            编辑
          </button>
          <Popconfirm
            title="确认删除？"
            description={getDeleteConfirmDescription(record.level)}
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.id, record)}
          >
            <button type="button" className={styles.deleteLink}>
              删除
            </button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const showParentField = isEditMode
    ? editingRecord?.level === 2
    : levelWatch === 2
  const showAttributeSchemaField = showParentField

  return (
    <PageLayout
      title="产品类型"
      actions={
        <Space>
          {USE_MOCK ? (
            <Popconfirm
              title="确认重置？"
              description="将恢复为初始 Mock 数据"
              okText="确认"
              cancelText="取消"
              onConfirm={resetCategories}
            >
              <Button type="dashed" size="small">
                重置Mock数据
              </Button>
            </Popconfirm>
          ) : null}
          <Button type="primary" onClick={openAddModal}>
            + 添加类型
          </Button>
        </Space>
      }
    >
      <Breadcrumb
        className={styles.breadcrumb}
        separator=">"
        items={[
          {
            title: (
              <button
                type="button"
                className={styles.breadcrumbLink}
                onClick={() => navigate('/products')}
              >
                产品
              </button>
            ),
          },
          {
            title: <span className={styles.breadcrumbCurrent}>产品类型</span>,
          },
        ]}
      />

      <div className={styles.panel}>
        <div className={styles.toolbar}>
          <Input
            className={styles.searchInput}
            placeholder="搜索分类名称"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setCurrentPage(1)
            }}
          />
        </div>

        <Spin spinning={loading}>
          <div className={styles.tableWrapper}>
            <Table
              rowKey="id"
              columns={columns}
              dataSource={paginatedRows}
              pagination={{
                current: currentPage,
                pageSize: PAGE_SIZE,
                total: filteredRows.length,
                showSizeChanger: false,
                onChange: (page) => setCurrentPage(page),
                showTotal: (total, range) =>
                  `显示 ${range[0]}-${range[1]} / 共 ${total} 项`,
              }}
              locale={{
                emptyText: (
                  <Empty
                    description={search.trim() ? '未找到匹配的分类' : '暂无分类数据'}
                  />
                ),
              }}
            />
          </div>
        </Spin>
      </div>

      <Modal
        title={isEditMode ? '编辑分类' : '添加分类'}
        open={modalOpen}
        onCancel={closeModal}
        onOk={handleSave}
        confirmLoading={saving}
        okText="保存"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={form} layout="vertical" requiredMark>
          <Form.Item
            name="name"
            label="分类名称"
            rules={[
              { required: true, message: '请输入分类名称' },
              { max: 50, message: '分类名称不能超过 50 个字符' },
            ]}
          >
            <Input placeholder="请输入分类名称" maxLength={50} />
          </Form.Item>

          <Form.Item
            name="level"
            label="层级"
            rules={[{ required: true, message: '请选择层级' }]}
          >
            <Radio.Group disabled={isEditMode}>
              <Radio value={1}>一级分类</Radio>
              <Radio value={2}>二级分类</Radio>
            </Radio.Group>
          </Form.Item>

          {showParentField ? (
            <Form.Item
              name="parent_id"
              label="上级分类"
              rules={[{ required: true, message: '请选择上级分类' }]}
            >
              <Select
                placeholder="请选择一级分类"
                options={level1Options}
                disabled={isEditMode}
              />
            </Form.Item>
          ) : null}

          <Form.Item noStyle shouldUpdate>
            {() =>
              showAttributeSchemaField ? (
                <Form.Item
                  label="规格模板（选填）"
                  extra="设置后，该分类下添加 SKU 时这些规格为必填项"
                >
                  <Form.List name="attributeKeys">
                    {(fields, { add, remove }) => (
                      <>
                        {fields.map(({ key, name, ...restField }) => (
                          <div key={key} className={styles.attributeRow}>
                            <Form.Item
                              {...restField}
                              name={name}
                              rules={createAttributeKeyRules(form)}
                              className={styles.attributeInputItem}
                            >
                              <Input placeholder="例：克重" maxLength={20} />
                            </Form.Item>
                            <MinusCircleOutlined
                              className={styles.attributeRemoveIcon}
                              onClick={() => remove(name)}
                            />
                          </div>
                        ))}
                        <Button
                          type="dashed"
                          block
                          className={styles.addAttributeBtn}
                          icon={<PlusOutlined />}
                          disabled={fields.length >= MAX_ATTRIBUTE_KEYS}
                          onClick={() => add('')}
                        >
                          添加规格维度
                        </Button>
                      </>
                    )}
                  </Form.List>
                </Form.Item>
              ) : null
            }
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="无法删除"
        open={deleteBlockedOpen}
        onOk={closeDeleteBlockedModal}
        onCancel={closeDeleteBlockedModal}
        okText="确定"
        cancelButtonProps={{ style: { display: 'none' } }}
        centered
        destroyOnClose
      >
        {deleteBlockedContent}
      </Modal>
    </PageLayout>
  )
}
