import { z } from "zod";

// OpenAI writing models, separate from the dedicated image-generation models.
export const openAIModels = [
  { id: "gpt-6-luna", name: "GPT-6 Luna (recommended · economical)" },
  { id: "gpt-6.1-terra", name: "GPT-6.1 Terra" },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol" },
  { id: "gpt-6.3-astra", name: "GPT-6.3 Astra" },
  { id: "gpt-4o-mini", name: "GPT-4o mini (legacy)" },
] as const;
export const openAIModelSchema = z.enum([
  openAIModels[0].id, openAIModels[1].id, openAIModels[2].id,
  openAIModels[3].id, openAIModels[4].id,
]);
export const defaultOpenAIModel = openAIModels[0].id;
export type OpenAIModel = z.infer<typeof openAIModelSchema>;

export const claudeModels = [
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5" },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5" },
] as const;

export const claudeModelSchema = z.enum([claudeModels[0].id, claudeModels[1].id]);
export const contentProviderSchema = z.enum(["automatic", "openai", "anthropic"]);
export const defaultClaudeModel = claudeModels[0].id;

export type ClaudeModel = z.infer<typeof claudeModelSchema>;
export type ContentProvider = z.infer<typeof contentProviderSchema>;
