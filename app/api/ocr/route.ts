export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Mila MISTRAL_API_KEY ny famakiana rakitra." },
      { status: 503 },
    );
  }

  try {
    const body = (await request.json()) as {
      dataUrl?: string;
      mimeType?: string;
      name?: string;
    };
    if (!body.dataUrl || body.dataUrl.length > 12_000_000) {
      return Response.json(
        { error: "Lehibe loatra na tsy mety ilay rakitra (8 Mo farafahabetsany)." },
        { status: 413 },
      );
    }

    const isImage = body.mimeType?.startsWith("image/");
    const document = isImage
      ? { type: "image_url", image_url: body.dataUrl }
      : { type: "document_url", document_url: body.dataUrl };

    const upstream = await fetch("https://api.mistral.ai/v1/ocr", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.MISTRAL_OCR_MODEL ?? "mistral-ocr-latest",
        document,
        table_format: "markdown",
      }),
    });

    const payload = (await upstream.json().catch(() => ({}))) as {
      pages?: Array<{ markdown?: string }>;
      message?: string;
    };
    if (!upstream.ok) {
      throw new Error(`Mistral OCR ${upstream.status}: ${payload.message ?? "error"}`);
    }

    const text = payload.pages
      ?.map((page) => page.markdown ?? "")
      .join("\n\n")
      .trim();

    return Response.json({ text: text?.slice(0, 60000) ?? "" });
  } catch (error) {
    console.error("OCR route error", error);
    return Response.json(
      { error: "Tsy voavaky ilay rakitra. Andramo PDF, PNG na JPG mazava kokoa." },
      { status: 500 },
    );
  }
}
