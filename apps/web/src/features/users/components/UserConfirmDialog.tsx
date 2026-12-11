import { DISABLED_REASON_MAX_LENGTH, type AdminUser } from '@check-top/shared'
import { Lock, Trash2 } from 'lucide-react'
import { useId, useState, type ReactElement } from 'react'

import { Button, Dialog, Input } from '@/components/ui'

export type UserConfirmActionType = 'disable' | 'delete'

interface UserConfirmDialogPropsInterface {
  action: UserConfirmActionType | null
  user: AdminUser | null
  onClose: () => void
  /** `reason` chỉ có khi khoá */
  onConfirm: (reason: string) => Promise<void>
}

const CONTENT = {
  disable: {
    icon: <Lock aria-hidden />,
    title: 'Khoá tài khoản',
    confirmLabel: 'Khoá tài khoản',
    description: (username: string) =>
      `“${username}” sẽ bị đăng xuất khỏi mọi thiết bị và không đăng nhập được cho tới khi mở khoá.`,
  },
  delete: {
    icon: <Trash2 aria-hidden />,
    title: 'Xoá tài khoản',
    confirmLabel: 'Xoá vĩnh viễn',
    description: (username: string) =>
      `Xoá “${username}” cùng toàn bộ group, lịch sử kiểm tra và số liệu phân tích. Không thể hoàn tác.`,
  },
} as const

/** Xác nhận khoá (kèm lý do tuỳ chọn) hoặc xoá user. */
export function UserConfirmDialog({
  action,
  user,
  onClose,
  onConfirm,
}: UserConfirmDialogPropsInterface): ReactElement | null {
  const [reason, setReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const reasonId = useId()
  if (!action || !user) return null
  const content = CONTENT[action]

  async function handleConfirm(): Promise<void> {
    setIsSubmitting(true)
    try {
      await onConfirm(reason.trim())
      setReason('')
      onClose()
    } catch {
      // Lỗi đã được toast — giữ dialog để thử lại
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      isOpen
      onClose={onClose}
      icon={content.icon}
      iconTone="danger"
      title={content.title}
      footer={
        <>
          <Button variant="secondary" className="ml-auto" onClick={onClose}>
            Huỷ
          </Button>
          <Button
            variant="destructive"
            loading={isSubmitting}
            onClick={() => void handleConfirm()}
          >
            {content.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 px-4 py-5 fs-13.5 sm:px-6">
        <p>{content.description(user.username)}</p>
        {action === 'disable' ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={reasonId} className="fs-12.5 font-semibold">
              Lý do (tuỳ chọn)
            </label>
            <Input
              id={reasonId}
              value={reason}
              maxLength={DISABLED_REASON_MAX_LENGTH}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
        ) : null}
      </div>
    </Dialog>
  )
}
