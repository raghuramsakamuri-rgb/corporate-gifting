import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { env } from "@/lib/env";
import { ConceptOutputSchema, type ConceptOutput } from "./schema";

export interface ConsultTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ProviderRequest {
  system: string;
  catalogue: string; // stable per session; cached
  turns: ConsultTurn[]; // must end with a user turn
}

export interface ProviderResult {
  output: ConceptOutput;
  usage: Record<string, unknown>;
  model: string;
}

export type ProviderStatus =
  | { ready: true; name: string; model: string }
  | { ready: false; name: string; reason: string };

export interface GiftingAIProvider {
  status(): ProviderStatus;
  generate(req: ProviderRequest): Promise<ProviderResult>;
}

export class ProviderError extends Error {
  constructor(message: string, readonly kind: "refusal" | "rate_limited" | "invalid_output" | "unavailable" | "auth") {
    super(message);
  }
}

// ---------------------------------------------------------------------------
// Anthropic (Claude)
// ---------------------------------------------------------------------------
class AnthropicProvider implements GiftingAIProvider {
  private client = env.anthropicKey ? new Anthropic({ apiKey: env.anthropicKey }) : null;

  status(): ProviderStatus {
    if (!this.client) return { ready: false, name: "anthropic", reason: "ANTHROPIC_API_KEY is not set" };
    return { ready: true, name: "anthropic", model: env.aiModel };
  }

  async generate(req: ProviderRequest): Promise<ProviderResult> {
    if (!this.client) throw new ProviderError("The AI provider is not configured", "unavailable");
    const [first, ...rest] = req.turns;
    const messages: Anthropic.Beta.BetaMessageParam[] = [
      {
        role: "user",
        content: [
          // The catalogue is identical across a session's turns, so cache it.
          { type: "text", text: req.catalogue, cache_control: { type: "ephemeral" } },
          { type: "text", text: first.content },
        ],
      },
      ...rest.map((t) => ({ role: t.role, content: t.content })),
    ];
    try {
      const response = await this.client.beta.messages.parse({
        model: env.aiModel,
        max_tokens: 16000,
        system: req.system,
        thinking: { type: "adaptive" },
        output_config: { effort: "medium", format: betaZodOutputFormat(ConceptOutputSchema) },
        // Server-side refusal fallback, routed by refusal category.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages,
      });
      if (response.stop_reason === "refusal") throw new ProviderError("The assistant declined this request.", "refusal");
      if (response.stop_reason === "max_tokens") throw new ProviderError("The response was cut short. Please try a narrower request.", "invalid_output");
      if (!response.parsed_output) throw new ProviderError("The assistant returned an unexpected format.", "invalid_output");
      return { output: response.parsed_output, usage: { ...response.usage }, model: response.model };
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof Anthropic.RateLimitError) throw new ProviderError("The assistant is busy. Please try again in a minute.", "rate_limited");
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError)
        throw new ProviderError("The AI provider credentials were rejected.", "auth");
      if (err instanceof Anthropic.APIError) throw new ProviderError("The AI provider is unavailable right now.", "unavailable");
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// Not configured: the interface exists, nothing pretends to work.
// ---------------------------------------------------------------------------
class DisabledProvider implements GiftingAIProvider {
  constructor(private reason: string) {}
  status(): ProviderStatus {
    return { ready: false, name: "none", reason: this.reason };
  }
  async generate(): Promise<ProviderResult> {
    throw new ProviderError("The AI gifting consultant is not connected yet.", "unavailable");
  }
}

/** Select the provider from AI_PROVIDER. Add new providers here. */
export function getProvider(): GiftingAIProvider {
  switch (env.aiProvider) {
    case "anthropic":
      return new AnthropicProvider();
    case "none":
    case "":
      return new DisabledProvider("AI_PROVIDER is set to none");
    default:
      return new DisabledProvider(`Unknown AI_PROVIDER "${env.aiProvider}"`);
  }
}
