export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Mila MISTRAL_API_KEY ny fandikana feo ho soratra." },
      { status: 503 },
    );
  }

  try {
    const incoming = await request.formData();
    const audio = incoming.get("audio");
    if (!(audio instanceof File) || audio.size === 0 || audio.size > 20_000_000) {
      return Response.json(
        { error: "Tsy mety na lehibe loatra ilay feo (20 Mo farafahabetsany)." },
        { status: 400 },
      );
    }

    const form = new FormData();
    form.append(
      "model",
      process.env.MISTRAL_TRANSCRIBE_MODEL ?? "voxtral-mini-latest",
    );
    form.append("file", audio, audio.name || "feon-kira.webm");
    form.append("temperature", "0");

    const upstream = await fetch("https://api.mistral.ai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });

    const payload = (await upstream.json().catch(() => ({}))) as {
      text?: string;
      message?: string;
    };
    if (!upstream.ok) {
      throw new Error(
        `Mistral transcription ${upstream.status}: ${payload.message ?? "error"}`,
      );
    }

    return Response.json({ text: payload.text ?? "" });
  } catch (error) {
    console.error("Transcription route error", error);
    return Response.json(
      {
        error:
          "Tsy voadika ilay feo. Mbola andrana amin'ny teny malagasy ny fanekena feo Voxtral.",
      },
      { status: 500 },
    );
  }
}
