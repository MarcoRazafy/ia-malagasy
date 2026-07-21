import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.MISTRAL_API_KEY),
    culturalLibraryConfigured: Boolean(process.env.MISTRAL_LIBRARY_ID),
    chatModel: process.env.MISTRAL_CHAT_MODEL ?? "mistral-small-latest",
    ocrModel: process.env.MISTRAL_OCR_MODEL ?? "mistral-ocr-latest",
    transcribeModel:
      process.env.MISTRAL_TRANSCRIBE_MODEL ?? "voxtral-mini-latest",
  });
}
