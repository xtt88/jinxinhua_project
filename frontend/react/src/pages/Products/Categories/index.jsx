import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SearchOutlined } from '@ant-design/icons'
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
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from '../../../services/category'
import useCategoryStore from '../../../store/categoryStore'
import styles from './index.module.css'

const PAGE_SIZE = 10

function filterCategoryRows(rows, keyword) {
  const trimmed = keyword.trim().toLowerCase()
  if (!trimmed) return rows
  return rows.filter((row) => row.name.toLowerCase().includes(trimmed))
}

export default function ProductCategories() {
  const navigate = useNavigate()
  const [form] = Form.useForm()

  const categoryTree = useCategoryStore((state) => state.categoryTree)
  const flatCategories = useCategoryStore((state) => state.flatCategories)
  const loading = useCategoryStore((state) => state.loading)
  const loadCategories = useCategoryStore((state) => state.loadCategories)
  const addCategory = useCategoryStore((state) => state.addCategory)
  const updateCategoryName = useCategoryStore((state) => state.updateCategoryName)
  const removeCategory = useCategoryStore((state) => state.removeCategory)

  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const levelWatch = Form.useWatch('level', form)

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
    form.setFieldsValue({ level: 1 })
    setModalOpen(true)
  }

  const openEditModal = (record) => {
    setEditingRecord(record)
    form.setFieldsValue({
      name: record.name,
      level: record.level,
      parent_id: record.level === 2 ? record.parent_id : undefined,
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
        await updateCategory(editingRecord.id, { name: values.name.trim() })
        updateCategoryName(editingRecord.id, values.name.trim())
        message.success('更新成功')
        closeModal()
      } else {
        const level = values.level
        const parentId = level === 1 ? 0 : values.parent_id
        const response = await createCategory({
          name: values.name.trim(),
          level,
          parent_id: parentId,
        })
        const created = response?.data ?? response
        addCategory(created)
        message.success('添加成功')
        closeModal()
      }
    } catch (err) {
      if (err?.errorFields) return
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    setDeletingId(id)
    try {
      await deleteCategory(id)
      removeCategory(id)
      message.success('删除成功')
    } catch {
      // 错误已由 request 拦截器 message.error 提示
    } finally {
      setDeletingId(null)
    }
  }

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
        <Space size={4}>
          <button
            type="button"
            className={styles.editLink}
            onClick={() => openEditModal(record)}
          >
            编辑
          </button>
          <Popconfirm
            title="确定要删除该分类吗？"
            description="若分类下存在商品或子分类，将无法删除"
            okText="确定"
            cancelText="取消"
            onConfirm={() => handleDelete(record.id)}
          >
            <button
              type="button"
              className={styles.deleteLink}
              disabled={deletingId === record.id}
            >
              {deletingId === record.id ? '删除中…' : '删除'}
            </button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const isEditMode = Boolean(editingRecord)
  const showParentField = isEditMode
    ? editingRecord?.level === 2
    : levelWatch === 2

  return (
    <PageLayout
      title="产品类型"
      actions={
        <Button type="primary" onClick={openAddModal}>
          + 添加类型
        </Button>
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
        </Form>
      </Modal>
    </PageLayout>
  )
}
