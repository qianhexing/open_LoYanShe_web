/**
 * 手账本列表：首本「手账列表」进全部手账；其余为合集 pk_type=2。
 * 自定义本 CRUD / 本内条目均走 `/comp/*`（非新建 journal_book 表）。
 */

import type { Compilations, JournalBook } from '@/types/api'
import {
  COMP_PK_TYPE_JOURNAL_FOLDER,
  deleteComp,
  deleteCompList,
  getCompMy,
  insertComp,
  insertCompDetail,
  updateComp,
} from '@/api/compilations'

export type { JournalBook }

const DEFAULT_BOOK: JournalBook = {
  book_id: 0,
  book_name: '手账列表',
  book_cover: '',
  is_default: true,
}

function storageKey(userId: number) {
  return `loys_journal_books_v1_${userId}`
}

function normalizeCustomStyle(
  raw: unknown,
): Record<string, unknown> | null | undefined {
  if (raw == null) return raw as null | undefined
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return null
    }
    return null
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  return null
}

function compToBook(row: Compilations): JournalBook | null {
  const id = Number(row.comp_id)
  if (!Number.isFinite(id) || id <= 0) return null
  const name = String(row.comp_name ?? '').trim()
  if (!name) return null
  return {
    book_id: id,
    book_name: name.slice(0, 32),
    book_cover: String(row.comp_cover ?? ''),
    book_desc: String(row.comp_describe ?? '').trim().slice(0, 80),
    custom_style: normalizeCustomStyle(row.custom_style) ?? null,
    is_default: false,
    create_time: row.create_date,
    user_id: row.create_user ?? undefined,
    sort: row.sort,
  }
}

function normalizeLocal(raw: unknown): JournalBook[] {
  const list = Array.isArray(raw) ? raw : []
  const customs: JournalBook[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = Number(row.book_id)
    if (!Number.isFinite(id) || id <= 0) continue
    const name = String(row.book_name ?? '').trim()
    if (!name) continue
    customs.push({
      book_id: id,
      book_name: name.slice(0, 32),
      book_cover: String(row.book_cover ?? ''),
      book_desc: String(row.book_desc ?? '').trim().slice(0, 80),
      custom_style: normalizeCustomStyle(row.custom_style) ?? null,
      is_default: false,
      create_time: typeof row.create_time === 'string' ? row.create_time : undefined,
    })
  }
  customs.sort((a, b) => (a.sort ?? a.book_id) - (b.sort ?? b.book_id))
  return [{ ...DEFAULT_BOOK }, ...customs]
}

function readLocal(userId: number): JournalBook[] {
  if (!import.meta.client || !userId) return [{ ...DEFAULT_BOOK }]
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return [{ ...DEFAULT_BOOK }]
    return normalizeLocal(JSON.parse(raw))
  } catch {
    return [{ ...DEFAULT_BOOK }]
  }
}

function writeLocal(userId: number, books: JournalBook[]) {
  if (!import.meta.client || !userId) return
  const customs = books.filter((b) => !b.is_default && b.book_id > 0)
  localStorage.setItem(storageKey(userId), JSON.stringify(customs))
}

