import { geminiModel } from "@/ai/config/llm";

/**
 * Single place for plan chatbot LLM calls.
 * Quota and overload errors are rethrown so callers can show a clear message.
 */
export async function invokeLLM(prompt: string): Promise<string> {
  const response = await geminiModel.invoke(prompt);
  return response.content.toString();
}
