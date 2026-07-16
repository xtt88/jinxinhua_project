import { create } from 'zustand'
import { USE_MOCK } from '../config/api'

/** 仅 USE_MOCK=true 时使用；真实环境由 loadCategories 从接口拉取 */
const MOCK_CATEGORY_TREE = [
  {
    id: 1,
    parent_id: 0,
    name: '工业设备',
    level: 1,
    children: [
      { id: 3, parent_id: 1, name: '五金工具', level: 2 },
      { id: 5, parent_id: 1, name: '物流设备', level: 2 },
      { id: 9, parent_id: 1, name: '电气照明', level: 2 },
    ],
  },
  {
    id: 2,
    parent_id: 0,
    name: '办公用品',
    level: 1,
    children: [{ id: 7, parent_id: 2, name: '办公家具', level: 2 }],
  },
  {
    id: 4,
    parent_id: 0,
    name: '包装耗材',
    level: 1,
    children: [{ id: 11, parent_id: 4, name: '包装材料', level: 2 }],
  },
]

const STORAGE_KEY = 'mock_category_tree'

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : cloneTree(MOCK_CATEGORY_TREE)
  } catch {
    return cloneTree(MOCK_CATEGORY_TREE)
  }
}

function saveToStorage(tree) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tree))
}

function cloneTree(tree) {
  return JSON.parse(JSON.stringify(tree))
}

function calcNextId(tree) {
  let max = 0
  for (const node of tree || []) {
    max = Math.max(max, node.id)
    for (const child of node.children || []) {
      max = Math.max(max, child.id)
    }
  }
  return max + 1
}

function findCategoryInTree(tree, id) {
  for (const node of tree) {
    if (node.id === id) {
      return { node, isRoot: true }
    }
    for (const child of node.children || []) {
      if (child.id === id) {
        return { node: child, isRoot: false }
      }
    }
  }
  return null
}

/**
 * 将分类树拍平为有序列表：[一级A, 一级A子1, 一级A子2, 一级B, ...]
 */
export function flattenCategoryTree(tree) {
  const rows = []
  for (const node of tree || []) {
    rows.push({
      id: node.id,
      parent_id: node.parent_id,
      name: node.name,
      level: node.level,
      parentName: null,
      attribute_schema: node.attribute_schema ?? null,
    })
    for (const child of node.children || []) {
      rows.push({
        id: child.id,
        parent_id: child.parent_id,
        name: child.name,
        level: child.level,
        parentName: node.name,
        attribute_schema: child.attribute_schema ?? null,
      })
    }
  }
  return rows
}

function applyTree(tree) {
  return {
    categoryTree: tree,
    flatCategories: flattenCategoryTree(tree),
  }
}

const initialTree = USE_MOCK ? loadFromStorage() : []

const useCategoryStore = create((set, get) => ({
  categoryTree: initialTree,
  flatCategories: flattenCategoryTree(initialTree),
  loading: false,
  _nextId: calcNextId(initialTree),

  getCategoryTree() {
    return get().categoryTree
  },

  addCategory(data) {
    const id = get()._nextId
    const node = {
      id,
      parent_id: data.parent_id ?? 0,
      name: data.name,
      level: data.level,
      attribute_schema: data.attribute_schema ?? null,
    }

    let newTree
    let createdNode

    if (data.level === 1) {
      createdNode = { ...node, children: [] }
      newTree = [...get().categoryTree, createdNode]
    } else {
      const parentExists = get().categoryTree.some((item) => item.id === data.parent_id)
      if (!parentExists) {
        throw new Error('父分类不存在')
      }
      createdNode = { ...node }
      newTree = get().categoryTree.map((parent) => {
        if (parent.id !== data.parent_id) return parent
        return {
          ...parent,
          children: [...(parent.children || []), createdNode],
        }
      })
    }

    set({
      ...applyTree(newTree),
      _nextId: id + 1,
    })
    saveToStorage(newTree)

    return createdNode
  },

  updateCategory(id, data) {
    let updatedNode = null

    const newTree = get().categoryTree.map((node) => {
      if (node.id === id) {
        updatedNode = { ...node }
        Object.assign(updatedNode, data)
        return updatedNode
      }

      if (!node.children?.length) return node

      let childChanged = false
      const children = node.children.map((child) => {
        if (child.id !== id) return child
        childChanged = true
        updatedNode = { ...child }
        Object.assign(updatedNode, data)
        return updatedNode
      })

      return childChanged ? { ...node, children } : node
    })

    if (!updatedNode) {
      throw new Error('分类不存在')
    }

    set(applyTree(newTree))
    saveToStorage(newTree)
    return updatedNode
  },

  deleteCategory(id) {
    const found = findCategoryInTree(get().categoryTree, id)
    if (!found) {
      throw new Error('分类不存在')
    }

    const { node, isRoot } = found

    if (node.level === 1 && (node.children?.length ?? 0) > 0) {
      throw new Error('该分类下还有子分类，无法删除')
    }

    const newTree = isRoot
      ? get().categoryTree.filter((item) => item.id !== id)
      : get().categoryTree.map((parent) => ({
          ...parent,
          children: (parent.children || []).filter((child) => child.id !== id),
        }))

    set(applyTree(newTree))
    saveToStorage(newTree)
    return null
  },

  resetCategories() {
    localStorage.removeItem(STORAGE_KEY)
    const tree = cloneTree(MOCK_CATEGORY_TREE)
    set({
      ...applyTree(tree),
      _nextId: calcNextId(tree),
    })
  },

  async loadCategories() {
    set({ loading: true })
    try {
      const { getCategoryTree } = await import('../services/product')
      const response = await getCategoryTree()
      const tree = Array.isArray(response) ? response : response?.data
      if (Array.isArray(tree)) {
        set({ ...applyTree(tree), loading: false })
        return tree
      }
      throw new Error('分类数据格式错误')
    } catch (error) {
      set({ loading: false })
      throw error
    }
  },
}))

export default useCategoryStore
