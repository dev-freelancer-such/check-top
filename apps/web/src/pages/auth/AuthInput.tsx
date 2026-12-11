import { Check, Eye, EyeOff } from 'lucide-react'
import {
  useState,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react'

import { cn } from '@/lib/utils'

interface AuthInputPropsInterface extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'className'
> {
  ref?: Ref<HTMLInputElement>
  icon?: ReactNode
  /** Hiện nút ẩn/hiện mật khẩu (type="password") */
  hasPasswordToggle?: boolean
  className?: string
}

/**
 * Ô nhập 46px của màn auth — icon 17px, lỗi viền wine + halo.
 * Trạng thái lỗi lấy từ `aria-invalid` (do `<FormFieldItem>` gắn vào).
 */
function AuthInput({
  icon,
  hasPasswordToggle = false,
  type = 'text',
  className,
  ...inputProps
}: AuthInputPropsInterface): ReactElement {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const resolvedType = hasPasswordToggle && isPasswordVisible ? 'text' : type
  const isInvalid =
    inputProps['aria-invalid'] === true || inputProps['aria-invalid'] === 'true'

  return (
    <div
      className={cn(
        'flex h-[46px] items-center gap-2.5 overflow-hidden rounded-input border bg-surface px-3 transition-[border-color,box-shadow]',
        '[&_svg]:size-[17px] [&_svg]:flex-none',
        isInvalid
          ? 'border-danger text-danger shadow-[0_0_0_3px_var(--color-danger-soft)]'
          : 'border-border text-muted-foreground focus-within:border-primary focus-within:shadow-halo hover:border-border-strong',
        className,
      )}
    >
      {icon}
      <input
        type={resolvedType}
        className="h-full min-w-0 flex-1 bg-transparent fs-13.5 text-foreground outline-none placeholder:text-muted-foreground"
        {...inputProps}
      />
      {hasPasswordToggle ? (
        <button
          type="button"
          onClick={() => setIsPasswordVisible((isVisible) => !isVisible)}
          aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
          aria-pressed={isPasswordVisible}
          className="grid size-6 flex-none place-items-center rounded text-muted-foreground hover:text-foreground focus-visible:shadow-focus focus-visible:outline-none"
        >
          {isPasswordVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </button>
      ) : null}
    </div>
  )
}

interface AuthCheckboxPropsInterface {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

/** Checkbox 18px r5 + nhãn bấm được (native input để label liên kết đúng). */
function AuthCheckbox({
  label,
  checked,
  onCheckedChange,
}: AuthCheckboxPropsInterface): ReactElement {
  return (
    <label className="flex cursor-pointer items-center gap-2 fs-13">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onCheckedChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="grid size-[18px] flex-none place-items-center rounded-[5px] border-[1.5px] border-border-strong bg-surface text-primary-foreground transition-colors peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:shadow-focus"
      >
        {checked ? <Check className="size-3 [--icon-stroke:2.4]" /> : null}
      </span>
      {label}
    </label>
  )
}

export { AuthCheckbox, AuthInput }
