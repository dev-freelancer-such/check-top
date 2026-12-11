import {
  GROUP_NAME_MAX_LENGTH,
  RANK_GROUP_ERROR_MESSAGES,
  rankGroupDraftSchema,
} from '@check-top/shared'
import { FolderPen, FolderPlus, Trash2 } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from 'react'

import {
  DOMAINS_PLACEHOLDER,
  KEYWORDS_PLACEHOLDER,
} from '../rank-checker.constants'
import { parseDomains, parseKeywords } from '../rank-checker.service'
import type {
  RankGroupDraftInterface,
  RankGroupInterface,
} from '../rank-checker.types'

import { Button, Dialog, Input, Textarea } from '@/components/ui'

interface RankGroupEditDialogPropsInterface {
  isOpen: boolean
  /** `null` = tạo group mới */
  group: RankGroupInterface | null
  /** Mọi group hiện có — để chặn trùng tên */
  groups: readonly RankGroupInterface[]
  /** Giá trị ban đầu khi tạo mới (VD: nội dung bộ đang nhập) */
  initialDraft?: Partial<RankGroupDraftInterface>
  /** Trả Promise → nút Lưu hiện loading tới khi xong */
  onSubmit: (draft: RankGroupDraftInterface) => void | Promise<void>
  onClose: () => void
}

interface EditFormStateInterface {
  name: string
  domainsText: string
  keywordsText: string
}

const TEXTAREA_CLASS_NAME = 'h-60 font-mono fs-13 leading-6'

/** "Bỏ qua 2 dòng không phải domain: abc, xyz" — dùng ở form nhập và dialog group. */
export function InvalidDomainsHint({
  entries,
}: {
  entries: readonly string[]
}): ReactElement | null {
  if (entries.length === 0) return null
  return (
    <span className="fs-12 font-normal text-warning">
      Bỏ qua {entries.length} dòng không phải domain:{' '}
      {entries.slice(0, 3).join(', ')}
      {entries.length > 3 ? '…' : ''}
    </span>
  )
}

function getInitialState(
  group: RankGroupInterface | null,
  initialDraft?: Partial<RankGroupDraftInterface>,
): EditFormStateInterface {
  return {
    name: group?.name ?? initialDraft?.name ?? '',
    domainsText: (group?.domains ?? initialDraft?.domains ?? []).join('\n'),
    keywordsText: (group?.keywords ?? initialDraft?.keywords ?? []).join('\n'),
  }
}

