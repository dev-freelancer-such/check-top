import * as React from 'react'
import {
  Controller,
  FormProvider,
  useFormContext,
  useFormState,
  type ControllerFieldState,
  type ControllerProps,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'

import { cn } from '@/lib/utils'

/**
 * Form primitives theo pattern shadcn/ui + react-hook-form:
 * <Form {...form}> → <FormField control name rules render={() => <FormItem>…} />.
 * Lỗi của field được đọc từ form state, không cần truyền `error` thủ công.
 * Dùng nhanh: <FormFieldItem> gộp sẵn label + control + description + message.
 */
const Form = FormProvider

interface FormFieldContextValueInterface {
  name: string
}

const FormFieldContext =
  React.createContext<FormFieldContextValueInterface | null>(null)

function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(props: ControllerProps<TFieldValues, TName>): React.ReactElement {
  return (
    <FormFieldContext.Provider value={{ name: props.name }}>
      <Controller {...props} />
    </FormFieldContext.Provider>
  )
}

interface FormItemContextValueInterface {
  id: string
}

const FormItemContext =
  React.createContext<FormItemContextValueInterface | null>(null)

function useFormField() {
  const fieldContext = React.useContext(FormFieldContext)
  const itemContext = React.useContext(FormItemContext)
  if (!fieldContext) throw new Error('useFormField must be used in <FormField>')
  if (!itemContext) throw new Error('useFormField must be used in <FormItem>')

  const { getFieldState } = useFormContext()
  const formState = useFormState({ name: fieldContext.name })
  const fieldState = getFieldState(fieldContext.name, formState)
  const { id } = itemContext

  return {
    name: fieldContext.name,
    formItemId: `${id}-form-item`,
    formDescriptionId: `${id}-form-item-description`,
    formMessageId: `${id}-form-item-message`,
    ...fieldState,
  }
}

function FormItem({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  const id = React.useId()
  return (
    <FormItemContext.Provider value={{ id }}>
      <div className={cn('flex flex-col gap-1.5', className)} {...props} />
    </FormItemContext.Provider>
  )
}

function FormLabel({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>): React.ReactElement {
  const { formItemId } = useFormField()
  return (
    <label
      htmlFor={formItemId}
      className={cn('fs-12.5 font-semibold', className)}
      {...props}
    />
  )
}

interface FormControlChildPropsInterface {
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

/** Gắn id / aria-invalid / aria-describedby vào control con duy nhất. */
function FormControl({
  children,
}: {
  children: React.ReactElement<FormControlChildPropsInterface>
}): React.ReactElement {
  const { error, formItemId, formDescriptionId, formMessageId } = useFormField()
  return React.cloneElement(children, {
    id: formItemId,
    'aria-describedby': error
      ? `${formDescriptionId} ${formMessageId}`
      : formDescriptionId,
    'aria-invalid': error ? true : undefined,
  })
}

function FormDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactElement {
  const { formDescriptionId } = useFormField()
  return (
    <p
      id={formDescriptionId}
      className={cn('fs-11.5 text-muted-foreground', className)}
      {...props}
    />
  )
}

function FormMessage({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactElement | null {
  const { error, formMessageId } = useFormField()
  const body = error?.message ?? children
  if (!body) return null
  return (
    <p
      id={formMessageId}
      role="alert"
      className={cn('fs-11.5 text-danger', className)}
      {...props}
    >
      {body}
    </p>
  )
}

interface FormFieldItemPropsInterface<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> extends Omit<ControllerProps<TFieldValues, TName>, 'render'> {
  label?: React.ReactNode
  description?: React.ReactNode
  className?: string
  /** Control duy nhất (input, textarea, select…) — nhận id/aria-* tự động. */
  children: (
    field: ControllerRenderProps<TFieldValues, TName>,
    fieldState: ControllerFieldState,
  ) => React.ReactElement<FormControlChildPropsInterface>
}

/** Form item dùng chung: label + control + description + lỗi tự hiển thị. */
function FormFieldItem<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  label,
  description,
  className,
  children,
  ...controllerProps
}: FormFieldItemPropsInterface<TFieldValues, TName>): React.ReactElement {
  return (
    <FormField
      {...controllerProps}
      render={({ field, fieldState }) => (
        <FormItem className={className}>
          {label ? <FormLabel>{label}</FormLabel> : null}
          <FormControl>{children(field, fieldState)}</FormControl>
          {description ? (
            <FormDescription>{description}</FormDescription>
          ) : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export { Form, FormField, FormFieldItem }
