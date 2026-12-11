import {
  createAdminUserSchema,
  USER_ROLE_LABELS,
  USER_ROLES,
  type CreateAdminUserBody,
  type CreateAdminUserInput,
  type UserRole,
} from '@check-top/shared'
import { zodResolver } from '@hookform/resolvers/zod'
import { UserPlus } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { useForm } from 'react-hook-form'

import { createAdminUser } from '../users.api'

import {
  Button,
  Dialog,
  Form,
  FormFieldItem,
  Input,
  Select,
} from '@/components/ui'

const DEFAULT_VALUES: CreateAdminUserBody = {
  username: '',
  password: '',
  fullName: '',
  role: 'staff',
}

const ROLE_OPTIONS = USER_ROLES.map((role) => ({
  value: role,
  label: USER_ROLE_LABELS[role],
}))

const FORM_ID = 'admin-user-create-form'

interface UserCreateDialogPropsInterface {
  isOpen: boolean
  onClose: () => void
  onCreated: () => void
}

function UserCreateForm({
  onClose,
  onCreated,
  onSubmittingChange,
}: Omit<UserCreateDialogPropsInterface, 'isOpen'> & {
  onSubmittingChange: (isSubmitting: boolean) => void
}): ReactElement {
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<CreateAdminUserBody, unknown, CreateAdminUserInput>({
    defaultValues: DEFAULT_VALUES,
    resolver: zodResolver(createAdminUserSchema),
  })
  const { isSubmitting } = form.formState

  useEffect(() => {
    onSubmittingChange(isSubmitting)
  }, [isSubmitting, onSubmittingChange])

  async function handleSubmit(values: CreateAdminUserInput): Promise<void> {
    setFormError(null)
    try {
      await createAdminUser(values)
      onCreated()
      onClose()
    } catch (error) {
      setFormError(
        error instanceof Error && error.message
          ? error.message
          : 'Không tạo được tài khoản.',
      )
    }
  }

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        noValidate
        onSubmit={form.handleSubmit(handleSubmit)}
        className="flex flex-col gap-4 px-4 py-5 sm:px-6"
      >
        <FormFieldItem
          control={form.control}
          name="username"
          label="Tên tài khoản"
        >
          {(field) => (
            <Input {...field} autoComplete="off" placeholder="vd: nguyenvana" />
          )}
        </FormFieldItem>
        <FormFieldItem
          control={form.control}
          name="fullName"
          label="Tên hiển thị"
          description="Để trống sẽ dùng tên tài khoản"
        >
          {(field) => <Input {...field} value={field.value ?? ''} />}
        </FormFieldItem>
        <FormFieldItem control={form.control} name="password" label="Mật khẩu">
          {(field) => (
            <Input {...field} type="password" autoComplete="new-password" />
          )}
        </FormFieldItem>
        <FormFieldItem control={form.control} name="role" label="Quyền">
          {(field) => (
            <Select<UserRole>
              options={ROLE_OPTIONS}
              value={field.value ?? 'staff'}
              onChange={(role) => field.onChange(role ?? 'staff')}
            />
          )}
        </FormFieldItem>
        {formError ? (
          <p role="alert" className="fs-12.5 text-danger">
            {formError}
          </p>
        ) : null}
      </form>
    </Form>
  )
}

/** Super admin tạo tài khoản mới (không có đăng ký công khai). */
export function UserCreateDialog({
  isOpen,
  onClose,
  onCreated,
}: UserCreateDialogPropsInterface): ReactElement {
  const [isSubmitting, setIsSubmitting] = useState(false)
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      icon={<UserPlus aria-hidden />}
      title="Tạo tài khoản"
      description="Tài khoản dùng được ngay sau khi tạo"
      footer={
        <>
          <Button variant="secondary" className="ml-auto" onClick={onClose}>
            Huỷ
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            loading={isSubmitting}
            loadingText="Đang tạo…"
          >
            Tạo tài khoản
          </Button>
        </>
      }
    >
      {isOpen ? (
        <UserCreateForm
          onClose={onClose}
          onCreated={onCreated}
          onSubmittingChange={setIsSubmitting}
        />
      ) : null}
    </Dialog>
  )
}
