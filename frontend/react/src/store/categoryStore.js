import { create } from 'zustand'
import { getCategoryTree } from '../services/category'

/** 接口未就绪时的 mock 分类树 */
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
    })
    for (const child of node.children || []) {
      rows.push({
        id: child.id,
        parent_id: child.parent_id,
        name: child.name,
        level: child.level,
        parentName: node.name,
      })
    }
  }
  return rows
}

function appendCategoryToTree(tree, category) {
  const node = {
    id: category.id,
    parent_id: category.parent_id ?? 0,
    name: category.name,
    level: category.level,
  }

  if (category.level === 1) {
    return [...tree, { ...node, children: [] }]
  }

  return tree.map((parent) => {
    if (parent.id !== category.parent_id) return parent
    return {
      ...parent,
      children: [...(parent.children || []), node],
    }
  })
}

function updateCategoryNameInTree(tree, id, name) {
  return tree.map((node) => {
    if (node.id === id) return { ...node, name }
    if (node.children?.length) {
      return {
        ...node,
        children: node.children.map((child) =>
          child.id === id ? { ...child, name } : child,
        ),
      }
    }
    return node
  })
}

function removeCategoryFromTree(tree, id) {
  return tree
    .filter((node) => node.id !== id)
    .map((node) => ({
      ...node,
      children: (node.children || []).filter((child) => child.id !== id),
    }))
}

function applyTree(tree) {
  return {
    categoryTree: tree,
    flatCategories: flattenCategoryTree(tree),
  }
}

const useCategoryStore = create((set, get) => ({
  categoryTree: [],
  flatCategories: [],
  loading: false,

  async loadCategories() {
    set({ loading: true })
    try {
      const data = await getCategoryTree()
      const tree = Array.isArray(data) && data.length > 0 ? data : MOCK_CATEGORY_TREE
      set({ ...applyTree(tree), loading: false })
    } catch {
      set({ ...applyTree(MOCK_CATEGORY_TREE), loading: false })
    }
  },

  addCategory(item) {
    const tree = appendCategoryToTree(get().categoryTree, item)
    set(applyTree(tree))
  },

  updateCategoryName(id, name) {
    const tree = updateCategoryNameInTree(get().categoryTree, id, name)
    set(applyTree(tree))
  },

  removeCategory(id) {
    const tree = removeCategoryFromTree(get().categoryTree, id)
    set(applyTree(tree))
  },
}))

export default useCategoryStore
