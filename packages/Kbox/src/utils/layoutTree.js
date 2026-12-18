/**
 * 分割树（split tree）布局工具。
 *
 * 节点只有两种形态：
 *   leaf  -> { kind: 'leaf', id }
 *   split -> { kind: 'split', axis: 'x' | 'y', children: node[], sizes: number[] }
 *
 * axis 'x' 表示水平方向并排（列），'y' 表示垂直方向堆叠（行）。
 * sizes 是同轴方向上的权重，布局时按权重比例分配像素长度。
 * 所有结构变更函数都返回新树，便于用 shallowRef 触发更新。
 */

export const createLeaf = (id) => ({ kind: 'leaf', id })

export const createSplit = (axis, children, sizes) => ({
  kind: 'split',
  axis,
  children,
  sizes: sizes ?? children.map(() => 1)
})

const isLeaf = (node) => node?.kind === 'leaf'

export const findPath = (node, id, path = []) => {
  if (!node) return null
  if (isLeaf(node)) return node.id === id ? path : null
  for (let index = 0; index < node.children.length; index += 1) {
    const found = findPath(node.children[index], id, [...path, index])
    if (found) return found
  }
  return null
}

export const nodeAt = (node, path) => path.reduce((current, index) => current?.children?.[index], node)

const replaceNode = (node, path, replacement) => {
  if (!path.length) return replacement
  const [head, ...rest] = path
  const children = [...node.children]
  children[head] = replaceNode(node.children[head], rest, replacement)
  return { ...node, children }
}

/** 删除一个叶子；父节点只剩一个子节点时自动收拢，避免残留单分支 split。 */
export const removeLeaf = (node, id) => {
  if (!node) return null
  if (isLeaf(node)) return node.id === id ? null : node

  const children = []
  const sizes = []
  node.children.forEach((child, index) => {
    const next = removeLeaf(child, id)
    if (next) {
      children.push(next)
      sizes.push(node.sizes[index] ?? 1)
    }
  })
  if (!children.length) return null
  if (children.length === 1) return children[0]
  return createSplit(node.axis, children, sizes)
}

export const swapLeaves = (node, first, second) => {
  if (!node) return node
  if (isLeaf(node)) {
    if (node.id === first) return createLeaf(second)
    if (node.id === second) return createLeaf(first)
    return node
  }
  return createSplit(node.axis, node.children.map((child) => swapLeaves(child, first, second)), node.sizes)
}

/**
 * 把 sourceId 停靠到 targetId 的某一侧。
 * left / right 进入 x 轴，top / bottom 进入 y 轴，center 表示两者交换位置。
 */
export const insertLeaf = (root, targetId, sourceId, side) => {
  if (!root) return createLeaf(sourceId)
  if (side === 'center') return swapLeaves(root, targetId, sourceId)

  const axis = side === 'left' || side === 'right' ? 'x' : 'y'
  const after = side === 'right' || side === 'bottom'
  const leaf = createLeaf(sourceId)
  const tree = findPath(root, sourceId) ? removeLeaf(root, sourceId) : root

  const path = findPath(tree, targetId)
  if (!path) return tree

  const parentPath = path.slice(0, -1)
  const index = path[path.length - 1]
  const parent = nodeAt(tree, parentPath)

  if (parent && parent.kind === 'split' && parent.axis === axis) {
    const children = [...parent.children]
    const sizes = [...parent.sizes]
    const anchor = sizes[index] ?? 1
    children.splice(after ? index + 1 : index, 0, leaf)
    if (after) {
      sizes.splice(index + 1, 0, anchor / 2)
      sizes[index] = anchor / 2
    } else {
      sizes.splice(index, 0, anchor / 2)
      sizes[index + 1] = anchor / 2
    }
    return replaceNode(tree, parentPath, createSplit(axis, children, sizes))
  }

  const targetNode = nodeAt(tree, path)
  const wrapper = createSplit(axis, after ? [targetNode, leaf] : [leaf, targetNode], [1, 1])
  return replaceNode(tree, path, wrapper)
}

/**
 * 新面板的自动落位：按列数生成"若干行、每行若干列"的结构。
 * 行内未满则追加到该行，否则另起一行。
 */
export const insertLeafAuto = (root, id, columns = 2) => {
  const leaf = createLeaf(id)
  if (!root) return leaf

  const cols = Math.max(1, columns)
  if (cols === 1) {
    if (root.kind === 'split' && root.axis === 'y') {
      return createSplit('y', [...root.children, leaf], [...root.sizes, 1])
    }
    return createSplit('y', [root, leaf], [1, 1])
  }

  if (root.kind === 'split' && root.axis === 'y') {
    const children = [...root.children]
    const sizes = [...root.sizes]
    const lastIndex = children.length - 1
    const last = children[lastIndex]
    const isRow = last.kind === 'split' && last.axis === 'x'
    if (isRow && last.children.length >= cols) {
      children.push(leaf)
      sizes.push(1)
      return createSplit('y', children, sizes)
    }
    children[lastIndex] = isRow
      ? createSplit('x', [...last.children, leaf], [...last.sizes, 1])
      : createSplit('x', [last, leaf], [1, 1])
    return createSplit('y', children, sizes)
  }

  if (root.kind === 'split' && root.axis === 'x') {
    if (root.children.length < cols) {
      return createSplit('x', [...root.children, leaf], [...root.sizes, 1])
    }
    return createSplit('y', [root, leaf], [1, 1])
  }

  return createSplit('x', [root, leaf], [1, 1])
}

