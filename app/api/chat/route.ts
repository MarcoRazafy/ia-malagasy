import { DEMO_RESPONSES, MALAGASY_SYSTEM_PROMPT } from "@/lib/malagasy-prompt";
import type { Attachment, ChatMessage, SourceLink, ToolMode } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const API_URL = "https://api.mistral.ai/v1";
const ALLOWED_MODELS = new Set([
  "mistral-small-latest",
  "mistral-medium-latest",
  "mistral-large-latest",
]);

interface ChatRequest {
  messages?: ChatMessage[];
  mode?: ToolMode;
  model?: string;
  temperature?: number;
  detailedAnswers?: boolean;
}

function safeModel(value?: string) {
  const configuredModel = process.env.MISTRAL_CHAT_MODEL?.trim();
  if (value && (ALLOWED_MODELS.has(value) || value === configuredModel)) return value;
  return configuredModel || "mistral-small-latest";
}

function attachmentContext(attachments?: Attachment[]) {
  if (!attachments?.length) return "";

  return attachments
    .filter((attachment) => attachment.extractedText)
    .map(
      (attachment) =>
        `\n\n<rakitra anarana="${attachment.name.replaceAll('"', "'")}">\n${attachment.extractedText?.slice(0, 30000)}\n</rakitra>`,
    )
    .join("");
}

function toMistralMessages(messages: ChatMessage[]) {
  return messages.slice(-30).map((message) => {
    const text = `${message.content}${attachmentContext(message.attachments)}`.slice(
      0,
      50000,
    );
    const imageAttachments = message.attachments?.filter(
      (attachment) =>
        attachment.type.startsWith("image/") && attachment.dataUrl,
    );

    if (message.role === "user" && imageAttachments?.length) {
      return {
        role: "user" as const,
        content: [
          { type: "text", text },
          ...imageAttachments.slice(0, 4).map((attachment) => ({
            type: "image_url" as const,
            image_url: attachment.dataUrl as string,
          })),
        ],
      };
    }

    return { role: message.role, content: text };
  });
}

function textFromContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((chunk) => {
      if (!chunk || typeof chunk !== "object") return "";
      const value = chunk as Record<string, unknown>;
      return typeof value.text === "string" ? value.text : "";
    })
    .join("");
}

function extractConversationResult(payload: unknown) {
  const sources: SourceLink[] = [];
  let text = "";
  const seen = new Set<string>();

  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }

    const object = value as Record<string, unknown>;
    if (object.type === "text" && typeof object.text === "string") {
      text += object.text;
    }
    if (
      object.type === "tool_reference" &&
      typeof object.url === "string" &&
      !seen.has(object.url)
    ) {
      seen.add(object.url);
      sources.push({
        url: object.url,
        title:
          typeof object.title === "string" ? object.title : "Loharano an-tranonkala",
      });
    }
    Object.values(object).forEach(visit);
  };

  visit(payload);
  return { text: text.trim(), sources: sources.slice(0, 8) };
}

function demoStream(messageCount: number) {
  const response = DEMO_RESPONSES[(messageCount - 1) % DEMO_RESPONSES.length];
  const chunks = Array.from({ length: Math.ceil(response.length / 18) }, (_, index) =>
    response.slice(index * 18, (index + 1) * 18),
  );
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
        await new Promise((resolve) => setTimeout(resolve, 24));
      }
      controller.close();
    },
  });
}

function deltaText(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const choice = (payload as { choices?: Array<{ delta?: { content?: unknown } }> })
    .choices?.[0];
  return textFromContent(choice?.delta?.content);
}

async function streamChat(
  apiKey: string,
  messages: ChatMessage[],
  model: string,
  temperature: number,
  detailedAnswers: boolean,
) {
  const upstream = await fetch(`${API_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      stream: true,
      safe_prompt: true,
      temperature,
      max_tokens: detailedAnswers ? 2600 : 1400,
      messages: [
        {
          role: "system",
          content: `${MALAGASY_SYSTEM_PROMPT}\n\n${
            detailedAnswers
              ? "Manomeza fanazavana feno sy voarafitra rehefa ilaina."
              : "Ataovy fohy sy mivantana ny valiny, raha tsy mangataka antsipiriany ny mpampiasa."
          }`,
        },
        ...toMistralMessages(messages),
      ],
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text();
    throw new Error(`Mistral ${upstream.status}: ${detail.slice(0, 300)}`);
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();

  return new ReadableStream({
    async start(controller) {
      let buffer = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const text = deltaText(JSON.parse(data));
              if (text) controller.enqueue(encoder.encode(text));
            } catch {
              // Ignore incomplete or non-JSON SSE heartbeats.
            }
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      } finally {
        reader.releaseLock();
      }
    },
    cancel() {
      reader.cancel().catch(() => undefined);
    },
  });
}

async function toolConversation(
  apiKey: string,
  messages: ChatMessage[],
  model: string,
  temperature: number,
  useWeb: boolean,
  libraryId?: string,
) {
  const transcript = messages
    .slice(-20)
    .map((message) => {
      const speaker = message.role === "user" ? "MPAMPIASA" : "IA MALAGASY";
      return `${speaker}: ${message.content}${attachmentContext(message.attachments)}`;
    })
    .join("\n\n");
  const inputs = [
    {
      role: "user",
      content: `[TOROLALANA RAFITRA — aza averina amin'ny valiny]\n${MALAGASY_SYSTEM_PROMPT}\n\n[TANTARAN'NY RESAKA]\n${transcript}\n\nValio ny hafatra farany. Ampiasao ireo loharano azo itokisana nomena anao ary asio fanondroana mazava.`,
    },
  ];
  const tools: Array<Record<string, unknown>> = [];
  if (libraryId) {
    tools.push({ type: "document_library", library_ids: [libraryId] });
  }
  if (useWeb) {
    tools.push({ type: "web_search" });
  }

  const upstream = await fetch(`${API_URL}/conversations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      inputs,
      tools,
      completion_args: { temperature, max_tokens: 1800 },
      store: false,
    }),
  });

  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    throw new Error(
      `Mistral ${upstream.status}: ${JSON.stringify(payload).slice(0, 300)}`,
    );
  }

  return extractConversationResult(payload);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequest;
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const mode = body.mode === "web" ? "web" : "chat";
    const model = safeModel(body.model);
    const temperature = Math.min(0.8, Math.max(0, Number(body.temperature ?? 0.25)));
    const apiKey = process.env.MISTRAL_API_KEY;
    const libraryId = process.env.MISTRAL_LIBRARY_ID?.trim();

    if (!messages.length) {
      return Response.json({ error: "Tsy misy hafatra nalefa." }, { status: 400 });
    }

    if (!apiKey) {
      return new Response(demoStream(messages.length), {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "X-IA-Malagasy-Demo": "true",
        },
      });
    }

    if (mode === "web" || libraryId) {
      const result = await toolConversation(
        apiKey,
        messages,
        model,
        temperature,
        mode === "web",
        libraryId,
      );
      return Response.json(result);
    }

    const stream = await streamChat(
      apiKey,
      messages,
      model,
      temperature,
      Boolean(body.detailedAnswers),
    );
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    console.error("Chat route error", error);
    return Response.json(
      {
        error:
          "Tsy afaka mifandray amin'ny Mistral izahay izao. Hamarino ny lakile sy ny tambajotra.",
      },
      { status: 500 },
    );
  }
}
