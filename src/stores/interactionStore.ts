import { create } from 'zustand'
import type { ApplicationCommand, InteractionOptionValue } from '@/lib/applicationCommandsApi'
import type { DtoMessage } from '@/types'

export type PendingInteractionStatus = 'sending' | 'failed'

export interface PendingInteraction {
  localId: string
  channelId: string
  interactionId?: string
  commandId: string
  commandName: string
  applicationId: string
  applicationName: string
  applicationIcon?: string | null
  userId: string
  userName: string
  userAvatarUrl?: string | null
  options: InteractionOptionValue[]
  status: PendingInteractionStatus
  createdAt: number
}

interface InteractionState {
  pendingInteractions: Record<string, PendingInteraction[]>
  addPendingInteraction: (interaction: PendingInteraction) => void
  attachInteractionId: (localId: string, interactionId: string) => void
  markInteractionFailed: (localId: string) => void
  removePendingInteraction: (localId: string) => void
  removePendingInteractionForMessage: (message: DtoMessage) => void
  findPendingInteraction: (localId: string) => PendingInteraction | null
  removeChannelInteractions: (channelId: string) => void
}

const failureTimers = new Map<string, ReturnType<typeof setTimeout>>()

function clearFailureTimer(localId: string) {
  const timer = failureTimers.get(localId)
  if (timer !== undefined) {
    clearTimeout(timer)
    failureTimers.delete(localId)
  }
}

function updatePendingCollections(
  pendingInteractions: Record<string, PendingInteraction[]>,
  matcher: (interaction: PendingInteraction) => boolean,
  updater: (interaction: PendingInteraction) => PendingInteraction | null,
): Record<string, PendingInteraction[]> {
  let changed = false
  const nextPendingInteractions: Record<string, PendingInteraction[]> = { ...pendingInteractions }

  for (const [channelId, interactions] of Object.entries(pendingInteractions)) {
    let channelChanged = false
    const updatedInteractions = interactions
      .map((interaction) => {
        if (!matcher(interaction)) return interaction
        channelChanged = true
        return updater(interaction)
      })
      .filter((interaction): interaction is PendingInteraction => interaction != null)

    if (channelChanged) {
      changed = true
      if (updatedInteractions.length > 0) {
        nextPendingInteractions[channelId] = updatedInteractions
      } else {
        delete nextPendingInteractions[channelId]
      }
    }
  }

  return changed ? nextPendingInteractions : pendingInteractions
}

export function createPendingInteraction(params: {
  channelId: string
  command: ApplicationCommand
  userId: string
  userName: string
  userAvatarUrl?: string | null
  options: InteractionOptionValue[]
}): PendingInteraction {
  return {
    localId: `appcmd:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 10)}`,
    channelId: params.channelId,
    commandId: String(params.command.id),
    commandName: params.command.name,
    applicationId: String(params.command.application_id),
    applicationName: params.command.bot_name?.trim() || `Application ${params.command.application_id}`,
    applicationIcon: params.command.application_icon ?? null,
    userId: params.userId,
    userName: params.userName,
    userAvatarUrl: params.userAvatarUrl ?? null,
    options: params.options,
    status: 'sending',
    createdAt: Date.now(),
  }
}

export function schedulePendingInteractionFailure(localId: string, timeoutMs = 3_500) {
  clearFailureTimer(localId)
  failureTimers.set(
    localId,
    setTimeout(() => {
      failureTimers.delete(localId)
      useInteractionStore.getState().markInteractionFailed(localId)
    }, timeoutMs),
  )
}

export const useInteractionStore = create<InteractionState>((set, get) => ({
  pendingInteractions: {},
  addPendingInteraction: (interaction) => {
    set((state) => ({
      pendingInteractions: {
        ...state.pendingInteractions,
        [interaction.channelId]: [
          ...(state.pendingInteractions[interaction.channelId] ?? []),
          interaction,
        ],
      },
    }))
  },
  attachInteractionId: (localId, interactionId) => {
    set((state) => {
      const nextPendingInteractions = updatePendingCollections(
        state.pendingInteractions,
        (interaction) => interaction.localId === localId,
        (interaction) => ({ ...interaction, interactionId }),
      )
      return nextPendingInteractions === state.pendingInteractions
        ? state
        : { pendingInteractions: nextPendingInteractions }
    })
  },
  markInteractionFailed: (localId) => {
    set((state) => {
      const nextPendingInteractions = updatePendingCollections(
        state.pendingInteractions,
        (interaction) => interaction.localId === localId && interaction.status === 'sending',
        (interaction) => ({ ...interaction, status: 'failed' }),
      )
      return nextPendingInteractions === state.pendingInteractions
        ? state
        : { pendingInteractions: nextPendingInteractions }
    })
  },
  removePendingInteraction: (localId) => {
    clearFailureTimer(localId)
    set((state) => {
      const nextPendingInteractions = updatePendingCollections(
        state.pendingInteractions,
        (interaction) => interaction.localId === localId,
        () => null,
      )
      return nextPendingInteractions === state.pendingInteractions
        ? state
        : { pendingInteractions: nextPendingInteractions }
    })
  },
  removePendingInteractionForMessage: (message) => {
    const interactionId = message.interaction?.id != null ? String(message.interaction.id) : null
    const commandId = message.interaction?.command_id != null ? String(message.interaction.command_id) : null
    const channelId = message.channel_id != null ? String(message.channel_id) : null
    const userId = message.interaction?.user_id != null ? String(message.interaction.user_id) : null
    if (!channelId || (!interactionId && !commandId)) return

    const matched = get().pendingInteractions[channelId]?.filter((interaction) => {
      if (interactionId && interaction.interactionId === interactionId) return true
      return !interaction.interactionId &&
        commandId != null &&
        interaction.commandId === commandId &&
        (userId == null || interaction.userId === userId)
    }) ?? []
    matched.forEach((interaction) => clearFailureTimer(interaction.localId))

    set((state) => {
      const nextPendingInteractions = updatePendingCollections(
        state.pendingInteractions,
        (interaction) => matched.some((candidate) => candidate.localId === interaction.localId),
        () => null,
      )
      return nextPendingInteractions === state.pendingInteractions
        ? state
        : { pendingInteractions: nextPendingInteractions }
    })
  },
  findPendingInteraction: (localId) => {
    for (const interactions of Object.values(get().pendingInteractions)) {
      const interaction = interactions.find((candidate) => candidate.localId === localId)
      if (interaction) return interaction
    }
    return null
  },
  removeChannelInteractions: (channelId) => {
    const removedInteractions = get().pendingInteractions[channelId] ?? []
    removedInteractions.forEach((interaction) => clearFailureTimer(interaction.localId))
    set((state) => {
      if (!(channelId in state.pendingInteractions)) return state
      const nextPendingInteractions = { ...state.pendingInteractions }
      delete nextPendingInteractions[channelId]
      return { pendingInteractions: nextPendingInteractions }
    })
  },
}))
