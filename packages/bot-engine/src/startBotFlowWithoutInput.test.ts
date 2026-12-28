import { beforeEach, describe, expect, it, mock } from "bun:test";
import { sessionStateSchema } from "@typebot.io/chat-session/schemas";
import { SessionStore } from "@typebot.io/runtime-session-store";

const maxExecutions = 5;
let executions = 0;

mock.module("@typebot.io/prisma", () => ({ default: {} }));
const httpRequestModule = await import(
  "./blocks/integrations/httpRequest/executeHttpRequestBlock"
);
mock.module(
  "./blocks/integrations/httpRequest/executeHttpRequestBlock",
  () => ({
    ...httpRequestModule,
    executeHttpRequestBlock: async () => {
      executions++;
      // Turns an endless restart of the flow into a failure.
      if (executions > maxExecutions) throw new Error("The flow is looping");
      return { outgoingEdgeId: undefined };
    },
  }),
);

const { startBotFlow } = await import("./startBotFlow");
const { continueBotFlow } = await import("./continueBotFlow");

const message = { type: "text", text: "Hola" } as const;

describe("bot with a single HTTP request block, no bubble and no input", () => {
  beforeEach(() => {
    executions = 0;
  });

  it("runs once when it starts with a message", async () => {
    const { messages, input } = await startBotFlow({
      version: 2,
      message,
      state: buildHttpRequestOnlyState(),
      textBubbleContentFormat: "richText",
      sessionStore: new SessionStore(),
    });

    expect(executions).toBe(1);
    expect(messages).toEqual([]);
    expect(input).toBeUndefined();
  });

  it("runs once when a finished session receives a message", async () => {
    await continueBotFlow(message, {
      version: 2,
      state: buildHttpRequestOnlyState(),
      textBubbleContentFormat: "richText",
      sessionStore: new SessionStore(),
    });

    expect(executions).toBe(1);
  });
});

const buildHttpRequestOnlyState = () =>
  sessionStateSchema.parse({
    version: "3",
    workspaceId: "workspace",
    typebotsQueue: [
      {
        answers: [],
        typebot: {
          id: "bot",
          version: "6.1",
          groups: [
            {
              id: "group",
              title: "Notify",
              graphCoordinates: { x: 0, y: 0 },
              blocks: [
                {
                  id: "http-request",
                  type: "Webhook",
                  options: { webhook: { url: "https://example.com" } },
                },
              ],
            },
          ],
          events: [
            {
              id: "start",
              type: "start",
              graphCoordinates: { x: 0, y: 0 },
              outgoingEdgeId: "start-edge",
            },
          ],
          edges: [
            {
              id: "start-edge",
              from: { eventId: "start" },
              to: { groupId: "group" },
            },
          ],
          variables: [],
        },
      },
    ],
  });
