import { FolderCog, FolderPlus, Play, Plus, Square, X } from 'lucide-react'
import { useEffect, type ReactElement } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import {
  DEFAULT_DEPTH,
  DEPTH_OPTIONS,
  DOMAINS_PLACEHOLDER,
  KEYWORDS_PLACEHOLDER,
  MAX_DOMAINS,
  MAX_KEYWORDS,
  VIETNAM_LOCALE,
} from '../rank-checker.constants'
import {
  countCheckPairs,
  mergeCheckSets,
  parseDomains,
  parseKeywords,
  toGroupOptions,
} from '../rank-checker.service'
import type {
  RankCheckerLocationStateInterface,
  RankCheckSetInterface,
  RankGroupInterface,
  StartCheckRequestInterface,
} from '../rank-checker.types'
import { useRankGroups } from '../use-rank-groups'

import { RankGroupBar } from './RankGroupBar'
import { InvalidDomainsHint } from './RankGroupDialogs'

import {
  Button,
  buttonVariants,
  Card,
  CardDescription,
  CardTitle,
  Form,
  FormFieldItem,
  Select,
  Textarea,
} from '@/components/ui'
import { notify } from '@/lib/notify'
import { cn } from '@/lib/utils'
import { PATHS } from '@/router/routes'

interface RankInputFormPropsInterface {
  isRunning: boolean
  isExtensionReady: boolean
  onStart: (request: StartCheckRequestInterface) => void
  onStop: () => void
}

interface RankSetFormValuesInterface {
  domainsText: string
  keywordsText: string
  /** Group gắn với bộ lúc tạo (bộ thêm từ group) */
  groupId: string | null
}

interface RankInputFormValuesInterface {
  sets: RankSetFormValuesInterface[]
  depth: number
}

const EMPTY_SET: RankSetFormValuesInterface = {
  domainsText: '',
  keywordsText: '',
  groupId: null,
}

const DEFAULT_VALUES: RankInputFormValuesInterface = {
  sets: [EMPTY_SET],
  depth: DEFAULT_DEPTH,
}

const TEXTAREA_CLASS_NAME = 'h-40 font-mono fs-13 leading-6'

function validateDomainsText(domainsText: string): string | true {
  return parseDomains(domainsText).domains.length > 0
    ? true
    : 'Nhập ít nhất 1 domain hợp lệ'
}

function validateKeywordsText(keywordsText: string): string | true {
  return parseKeywords(keywordsText).length > 0
    ? true
    : 'Nhập ít nhất 1 keyword'
}

function toCheckSet(set: RankSetFormValuesInterface): RankCheckSetInterface {
  return {
    domains: parseDomains(set.domainsText).domains,
    keywords: parseKeywords(set.keywordsText),
  }
}

function groupToFormSet(group: RankGroupInterface): RankSetFormValuesInterface {
  return {
    domainsText: group.domains.join('\n'),
    keywordsText: group.keywords.join('\n'),
    groupId: group.id,
  }
}

