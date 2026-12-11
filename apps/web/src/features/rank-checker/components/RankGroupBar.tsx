import { FolderOpen, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'

import { isSameList, toGroupOptions } from '../rank-checker.service'
import type {
  RankGroupDraftInterface,
  RankGroupInterface,
} from '../rank-checker.types'
import type { UseRankGroupsResultInterface } from '../use-rank-groups'

import { RankGroupDeleteDialog, RankGroupEditDialog } from './RankGroupDialogs'

import { Button, Select } from '@/components/ui'

interface RankGroupBarPropsInterface {
  /** Dùng chung giữa các bộ để group mới tạo hiện ngay ở mọi bộ */
  groupsApi: UseRankGroupsResultInterface
  currentDomains: string[]
  currentKeywords: string[]
  disabled?: boolean
  /** Group đang gắn với bộ này lúc mount (VD: bộ thêm từ group) */
  initialGroupId?: string | null
  /** Đổ domain + keyword của group vào form */
  onLoad: (group: RankGroupInterface) => void
}

const DialogModeEnum = {
  CREATE: 'create',
  EDIT: 'edit',
  DELETE: 'delete',
} as const

type DialogModeEnumType = (typeof DialogModeEnum)[keyof typeof DialogModeEnum]

/** Chọn / lưu / sửa / xoá group domain + keyword (localStorage). */
function RankGroupBar({
  groupsApi,
  currentDomains,
  currentKeywords,
  disabled,
  initialGroupId = null,
  onLoad,
}: RankGroupBarPropsInterface): ReactElement {
  const { groups, createGroup, updateGroup, deleteGroup } = groupsApi
  const [selectedId, setSelectedId] = useState<string | null>(initialGroupId)
  const [dialogMode, setDialogMode] = useState<DialogModeEnumType | null>(null)
  /** Nội dung group lần cuối bộ này khớp với group — để tự nạp lại khi group bị sửa ở nơi khác */
  const syncedGroupRef = useRef<RankGroupInterface | null>(null)

  const selectedGroup = groups.find((group) => group.id === selectedId) ?? null
  const hasInput = currentDomains.length > 0 || currentKeywords.length > 0
  const isDirty =
    selectedGroup !== null &&
    (!isSameList(selectedGroup.domains, currentDomains) ||
      !isSameList(selectedGroup.keywords, currentKeywords))

  useEffect(() => {
    if (!selectedGroup) {
      syncedGroupRef.current = null
      return
    }
    if (
      isSameList(selectedGroup.domains, currentDomains) &&
      isSameList(selectedGroup.keywords, currentKeywords)
    ) {
      syncedGroupRef.current = selectedGroup
      return
    }
    const synced = syncedGroupRef.current
    // Group được sửa (VD: trong "Quản lý group") khi bộ chưa chỉnh gì → nạp bản mới
    if (
      synced?.id === selectedGroup.id &&
      synced.updatedAt !== selectedGroup.updatedAt &&
      isSameList(synced.domains, currentDomains) &&
      isSameList(synced.keywords, currentKeywords)
    ) {
      onLoad(selectedGroup)
    }
  })

  function closeDialog(): void {
    setDialogMode(null)
  }

  function handleSelect(nextId: string | null): void {
    setSelectedId(nextId)
    const group = groups.find((item) => item.id === nextId)
    if (group) onLoad(group)
  }

  /** Ghi nội dung bộ vào group; bị sửa ở nơi khác (409) → báo lỗi + nạp lại, không ghi đè. */
  async function handleSaveToSelected(): Promise<void> {
    if (!selectedGroup) return
    await updateGroup(selectedGroup.id, {
      domains: currentDomains,
      keywords: currentKeywords,
      expectedUpdatedAt: selectedGroup.updatedAt,
    })
  }

  async function handleEditSubmit(
    draft: RankGroupDraftInterface,
  ): Promise<void> {
    // `isInline`: lỗi ném ra để dialog hiện ngay trong form
    if (dialogMode === DialogModeEnum.CREATE) {
      const group = await createGroup(draft, { isInline: true })
      if (!group) return
      setSelectedId(group.id)
      // Nội dung có thể đã chỉnh trong dialog → đổ lại vào bộ
      onLoad(group)
    } else if (selectedGroup) {
      const updated = await updateGroup(
        selectedGroup.id,
        { ...draft, expectedUpdatedAt: selectedGroup.updatedAt },
        { isInline: true },
      )
      if (!updated) return
      if (!isDirty) onLoad(updated)
    }
    closeDialog()
  }

  async function handleDeleteConfirm(): Promise<void> {
    if (!selectedGroup) return
    if (!(await deleteGroup(selectedGroup.id))) return
    setSelectedId(null)
    closeDialog()
  }

  const isEditDialog =
    dialogMode === DialogModeEnum.CREATE || dialogMode === DialogModeEnum.EDIT

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-72 max-w-full">
        <Select<string>
          size="sm"
          leftIcon={<FolderOpen />}
          options={toGroupOptions(groups)}
          value={selectedId}
          onChange={handleSelect}
          placeholder={
            groups.length === 0 ? 'Chưa có group nào' : 'Chọn group để dùng'
          }
          emptyMessage="Chưa có group — nhập domain/keyword rồi bấm “Lưu group mới”"
          disabled={disabled}
        />
      </div>
      {selectedGroup ? (
        <>
          <Button
            size="sm"
            variant={isDirty ? 'soft' : 'secondary'}
            leftIcon={<Save aria-hidden />}
            // Bộ đang trống → không cho ghi đè group thành rỗng (API cũng chặn)
            disabled={disabled || !isDirty || !hasInput}
            title={
              hasInput ? undefined : 'Bộ đang trống — nhập domain hoặc keyword'
            }
            onClick={() => void handleSaveToSelected()}
          >
            Lưu vào group
          </Button>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Pencil aria-hidden />}
            disabled={disabled}
            onClick={() => setDialogMode(DialogModeEnum.EDIT)}
          >
            Sửa group
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-danger"
            leftIcon={<Trash2 aria-hidden />}
            disabled={disabled}
            onClick={() => setDialogMode(DialogModeEnum.DELETE)}
          >
            Xoá
          </Button>
        </>
      ) : null}
      <Button
        size="sm"
        variant="secondary"
        leftIcon={<Plus aria-hidden />}
        disabled={disabled || !hasInput}
        title={hasInput ? undefined : 'Nhập domain hoặc keyword trước'}
        onClick={() => setDialogMode(DialogModeEnum.CREATE)}
      >
        Lưu group mới
      </Button>
      {isDirty ? (
        <p className="basis-full fs-12 text-warning">
          Nội dung đang khác group “{selectedGroup?.name}” — bấm “Lưu vào group”
          để cập nhật hoặc “Lưu group mới” để tạo group khác.
        </p>
      ) : null}

      <RankGroupEditDialog
        isOpen={isEditDialog}
        group={dialogMode === DialogModeEnum.EDIT ? selectedGroup : null}
        groups={groups}
        initialDraft={{ domains: currentDomains, keywords: currentKeywords }}
        onSubmit={handleEditSubmit}
        onClose={closeDialog}
      />

      <RankGroupDeleteDialog
        groups={
          dialogMode === DialogModeEnum.DELETE && selectedGroup
            ? [selectedGroup]
            : []
        }
        onConfirm={() => void handleDeleteConfirm()}
        onClose={closeDialog}
      />
    </div>
  )
}

export { RankGroupBar }
