import type { MouseEvent } from 'react'
import { Component } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { MentionResolver } from '@/lib/messageParser'
import { cn } from '@/lib/utils'

interface Props {
  userId: string
  userName: string
  commandName: string
  resolver?: MentionResolver
  className?: string
}

export default function ApplicationCommandUsageHeader({
  userId,
  userName,
  commandName,
  resolver,
  className,
}: Props) {
  const { t } = useTranslation()
  const resolvedUserName = resolver?.user?.(userId) ?? userName
  const canOpenUser = Boolean(resolver?.onUserClick)

  function handleUserClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    resolver?.onUserClick?.(userId, event.clientX, event.clientY)
  }

  return (
    <div className={cn('relative flex min-w-0 items-center gap-2 pl-12 text-sm text-muted-foreground', className)}>
      <div className="absolute left-[27px] top-5 h-5 w-px bg-border/80" />
      {canOpenUser ? (
        <button
          type="button"
          onClick={handleUserClick}
          data-message-interactive="true"
          className="min-w-0 truncate font-semibold text-foreground hover:underline"
        >
          {resolvedUserName}
        </button>
      ) : (
        <span className="min-w-0 truncate font-semibold text-foreground">{resolvedUserName}</span>
      )}
      <span className="shrink-0">{t('chat.usedApplicationCommand', { defaultValue: 'used' })}</span>
      <span className="inline-flex min-w-0 items-center gap-1 rounded-sm bg-blue-500/18 px-1.5 py-0.5 text-xs font-semibold text-blue-300">
        <Component className="h-3 w-3 shrink-0" />
        <span className="truncate">{commandName}</span>
      </span>
    </div>
  )
}
