import OpenAI from 'openai';
import type { AgentProvider, AgentRequest, AgentResponse } from '../interface.js';

export class OpenAIProvider implements AgentProvider {
  readonly name = 'openai';
  readonly driver = 'direct' as const;
  private client: OpenAI | null;

  constructor(apiKey: string, orgId?: string) {
    this.client = apiKey
      ? new OpenAI({ apiKey, ...(orgId && { organization: orgId }) })
      : null;
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async complete(request: AgentRequest): Promise<AgentResponse> {
    if (!this.client) throw new Error('OpenAI provider not available');

    const tools = request.tools?.map((t) => ({
      type: 'function' as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));

    const response = await this.client.chat.completions.create({
      model: request.model,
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
