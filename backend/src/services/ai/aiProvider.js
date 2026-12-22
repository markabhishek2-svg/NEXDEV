
import { generateWithGemini } from "./providers/geminiProvider.js";
import { generateWithOpenAI } from "../aiModelService.js";

const providers = {
  gemini: {
    name: "gemini",
    generate: generateWithGemini,
  },

  openai: {
    name: "openai",
    generate: generateWithOpenAI,
  },
};

export function getAIProvider(providerName = "gemini") {
  if (typeof providerName !== "string") {
    throw new Error("AI provider name must be a string.");
  }

  const normalizedName = providerName.trim().toLowerCase();

  const provider = providers[normalizedName];

  if (!provider) {
    throw new Error(
      `Unsupported AI provider: ${normalizedName}. Supported providers: ${Object.keys(providers).join(", ")}.`
    );
  }

  return provider;
}
