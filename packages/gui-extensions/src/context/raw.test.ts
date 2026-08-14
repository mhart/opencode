import { describe, expect, test } from "bun:test"
import type { SessionMessageAssistant, SessionMessageUser } from "@opencode/client/promise"
import { formatSessionContextRaw, getSessionContextRawDerived } from "./raw"

const assistant = (overrides: Partial<SessionMessageAssistant> = {}) =>
  ({
    id: "a1",
    type: "assistant",
    agent: "build",
    model: { id: "gpt-5.4", providerID: "openai" },
    content: [{ type: "text", text: "done" }],
    time: { created: 1 },
    ...overrides,
  }) satisfies SessionMessageAssistant

const user = () =>
  ({
    id: "u1",
    type: "user",
    text: "hi",
    time: { created: 1 },
  }) satisfies SessionMessageUser

describe("getSessionContextRawDerived", () => {
  test("extracts provider state and service tier from assistant providerState", () => {
    expect(
      getSessionContextRawDerived(
        assistant({
          providerState: { responseId: "resp_1", serviceTier: "flex" },
        }),
      ),
    ).toEqual({
      providerState: { responseId: "resp_1", serviceTier: "flex" },
      serviceTier: "flex",
    })
  })

  test("falls back to latest content provider state when message providerState is missing", () => {
    expect(
      getSessionContextRawDerived(
        assistant({
          content: [
            { type: "text", text: "done", state: { itemId: "msg_1" } },
            {
              type: "tool",
              id: "call_1",
              name: "read",
              state: {
                status: "completed",
                input: {},
                content: [{ type: "text", text: "ok" }],
              },
              time: { created: 1 },
              providerResultState: { responseId: "resp_1", service_tier: "flex" },
            },
          ],
        }),
      ),
    ).toEqual({
      providerState: { responseId: "resp_1", service_tier: "flex" },
      serviceTier: "flex",
    })
  })

  test("returns undefined for non-assistant messages", () => {
    expect(getSessionContextRawDerived(user())).toBeUndefined()
  })

  test("omits reasoningEncryptedContent from formatted raw output", () => {
    const raw = formatSessionContextRaw(
      assistant({
        content: [
          {
            type: "reasoning",
            text: "thinking",
            state: {
              itemId: "rs_1",
              reasoningEncryptedContent: "very-large-opaque-value",
            },
          },
        ],
        providerState: { responseId: "resp_1", serviceTier: "flex" },
      }),
    )

    expect(raw).toContain('"serviceTier": "flex"')
    expect(raw).not.toContain("reasoningEncryptedContent")
    expect(raw).toContain('"responseId": "resp_1"')
  })
})
