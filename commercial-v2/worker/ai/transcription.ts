import type { Env } from "../types";

export async function transcribeAudio(env: Env, file: File) {
  if (env.TRANSCRIPTION_PROVIDER !== "openai") {
    return { text:"Áudio recebido no modo de desenvolvimento. Configure TRANSCRIPTION_PROVIDER=openai para transcrição real.", provider:"mock" };
  }
  if (!env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY não configurada.");
  const form = new FormData();
  form.append("file", file, file.name || "audio.webm");
  form.append("model", env.OPENAI_TRANSCRIBE_MODEL || "gpt-transcribe");
  form.append("language", "pt");
  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method:"POST",
    headers:{ authorization:`Bearer ${env.OPENAI_API_KEY}` },
    body:form
  });
  if (!response.ok) throw new Error(`Transcrição OpenAI ${response.status}: ${await response.text()}`);
  const data:any = await response.json();
  return { text:data.text || "", provider:"openai" };
}
