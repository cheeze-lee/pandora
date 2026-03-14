import Anthropic from '@anthropic-ai/sdk';
import type { AgentProvider, AgentRequest, AgentResponse } from '../interface.js';

export class AnthropicProvider implements AgentProvider {
  readonly name = 'anthropic';
  readonly driver = 'direct' as const;
  private client: Anthropic | null;

  constructor(apiKey: string) {
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async complete(request: AgentRequest): Promise<AgentResponse> {
    if (!this.client) throw new Error('Anthropic provider not available');

    const tools = request.tools?.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: { type: 'object' as const, ...(t.inputSchema as Record<string, unknown>) },
    }));

    const response = await this.client.messages.create({
      model: request.model,
      max_tokens: request.maxTokens,
      system: request.systemPrompt,
      messages: request.messages.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
      ...(tools && tools.length > 0 && { tools }),
      ...(request.temperature !== undefined && { temperature: request.temperature }),
    });

    const textBlock = response.content.find((b) => b.type === 'text');
    const toolUseBlocks = response.content.filter((b) => b.type === 'tool_use');

    return {
      content: textBlock?.text || '',
      toolCalls: toolUseBlocks.map((b) => ({
        name: (b as any).name,
        input: (b as any).input,
      })),
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