export function useJournalBooks(userId: MaybeRefOrGetter<number | null | undefined>) {
  const books = ref<JournalBook[]>([{ ...DEFAULT_BOOK }])
  const loading = ref(false)
  const remoteReady = ref(false)

  const uid = computed(() => {
    const n = Number(toValue(userId) || 0)
    return Number.isFinite(n) && n > 0 ? n : 0
  })

  function persistLocal() {
    writeLocal(uid.value, books.value)
  }

  async function reload() {
    const id = uid.value
    if (!id) {
      books.value = [{ ...DEFAULT_BOOK }]
      remoteReady.value = false
      return
    }
    loading.value = true
    try {
      const remote = await getCompMy({ pk_type: COMP_PK_TYPE_JOURNAL_FOLDER })
      const customs = remote
        .map(compToBook)
        .filter((b): b is JournalBook => b != null)
        .sort((a, b) => (a.sort ?? a.book_id) - (b.sort ?? b.book_id))
      books.value = [{ ...DEFAULT_BOOK }, ...customs]
      persistLocal()
      remoteReady.value = true
    } catch (e) {
      console.warn('[useJournalBooks] /comp/my 失败，回退 localStorage', e)
      books.value = readLocal(id)
      remoteReady.value = false
    } finally {
      loading.value = false
    }
  }

  watch(
    uid,
    () => {
      void reload()
    },
    { immediate: true },
  )

  async function createBook(input: {
    book_name: string
    book_cover?: string
    book_desc?: string
    custom_style?: Record<string, unknown> | null
  }): Promise<JournalBook> {
    const name = input.book_name.trim().slice(0, 32)
    if (!name) throw new Error('请填写手账本名称')
    const cover = (input.book_cover || '').trim()
    const desc = (input.book_desc || '').trim().slice(0, 80)
    const style =
      input.custom_style !== undefined
        ? normalizeCustomStyle(input.custom_style) ?? null
        : undefined

    try {
      const res = await insertComp({
        pk_type: COMP_PK_TYPE_JOURNAL_FOLDER,
        comp_name: name,
        comp_cover: cover || undefined,
        comp_describe: desc || undefined,
        ...(style ? { custom_style: style } : {}),
      })
      const created = compToBook(res.data)
      if (!created) throw new Error('手账本创建失败')
      /** 接口未回写描述时以前端值为准 */
      if (desc && !created.book_desc) created.book_desc = desc
      if (style && !created.custom_style) created.custom_style = style
      books.value = [...books.value, created]
      persistLocal()
      remoteReady.value = true
      return created
    } catch (e) {
      if (remoteReady.value) throw e
      console.warn('[useJournalBooks] /comp/insert 失败，本地创建', e)
      const book: JournalBook = {
        book_id: Date.now(),
        book_name: name,
        book_cover: cover,
        book_desc: desc,
        custom_style: style ?? null,
        is_default: false,
        create_time: new Date().toISOString(),
      }
      books.value = [...books.value, book]
      persistLocal()
      return book
    }
  }

  async function updateBook(
    bookId: number,
    patch: Partial<Pick<JournalBook, 'book_name' | 'book_cover' | 'book_desc' | 'custom_style'>>,
  ): Promise<void> {
    if (bookId <= 0) return
    const name = patch.book_name?.trim()
      ? patch.book_name.trim().slice(0, 32)
      : undefined
    const cover =
      patch.book_cover !== undefined ? String(patch.book_cover) : undefined
    const descTouched = patch.book_desc !== undefined
    const desc = descTouched ? String(patch.book_desc || '').trim().slice(0, 80) : undefined
    const styleTouched = patch.custom_style !== undefined
    const style = styleTouched
      ? normalizeCustomStyle(patch.custom_style) ?? null
      : undefined

    try {
      await updateComp({
        comp_id: bookId,
        ...(name !== undefined ? { comp_name: name } : {}),
        ...(cover !== undefined ? { comp_cover: cover } : {}),
        ...(descTouched ? { comp_describe: desc || '' } : {}),
        ...(styleTouched ? { custom_style: style } : {}),
      })
      remoteReady.value = true
    } catch (e) {
      if (remoteReady.value) throw e
      console.warn('[useJournalBooks] /comp/update 失败，仅本地更新', e)
    }

    books.value = books.value.map((b) => {
      if (b.book_id !== bookId) return b
      return {
        ...b,
        book_name: name ?? b.book_name,
        book_cover: cover !== undefined ? cover : b.book_cover,
        book_desc: descTouched ? desc : b.book_desc,
        custom_style: styleTouched ? style : b.custom_style,
      }
    })
    persistLocal()
  }

  async function removeBook(bookId: number): Promise<void> {
    if (bookId <= 0) return
    try {
      await deleteComp({ comp_id: bookId })
      remoteReady.value = true
    } catch (e) {
      if (remoteReady.value) throw e
      console.warn('[useJournalBooks] /comp/delete 失败，仅本地删除', e)
    }
    books.value = books.value.filter((b) => b.book_id !== bookId)
    persistLocal()
  }

  function findBook(bookId: number): JournalBook | undefined {
    return books.value.find((b) => b.book_id === bookId)
  }

  /** 将手账条目挂到指定手账本（合集 detail；library_id = journal_id） */
  async function linkJournalToBook(bookId: number, journalId: number): Promise<void> {
    if (!bookId || bookId <= 0 || !journalId) return
    await insertCompDetail({
      comp_id: bookId,
      library_id: journalId,
    })
  }

  /** 从指定手账本移除条目（仅合集关联，不删手账本身） */
  async function unlinkJournalFromBook(bookId: number, journalId: number): Promise<void> {
    if (!bookId || bookId <= 0 || !journalId) return
    await deleteCompList({
      comp_id: bookId,
      library_id: journalId,
    })
  }

  return {
    books,
    loading,
    remoteReady,
    reload,
    createBook,
    updateBook,
    removeBook,
    findBook,
    linkJournalToBook,
    unlinkJournalFromBook,
    DEFAULT_BOOK,
  }
}
