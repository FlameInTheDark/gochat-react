import type { MouseEvent } from 'react'
import { AlertCircle, Eye, Hash, Loader2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import BotBadge from '@/components/ui/BotBadge'
import type { MentionResolver } from '@/lib/messageParser'
import { cn } from '@/lib/utils'
import type { PendingInteraction } from '@/stores/interactionStore'

interface Props {
  interaction: PendingInteraction
  resolver?: MentionResolver
  onDismiss?: () => void
}

function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase() || 'A'
}

function formatTimestamp(value: number): string {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function ApplicationCommandUsageRow({
  interaction,
  resolver,
  onDismiss,
}: Props) {
  const { t } = useTranslation()
  const resolvedUserName = resolver?.user?.(interaction.userId) ?? interaction.userName
  const canOpenUser = Boolean(resolver?.onUserClick)
  const timestamp = formatTimestamp(interaction.createdAt)

  function handleUserClick(event: MouseEvent<HTMLButtonElement>) {
    resolver?.onUserClick?.(interaction.userId, event.clientX, event.clientY)
  }

  const userNameNode = canOpenUser ? (
    <button
      type="button"
      onClick={handleUserClick}
      className="font-semibold text-foreground hover:underline"
    >
      {resolvedUserName}
    </button>
  ) : (
    <span className="font-semibold text-foreground">{resolvedUserName}</span>
  )

  return (
    <div className="px-4">
      <div
        className={cn(
          'relative flex flex-col rounded-xl px-2 py-1 hover:bg-white/[0.025]',
          interaction.status === 'failed' && 'bg-red-500/6 hover:bg-red-500/10',
        )}
      >
        <div className="flex items-center gap-3 pl-12 text-sm text-muted-foreground">
          <div className="absolute left-[27px] top-7 h-6 w-px bg-border/80" />
          {interaction.userAvatarUrl && (
            <Avatar className="absolute left-2 top-1 h-5 w-5">
              <AvatarImage src={interaction.userAvatarUrl} alt={resolvedUserName} className="object-cover" />
              <AvatarFallback className="text-[10px]">{initials(resolvedUserName)}</AvatarFallback>
            </Avatar>
          )}
          {!interaction.userAvatarUrl && (
            <Avatar className="absolute left-2 top-1 h-5 w-5">
              <AvatarFallback className="text-[10px]">{initials(resolvedUserName)}</AvatarFallback>
            </Avatar>
          )}
          <span className="min-w-0">
            {userNameNode}
            <span className="mx-1 text-[10px] font-bold text-emerald-400/90">CODE</span>
            {t('chat.usedApplicationCommand', { defaultValue: 'used' })}
          </span>
          <span className="inline-flex min-w-0 items-center gap-1 rounded-sm bg-blue-500/18 px-1.5 py-0.5 text-xs font-semibold text-blue-300">
            <Hash className="h-3 w-3 shrink-0" />
            <span className="truncate">{interaction.commandName}</span>
          </span>
        </div>

        <div className="mt-1 flex items-start gap-3">
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarImage src={interaction.applicationIcon ?? undefined} alt={interaction.applicationName} className="object-cover" />
            <AvatarFallback className="text-xs">{initials(interaction.applicationName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="min-w-0 truncate text-sm font-semibold text-amber-400">
                {interaction.applicationName}
              </span>
              <BotBadge />
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{timestamp}</span>
            </div>
            {interaction.status === 'failed' ? (
              <div className="mt-1 space-y-1">
                <div className="flex items-center gap-2 text-sm text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{t('chat.applicationDidNotRespond', { defaultValue: 'The application did not respond' })}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Eye className="h-3.5 w-3.5" />
                  <span>{t('chat.onlyYouCanSeeThis', { defaultValue: 'Only you can see this' })}</span>
                  {onDismiss && (
                    <>
                      <span>-</span>
                      <button
                        type="button"
                        onClick={onDismiss}
                        className="inline-flex items-center gap-1 font-medium text-blue-300 hover:underline"
                      >
                        <X className="h-3 w-3" />
                        {t('chat.dismissMessage', { defaultValue: 'Dismiss message' })}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t('chat.sendingCommand', { defaultValue: 'Sending command...' })}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