function RankGroupEditForm({
  group,
  groups,
  initialDraft,
  onSubmit,
  onClose,
  onDirtyChange,
}: Omit<RankGroupEditDialogPropsInterface, 'isOpen'> & {
  onDirtyChange: (isDirty: boolean) => void
}): ReactElement {
  const [state, setState] = useState(() => getInitialState(group, initialDraft))
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const nameInputId = useId()

  const { domains, invalidEntries } = parseDomains(state.domainsText)
  const keywords = parseKeywords(state.keywordsText)

  function patch(next: Partial<EditFormStateInterface>): void {
    setState((current) => ({ ...current, ...next }))
    setError(null)
  }

  /** Lỗi từ server (trùng tên, bị sửa ở nơi khác…) hiện ngay trong form, dialog giữ nguyên. */
  async function submitDraft(draft: RankGroupDraftInterface): Promise<void> {
    setIsSubmitting(true)
    try {
      await onSubmit(draft)
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Không lưu được group.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const initialState = getInitialState(group, initialDraft)
  const isDirty =
    state.name !== initialState.name ||
    state.domainsText !== initialState.domainsText ||
    state.keywordsText !== initialState.keywordsText

  // Báo lên dialog để mọi cách đóng (Huỷ, X, Esc, bấm ra ngoài) đều hỏi khi đang sửa dở
  useEffect(() => {
    onDirtyChange(isDirty)
  }, [isDirty, onDirtyChange])

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    // Dialog render qua portal nhưng submit vẫn nổi lên form check bên ngoài
    event.stopPropagation()
    // Cùng schema với API (@check-top/shared) → lỗi ở đây và ở server giống nhau
    const parsed = rankGroupDraftSchema.safeParse({
      name: state.name,
      domains,
      keywords,
    })
    if (!parsed.success) {
      return setError(parsed.error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ')
    }
    const draft = parsed.data
    // Trùng tên chỉ biết được nhờ danh sách group hiện có (server vẫn chặn lại bằng 409)
    const isDuplicate = groups.some(
      (item) =>
        item.id !== group?.id &&
        item.name.toLocaleLowerCase('vi') ===
          draft.name.toLocaleLowerCase('vi'),
    )
    if (isDuplicate) return setError(RANK_GROUP_ERROR_MESSAGES.nameTaken)
    void submitDraft(draft)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
      <div className="flex flex-col gap-1.5 fs-13 font-medium">
        <label htmlFor={nameInputId}>Tên group</label>
        <Input
          id={nameInputId}
          placeholder="VD: Dự án laptop cũ"
          maxLength={GROUP_NAME_MAX_LENGTH}
          value={state.name}
          onChange={(event) => patch({ name: event.target.value })}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 fs-13 font-medium">
          <span>
            Domain{' '}
            <span className="font-normal text-muted-foreground">
              ({domains.length} hợp lệ · mỗi dòng 1 domain)
            </span>
          </span>
          <Textarea
            className={TEXTAREA_CLASS_NAME}
            placeholder={DOMAINS_PLACEHOLDER}
            spellCheck={false}
            value={state.domainsText}
            onChange={(event) => patch({ domainsText: event.target.value })}
          />
          <InvalidDomainsHint entries={invalidEntries} />
        </label>
        <label className="flex flex-col gap-1.5 fs-13 font-medium">
          <span>
            Keyword{' '}
            <span className="font-normal text-muted-foreground">
              ({keywords.length} keyword · mỗi dòng 1 keyword)
            </span>
          </span>
          <Textarea
            className={TEXTAREA_CLASS_NAME}
            placeholder={KEYWORDS_PLACEHOLDER}
            spellCheck={false}
            value={state.keywordsText}
            onChange={(event) => patch({ keywordsText: event.target.value })}
          />
        </label>
      </div>
      {error ? (
        <p role="alert" className="fs-12.5 text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Huỷ
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {group ? 'Lưu thay đổi' : 'Tạo group'}
        </Button>
      </div>
    </form>
  )
}

/** Tạo / sửa group: tên + danh sách domain + danh sách keyword. */
function RankGroupEditDialog({
  isOpen,
  group,
  onClose,
  ...formProps
}: RankGroupEditDialogPropsInterface): ReactElement {
  const isDirtyRef = useRef(false)
  const handleDirtyChange = useCallback((isDirty: boolean) => {
    isDirtyRef.current = isDirty
  }, [])

  /** Đang sửa dở → hỏi trước khi đóng để không mất thay đổi. */
  function handleClose(): void {
    if (isDirtyRef.current && !window.confirm('Bỏ các thay đổi chưa lưu?')) {
      return
    }
    isDirtyRef.current = false
    onClose()
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      width={860}
      icon={group ? <FolderPen /> : <FolderPlus />}
      title={group ? `Sửa group “${group.name}”` : 'Tạo group mới'}
      description="Mỗi dòng 1 domain / 1 keyword · trùng lặp tự bỏ khi lưu"
    >
      {/* key: mở lại dialog → nạp lại dữ liệu mới nhất của group */}
      {isOpen ? (
        <RankGroupEditForm
          key={group?.id ?? 'new'}
          group={group}
          onClose={handleClose}
          onDirtyChange={handleDirtyChange}
          {...formProps}
        />
      ) : null}
    </Dialog>
  )
}

/** Xác nhận xoá group — form đang nhập vẫn giữ nguyên. */
function RankGroupDeleteDialog({
  groups,
  isDeleting = false,
  onConfirm,
  onClose,
}: {
  /** Group sẽ xoá — rỗng = đóng */
  groups: readonly RankGroupInterface[]
  isDeleting?: boolean
  onConfirm: () => void
  onClose: () => void
}): ReactElement {
  const [firstGroup] = groups
  const isBulk = groups.length > 1
  return (
    <Dialog
      isOpen={groups.length > 0}
      onClose={onClose}
      icon={<Trash2 />}
      iconTone="danger"
      title={isBulk ? `Xoá ${groups.length} group?` : 'Xoá group?'}
      description={
        isBulk
          ? 'Các group dưới đây sẽ bị xoá vĩnh viễn. Domain/keyword đang nhập trong form vẫn giữ nguyên.'
          : `Group “${firstGroup?.name ?? ''}” sẽ bị xoá vĩnh viễn. Domain/keyword đang nhập trong form vẫn giữ nguyên.`
      }
      footer={
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button
            variant="destructive"
            loading={isDeleting}
            onClick={onConfirm}
          >
            {isBulk ? `Xoá ${groups.length} group` : 'Xoá group'}
          </Button>
        </div>
      }
    >
      {isBulk ? (
        <ul className="max-h-60 divide-y divide-border overflow-y-auto px-6 py-2 fs-13">
          {groups.map((group) => (
            <li key={group.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate font-semibold">
                {group.name}
              </span>
              <span className="flex-none fs-12 text-muted-foreground">
                {group.domains.length} domain · {group.keywords.length} keyword
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Dialog>
  )
}

export { RankGroupDeleteDialog, RankGroupEditDialog }