function RankInputForm({
  isRunning,
  isExtensionReady,
  onStart,
  onStop,
}: RankInputFormPropsInterface): ReactElement {
  const groupsApi = useRankGroups()
  const location = useLocation()
  const navigate = useNavigate()
  /** Từ trang Quản lý group bấm "Dùng để kiểm tra" */
  const pendingGroupId =
    (location.state as Partial<RankCheckerLocationStateInterface> | null)
      ?.groupId ?? null
  const form = useForm<RankInputFormValuesInterface>({
    defaultValues: DEFAULT_VALUES,
  })
  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: 'sets',
  })
  const watchedSets =
    useWatch({ control: form.control, name: 'sets' }) ?? DEFAULT_VALUES.sets

  const checkSets = watchedSets.map(toCheckSet)
  const merged = mergeCheckSets(checkSets)
  const pairCount = countCheckPairs(checkSets)
  const limitError =
    merged.keywords.length > MAX_KEYWORDS
      ? `Tổng keyword vượt quá ${MAX_KEYWORDS} (đang có ${merged.keywords.length})`
      : merged.domains.length > MAX_DOMAINS
        ? `Tổng domain vượt quá ${MAX_DOMAINS} (đang có ${merged.domains.length})`
        : null

  function handleLoadGroup(index: number, group: RankGroupInterface): void {
    form.setValue(`sets.${index}.domainsText`, group.domains.join('\n'), {
      shouldDirty: true,
    })
    form.setValue(`sets.${index}.keywordsText`, group.keywords.join('\n'), {
      shouldDirty: true,
    })
    form.clearErrors([
      `sets.${index}.domainsText`,
      `sets.${index}.keywordsText`,
    ])
  }

  function handleAddFromGroup(groupId: string | null): void {
    const group = groupsApi.groups.find((item) => item.id === groupId)
    if (!group) return
    const onlySet = watchedSets.length === 1 ? watchedSets[0] : undefined
    const isOnlySetEmpty =
      onlySet !== undefined &&
      !onlySet.domainsText.trim() &&
      !onlySet.keywordsText.trim()
    // Bộ đầu tiên còn trống → đổ group vào đó thay vì thêm bộ mới
    if (isOnlySetEmpty) update(0, groupToFormSet(group))
    else append(groupToFormSet(group))
  }

  // Nạp group được chọn từ trang Quản lý group (1 lần), rồi xoá state khỏi URL
  useEffect(() => {
    if (!pendingGroupId || groupsApi.isLoading) return
    const group = groupsApi.groups.find((item) => item.id === pendingGroupId)
    if (group) {
      const sets = form.getValues('sets')
      const onlySet = sets.length === 1 ? sets[0] : undefined
      const isOnlySetEmpty =
        onlySet !== undefined &&
        !onlySet.domainsText.trim() &&
        !onlySet.keywordsText.trim()
      if (isOnlySetEmpty) update(0, groupToFormSet(group))
      else append(groupToFormSet(group))
      notify({
        message: `Đã nạp group “${group.name}” vào form kiểm tra.`,
        tone: 'info',
      })
    }
    void navigate(location.pathname, { replace: true, state: null })
  }, [
    pendingGroupId,
    groupsApi.isLoading,
    groupsApi.groups,
    form,
    update,
    append,
    navigate,
    location.pathname,
  ])

  function handleValidSubmit(formValues: RankInputFormValuesInterface): void {
    if (!isExtensionReady || isRunning || limitError) return
    const sets = formValues.sets.map(toCheckSet)
    const { keywords, domains } = mergeCheckSets(sets)
    onStart({
      keywords,
      domains,
      depth: formValues.depth,
      hl: VIETNAM_LOCALE.hl,
      gl: VIETNAM_LOCALE.gl,
      sets,
    })
  }

  return (
    <Card className="p-4 sm:p-6">
      <CardTitle>Nhập domain &amp; keyword</CardTitle>
      <CardDescription>
        Thêm bao nhiêu bộ tuỳ ý, mỗi bộ có domain và keyword riêng. Keyword
        trùng giữa các bộ chỉ search Google 1 lần · Google Việt Nam.
      </CardDescription>
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(handleValidSubmit)}
          className="mt-5 flex flex-col gap-4"
        >
          {fields.map((field, index) => {
            const checkSet = checkSets[index] ?? { domains: [], keywords: [] }
            const invalidEntries = parseDomains(
              watchedSets[index]?.domainsText ?? '',
            ).invalidEntries
            return (
              <div
                key={field.id}
                className="rounded-input border border-border bg-surface-subtle p-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold fs-13.5">Bộ {index + 1}</span>
                  <span className="fs-12.5 text-muted-foreground">
                    {checkSet.domains.length} domain ·{' '}
                    {checkSet.keywords.length} keyword
                  </span>
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    <RankGroupBar
                      groupsApi={groupsApi}
                      initialGroupId={field.groupId}
                      currentDomains={checkSet.domains}
                      currentKeywords={checkSet.keywords}
                      disabled={isRunning}
                      onLoad={(group) => handleLoadGroup(index, group)}
                    />
                    {fields.length > 1 ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Xoá bộ ${index + 1}`}
                        title="Xoá bộ này"
                        disabled={isRunning}
                        onClick={() => remove(index)}
                      >
                        <X aria-hidden />
                      </Button>
                    ) : null}
                  </div>
                </div>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <FormFieldItem
                    control={form.control}
                    name={`sets.${index}.domainsText`}
                    rules={{ validate: validateDomainsText }}
                    label="Domain (mỗi dòng 1 domain)"
                    description={
                      invalidEntries.length > 0 ? (
                        <InvalidDomainsHint entries={invalidEntries} />
                      ) : null
                    }
                  >
                    {(inputField) => (
                      <Textarea
                        className={TEXTAREA_CLASS_NAME}
                        placeholder={DOMAINS_PLACEHOLDER}
                        spellCheck={false}
                        {...inputField}
                        disabled={isRunning}
                      />
                    )}
                  </FormFieldItem>
                  <FormFieldItem
                    control={form.control}
                    name={`sets.${index}.keywordsText`}
                    rules={{ validate: validateKeywordsText }}
                    label="Keyword (mỗi dòng 1 keyword)"
                  >
                    {(inputField) => (
                      <Textarea
                        className={TEXTAREA_CLASS_NAME}
                        placeholder={KEYWORDS_PLACEHOLDER}
                        spellCheck={false}
                        {...inputField}
                        disabled={isRunning}
                      />
                    )}
                  </FormFieldItem>
                </div>
              </div>
            )
          })}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Plus aria-hidden />}
              disabled={isRunning}
              onClick={() => append(EMPTY_SET)}
            >
              Thêm bộ
            </Button>
            <div className="w-72 max-w-full">
              <Select<string>
                size="sm"
                leftIcon={<FolderPlus />}
                options={toGroupOptions(groupsApi.groups)}
                value={null}
                onChange={handleAddFromGroup}
                placeholder="Thêm bộ từ group đã lưu"
                emptyMessage="Chưa có group nào"
                disabled={isRunning}
              />
            </div>
            <Link
              to={PATHS.rankGroups}
              className={buttonVariants({ size: 'sm', variant: 'ghost' })}
            >
              <FolderCog aria-hidden />
              Quản lý group ({groupsApi.groups.length})
            </Link>
          </div>

          {limitError ? (
            <p role="alert" className="fs-13 text-danger">
              {limitError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
            <FormFieldItem
              control={form.control}
              name="depth"
              label="Độ sâu"
              className="w-40"
            >
              {(field) => (
                <Select<number>
                  options={DEPTH_OPTIONS}
                  value={field.value}
                  disabled={isRunning}
                  onChange={(nextDepth) => {
                    if (nextDepth !== null) field.onChange(nextDepth)
                  }}
                />
              )}
            </FormFieldItem>
            <p
              className={cn(
                'fs-12.5 text-muted-foreground',
                merged.keywords.length === 0 && 'invisible',
              )}
            >
              {fields.length} bộ · {merged.keywords.length} keyword (search{' '}
              {merged.keywords.length} lần) · {merged.domains.length} domain ={' '}
              {pairCount} dòng kết quả
            </p>
            <div className="ml-auto flex gap-2">
              {isRunning ? (
                <Button
                  variant="destructive"
                  leftIcon={<Square aria-hidden />}
                  onClick={onStop}
                >
                  Dừng
                </Button>
              ) : (
                <Button
                  type="submit"
                  leftIcon={<Play aria-hidden />}
                  disabled={!isExtensionReady || limitError !== null}
                >
                  Kiểm tra thứ hạng
                </Button>
              )}
            </div>
          </div>
        </form>
      </Form>
    </Card>
  )
}

export { RankInputForm }
