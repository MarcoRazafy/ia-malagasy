export const runtime = "nodejs";
export const maxDuration = 90;

const API_URL = "https://api.mistral.ai/v1";

function collectImageResult(payload: unknown) {
  const images = new Set<string>();
  const fileIds = new Set<string>();
  const texts: string[] = [];

  const visit = (value: unknown) => {
    if (typeof value === "string") {
      const matches = value.match(/https:\/\/[^\s)\]"']+/g) ?? [];
      matches
        .filter((url) => /files\.mistral\.ai|\.(png|jpe?g|webp)(\?|$)/i.test(url))
        .forEach((url) => images.add(url));
      return;
    }
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }

    const object = value as Record<string, unknown>;
    if (object.type === "text" && typeof object.text === "string") {
      texts.push(object.text);
    }
    if (object.type === "tool_file" && typeof object.file_id === "string") {
      fileIds.add(object.file_id);
    }
    for (const key of ["url", "image_url", "download_url"]) {
      const candidate = object[key];
      if (
        typeof candidate === "string" &&
        (/files\.mistral\.ai/i.test(candidate) || /\.(png|jpe?g|webp)(\?|$)/i.test(candidate))
      ) {
        images.add(candidate);
      }
    }
    Object.values(object).forEach(visit);
  };

  visit(payload);
  return {
    images: [...images],
    fileIds: [...fileIds],
    text: texts.join("\n").trim(),
  };
}

async function getSignedImageUrl(apiKey: string, fileId: string) {
  const response = await fetch(
    `${API_URL}/files/${encodeURIComponent(fileId)}/url?expiry=24`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
  );
  const payload = (await response.json().catch(() => ({}))) as { url?: string };
  if (!response.ok || !payload.url) {
    throw new Error(`Mistral file ${response.status}: signed URL unavailable`);
  }
  return payload.url;
}

export async function POST(request: Request) {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Mila MISTRAL_API_KEY ny famoronana sary." },
      { status: 503 },
    );
  }

  try {
    const body = (await request.json()) as { prompt?: string; model?: string };
    const prompt = body.prompt?.trim().slice(0, 5000);
    if (!prompt) {
      return Response.json({ error: "Soraty ny sary tianao hoforonina." }, { status: 400 });
    }

    const upstream = await fetch(`${API_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.MISTRAL_IMAGE_MODEL ?? "mistral-medium-latest",
        messages: [
          {
            role: "system",
            content:
              "Generate the requested image. Respect Malagasy culture, avoid stereotypes, flags and invented sacred symbols unless explicitly requested.",
          },
          { role: "user", content: prompt },
        ],
        tools: [{ type: "image_generation" }],
        tool_choice: "auto",
      }),
    });

    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      throw new Error(
        `Mistral ${upstream.status}: ${JSON.stringify(payload).slice(0, 300)}`,
      );
    }

    const result = collectImageResult(payload);
    const signedImages = await Promise.all(
      result.fileIds.slice(0, 4).map((fileId) => getSignedImageUrl(apiKey, fileId)),
    );
    const images = [...new Set([...result.images, ...signedImages])];
    if (!images.length) {
      return Response.json(
        {
          error:
            "Vita ny fangatahana, saingy tsy nisy rohy sary naverin'ny Mistral. Andramo hazavaina kokoa ny fangatahana.",
          text: result.text,
        },
        { status: 502 },
      );
    }

    return Response.json({ images, text: result.text });
  } catch (error) {
    console.error("Image route error", error);
    return Response.json(
      { error: "Tsy voaforona ny sary. Hamarino ny lakile Mistral dia andramo indray." },
      { status: 500 },
    );
  }
}
