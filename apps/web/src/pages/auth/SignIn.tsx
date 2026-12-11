import {
  ACCESS_ERROR_CODES,
  USER_ADMIN_MESSAGES,
  type LoginFormValues,
} from '@check-top/shared'
import { ArrowRight, KeyRound, Lock, User } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'

import { AuthCheckbox, AuthInput } from './AuthInput'
import { AuthFormAlert, AuthLayout } from './AuthLayout'

import { Button, Form, FormField, FormFieldItem } from '@/components/ui'
import { ApiError } from '@/core/http'
import {
  AUTH_ERROR_MESSAGES,
  DEMO_USERNAME_PLACEHOLDER,
  getRedirectPath,
  LOCAL_DEMO_ACCOUNT,
  signInResolver,
  type SignInInput,
  useAuth,
} from '@/features/auth'

const DEFAULT_VALUES: LoginFormValues = {
  username: '',
  password: '',
  isRememberDevice: true,
}

function SignIn(): ReactElement {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn } = useAuth()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({
    defaultValues: DEFAULT_VALUES,
    resolver: signInResolver,
  })

  async function handleValidSubmit(formValues: SignInInput): Promise<void> {
    setFormError(null)
    try {
      await signIn(formValues)
      navigate(getRedirectPath(location.state), { replace: true })
    } catch (error) {
      console.error('Sign in failed', error)
      setFormError(
        error instanceof ApiError &&
          error.code === ACCESS_ERROR_CODES.ACCOUNT_DISABLED
          ? USER_ADMIN_MESSAGES.accountDisabled
          : AUTH_ERROR_MESSAGES.signInFailed,
      )
    }
  }

  function fillDemoAccount(): void {
    form.setValue('username', LOCAL_DEMO_ACCOUNT.username, {
      shouldValidate: true,
    })
    form.setValue('password', LOCAL_DEMO_ACCOUNT.password, {
      shouldValidate: true,
    })
    setFormError(null)
  }

  return (
    <AuthLayout title="Welcome back" description="Sign in to Check Top.">
      {import.meta.env.DEV ? (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-input border border-dashed border-primary bg-primary-soft px-3.5 py-3 fs-12.5">
          <KeyRound aria-hidden className="size-4 flex-none text-primary" />
          <span className="min-w-0 flex-1">
            Tài khoản local:{' '}
            <b className="font-mono">{LOCAL_DEMO_ACCOUNT.username}</b> /{' '}
            <b className="font-mono">{LOCAL_DEMO_ACCOUNT.password}</b>
          </span>
          <Button size="xs" variant="soft" onClick={fillDemoAccount}>
            Điền sẵn
          </Button>
        </div>
      ) : null}
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(handleValidSubmit)}>
          <div className="flex flex-col gap-3.5">
            <FormFieldItem
              control={form.control}
              name="username"
              label="Username"
            >
              {(field) => (
                <AuthInput
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={DEMO_USERNAME_PLACEHOLDER}
                  icon={<User aria-hidden />}
                  {...field}
                />
              )}
            </FormFieldItem>
            <FormFieldItem
              control={form.control}
              name="password"
              label="Password"
            >
              {(field) => (
                <AuthInput
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••••"
                  icon={<Lock aria-hidden />}
                  hasPasswordToggle
                  {...field}
                />
              )}
            </FormFieldItem>
          </div>
          {formError ? <AuthFormAlert>{formError}</AuthFormAlert> : null}
          <div className="mt-3.5 flex items-center gap-2.5">
            <FormField
              control={form.control}
              name="isRememberDevice"
              render={({ field }) => (
                <AuthCheckbox
                  label="Remember this device"
                  checked={field.value === true}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
          <Button
            type="submit"
            size="lg"
            className="mt-[18px] w-full"
            leftIcon={<ArrowRight aria-hidden />}
            loading={form.formState.isSubmitting}
            loadingText="Signing in…"
          >
            Sign in
          </Button>
        </form>
      </Form>
      <p className="mt-4 text-center fs-13 text-muted-foreground">
        Chưa có tài khoản? Liên hệ super admin để được cấp.
      </p>
    </AuthLayout>
  )
}

export default SignIn