/** 按给定列数一次性生成网格树，用于首次拿到容器尺寸后的规范化布局。 */
export const buildGrid = (ids, columns = 2) => {
  if (!ids.length) return null

  const cols = Math.max(1, columns)
  if (ids.length === 1 || cols === 1) {
    return ids.reduce((tree, id) => (
      tree ? createSplit('y', [tree, createLeaf(id)], [1, 1]) : createLeaf(id)
    ), null)
  }

  const rowNodes = []
  for (let index = 0; index < ids.length; index += cols) {
    const row = ids.slice(index, index + cols)
    rowNodes.push(row.length === 1
      ? createLeaf(row[0])
      : createSplit('x', row.map((id) => createLeaf(id)), row.map(() => 1)))
  }
  return rowNodes.length === 1 ? rowNodes[0] : createSplit('y', rowNodes, rowNodes.map(() => 1))
}

/** 收集树中所有叶子 id，用于校验声明式布局是否覆盖了全部面板。 */
export const collectIds = (node) => {
  if (!node) return []
  if (isLeaf(node)) return [node.id]
  return node.children.reduce((ids, child) => ids.concat(collectIds(child)), [])
}

/**
 * 把声明式布局描述转成分割树。
 * 分支节点写 { axis, children, sizes? }，叶子节点写 { name }；
 * 名字找不到对应面板、或分支下没有有效叶子时该节点被忽略。
 */
export const specToTree = (spec, idsByName) => {
  if (!spec) return null

  if (!spec.axis) {
    const id = idsByName?.[spec.name]
    return id ? createLeaf(id) : null
  }

  const children = []
  const sizes = []
  const source = spec.children || []
  source.forEach((child, index) => {
    const built = specToTree(child, idsByName)
    if (!built) return
    children.push(built)
    sizes.push(spec.sizes?.[index] ?? 1)
  })
  if (!children.length) return null
  return children.length === 1
    ? children[0]
    : createSplit(spec.axis === 'y' ? 'y' : 'x', children, sizes)
}

/** 把当前分割树导出成 layout 属性可用的声明结构，用于保存/恢复布局。
 *  isMinimized 是可选回调，签名 (leafId) => boolean；为 true 的叶子会在导出的 spec 上
 *  追加 minimized: true，恢复时 KBox 会据此还原最小化状态。
 */
export const treeToSpec = (node, nameById, isMinimized) => {
  if (!node) return null
  if (isLeaf(node)) {
    const name = nameById?.[node.id]
    const minimized = !!isMinimized?.(node.id)
    const leaf = name ? { name } : { id: node.id }
    if (minimized) leaf.minimized = true
    return leaf
  }
  return {
    axis: node.axis,
    sizes: [...node.sizes],
    children: node.children.map((child) => treeToSpec(child, nameById, isMinimized)).filter(Boolean)
  }
}

/**
 * 递归计算每个叶子的像素矩形，并顺带收集分割条信息。
 * 隐藏（最小化）的叶子不参与尺寸分配，其空间由兄弟节点自动接管。
 */
// 递归判断一个分支下是否还有可见叶子：整行/整列都被最小化时，
// 该分支必须从父级的尺寸分配中剔除，剩余分支才能真正占满空间。
const hasVisibleLeaf = (node, isHidden) => {
  if (!node) return false
  if (node.kind === 'leaf') return !isHidden(node)
  return node.children.some((child) => hasVisibleLeaf(child, isHidden))
}

export const computeRects = (node, rect, options) => {
  if (!node) return
  const { out, sashes, sashSize, isHidden } = options
  options.counter = options.counter || { value: 0 }

  if (node.kind === 'leaf') {
    out[node.id] = rect
    return
  }

  const visible = node.children.filter((child) => hasVisibleLeaf(child, isHidden))
  if (!visible.length) return
  if (visible.length === 1) {
    computeRects(visible[0], rect, options)
    return
  }

  const weights = visible.map((child) => node.sizes[node.children.indexOf(child)] ?? 1)
  const total = weights.reduce((sum, value) => sum + value, 0) || 1
  const length = node.axis === 'x' ? rect.w : rect.h
  let offset = 0

  visible.forEach((child, index) => {
    const isLast = index === visible.length - 1
    const size = isLast ? length - offset : Math.round((weights[index] / total) * length)
    const childRect = node.axis === 'x'
      ? { x: rect.x + offset, y: rect.y, w: size, h: rect.h }
      : { x: rect.x, y: rect.y + offset, w: rect.w, h: size }

    computeRects(child, childRect, options)
    offset += size

    if (!isLast) {
      sashes.push({
        key: `sash-${options.counter.value++}`,
        axis: node.axis,
        x: node.axis === 'x' ? rect.x + offset - sashSize / 2 : rect.x,
        y: node.axis === 'x' ? rect.y : rect.y + offset - sashSize / 2,
        w: node.axis === 'x' ? sashSize : rect.w,
        h: node.axis === 'x' ? rect.h : sashSize,
        node,
        index: node.children.indexOf(child),
        nextIndex: node.children.indexOf(visible[index + 1]),
        span: length
      })
    }
  })
}
