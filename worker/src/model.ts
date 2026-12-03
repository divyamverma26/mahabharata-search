import Anthropic from "@anthropic-ai/sdk";
import { MAX_OUTPUT_TOKENS, type Usage } from "./budget.ts";

export const MODEL = "claude-haiku-5-5";

const SYSTEM =
  "You list alternative names and epithets used for a character, people or place in " +
  "Kisari Mohan Ganguli's English translation of the Mahabharata. Give at most 5, most " +
  "common first, each a single word in plain Latin letters, spelled as Ganguli spells it. " +
  "Only include names that refer to exactly the same entity. If the word is not such a " +
  "name, or you are unsure, return an empty list.";

const SCHEMA = {
  type: "object",
  properties: { names: { type: "array", items: { type: "string" } } },
  required: ["names"],
  additionalProperties: false,
};

export interface ModelResult {
  names: string[];
  usage: Usage;
}

export type Model = (term: string) => Promise<ModelResult>;

/** `billed` is false only when the API refused the request outright. */
export class ModelError extends Error {
  billed: boolean;
  constructor(message: string, billed: boolean) {
    super(message);
    this.billed = billed;
  }
}

export function parseNames(text: string): string[] {
  try {
    const names = (JSON.parse(text) as { names?: unknown }).names;
    return Array.isArray(names) ? names.filter((n): n is string => typeof n === "string") : [];
  } catch {
    return [];
  }
}

export function haikuModel(apiKey: string, fetcher?: typeof fetch): Model {
  // No retries: one budget reservation covers at most one billed request.
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: 8_000, fetch: fetcher });
  return async (term) => {
    let response;
    try {
      response = await client.messages.create({
        model: MODEL,
        max_tokens: MAX_OUTPUT_TOKENS,
        thinking: { type: "disabled" },
        output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
        system: SYSTEM,
        messages: [{ role: "user", content: `Name: ${term}` }],
      });
    } catch (error) {
      const rejected = error instanceof Anthropic.APIError && typeof error.status === "number";
      throw new ModelError(rejected ? `API status ${error.status}` : "no response", !rejected);
    }
    // A refusal or a cut-off answer is simply "no names"; it is still billed.
    const text = response.stop_reason === "end_turn"
      ? response.content.map((block) => (block.type === "text" ? block.text : "")).join("")
      : "";
    return { names: parseNames(text), usage: response.usage };
  };
}

const FAKE: Record<string, string[]> = {
  partha: ["Arjuna", "Dhananjaya", "Savyasachin", "Kaunteya", "Zorblax"],
  arjuna: ["Partha", "Dhananjaya", "Phalguna"],
  bhishma: ["Gangeya", "Devavrata"],
  karna: ["Radheya", "Vaikartana"],
};

/** For tests and local development: fixed answers, nothing spent. */
export const fakeModel: Model = async (term) => ({
  names: FAKE[term] ?? [],
  usage: { input_tokens: 150, output_tokens: 30 },
});
