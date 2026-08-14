import type { JsonValue, SessionMessageAssistant, SessionMessageInfo } from "@opencode/client/promise"

export type SessionContextRawDerived = {
  providerState: NonNullable<SessionMessageAssistant["providerState"]>
  serviceTier?: string
}

export function getSessionContextRawDerived(message: SessionMessageInfo): SessionContextRawDerived | undefined {
  if (message.type !== "assistant") return

  const providerState = providerStateFrom(message)

  if (!providerState) return

  const serviceTier = serviceTierFrom(providerState)

  if (serviceTier === undefined) return { providerState }

  return { providerState, serviceTier }
}

export function formatSessionContextRaw(message: SessionMessageInfo) {
  const derived = getSessionContextRawDerived(message)

  return JSON.stringify(
    {
      message,
      serviceTier: derived?.serviceTier || undefined,
      providerState: derived?.providerState,
    },
    omitLargeReasoningFields,
    2,
  )
}

function providerStateFrom(message: Extract<SessionMessageInfo, { type: "assistant" }>) {
  if (message.providerState && Object.keys(message.providerState).length > 0) {
    return message.providerState
  }

  for (let i = message.content.length - 1; i >= 0; i--) {
    const content = message.content[i]

    if (content.type === "tool") {
      if (content.providerResultState && Object.keys(content.providerResultState).length > 0) {
        return content.providerResultState
      }

      if (content.providerState && Object.keys(content.providerState).length > 0) {
        return content.providerState
      }

      continue
    }

    if (content.state && Object.keys(content.state).length > 0) return content.state
  }
}

function serviceTierFrom(providerState: SessionContextRawDerived["providerState"]) {
  // SAFETY: provider state is schemaless JSON; only string service-tier values represent a tier name.
  // oxlint-disable-next-line anti-slop/no-runtime-typeof
  if (typeof providerState.serviceTier === "string") return providerState.serviceTier

  // SAFETY: the wire-format key has the same JSON value contract as the camelCase key above.
  // oxlint-disable-next-line anti-slop/no-runtime-typeof
  if (typeof providerState.service_tier === "string") return providerState.service_tier
}

function omitLargeReasoningFields(key: string, value: JsonValue) {
  if (key === "reasoningEncryptedContent") return undefined

  return value
}
