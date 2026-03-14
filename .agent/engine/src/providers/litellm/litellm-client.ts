import OpenAI from 'openai';
import type { AgentProvider, AgentRequest, AgentResponse } from '../interface.js';

export function buildModelString(provider: string, model: string): string {
  return `${provider}/${model}`;
}

export class LiteLLMProvider implements AgentProvider {
  readonly name: string;
  readonly driver = 'litellm' as const;
  private client: OpenAI;
  private providerPrefix: string;

  constructor(
    providerName: string,
    baseUrl: string = process.env.LITELLM_BASE_URL || 'http://localhost:4000',
    apiKey: string = process.env.LITELLM_API_KEY || 'sk-litellm',
  ) {
    this.name = providerName;
    this.providerPrefix = providerName;
    this.client = new OpenAI({ baseURL: baseUrl, apiKey });
  }

  isAvailable(): boolean {
    return true; // LiteLLM proxy availability checked at call time
  }

  async complete(request: AgentRequest): Promise<AgentResponse> {
    const modelString = buildModelString(this.providerPrefix, request.model);

    const tools = request.tools?.map((t) => ({
      type: 'function' as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));

    const response = await this.client.chat.completions.create({
      model: modelString,
      max_completion_tokens: request.maxTokens,
      messages: [
        { role: 'system', content: request.systemPrompt },
        ...request.messages.map((m) => ({
          role: m.role as 'system' | 'user' | 'assistant',
          content: m.content,
        })),
      ],
      ...(tools && tools.length > 0 && { tools }),
      ...(request.temperature !== undefined && { temperature: request.temperature }),
    });

    const choice = response.choices[0];
    const toolCalls = choice?.message?.tool_calls?.map((tc) => ({
      name: tc.function.name,
      input: JSON.parse(tc.function.arguments),
    }));

    return {
      content: choice?.message?.content || '',
      toolCalls,
      usage: {
        inputTokens: response.usage?.prompt_tokens || 0,
        outputTokens: response.usage?.completion_tokens || 0,
      },
    };
  }
}
