import { GoogleGenerativeAI } from '@google/generative-ai';
import { VertexAI } from '@google-cloud/vertexai';
import type { AgentProvider, AgentRequest, AgentResponse } from '../interface.js';

export interface GoogleProviderConfig {
  apiKey?: string;
  vertexProject?: string;
  vertexLocation?: string;
  credentials?: string;
}

export class GoogleProvider implements AgentProvider {
  readonly name = 'gemini';
  readonly driver = 'direct' as const;
  private apiKeyClient: GoogleGenerativeAI | null = null;
  private vertexClient: VertexAI | null = null;
  private backend: 'api_key' | 'vertex_ai';

  constructor(config: GoogleProviderConfig) {
    if (config.apiKey) {
      this.apiKeyClient = new GoogleGenerativeAI(config.apiKey);
      this.backend = 'api_key';
    } else if (config.vertexProject) {
      this.vertexClient = new VertexAI({
        project: config.vertexProject,
        location: config.vertexLocation || 'us-central1',
      });
      this.backend = 'vertex_ai';
    } else {
      this.backend = 'api_key';
    }
  }

  isAvailable(): boolean {
    return this.apiKeyClient !== null || this.vertexClient !== null;
  }

  async complete(request: AgentRequest): Promise<AgentResponse> {
    if (this.backend === 'api_key' && this.apiKeyClient) {
      return this.completeWithApiKey(request);
    }
    if (this.backend === 'vertex_ai' && this.vertexClient) {
      return this.completeWithVertex(request);
    }
    throw new Error('Google provider not available');
  }

  private async completeWithApiKey(request: AgentRequest): Promise<AgentResponse> {
    const model = this.apiKeyClient!.getGenerativeModel({ model: request.model });

    const tools = request.tools?.map((t) => ({
      functionDeclarations: [{
        name: t.name,
        description: t.description,
        parameters: t.inputSchema as any,
      }],
    })) as any;

    const chat = model.startChat({
      history: request.messages.slice(0, -1).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      systemInstruction: { role: 'system', parts: [{ text: request.systemPrompt }] },
      ...(tools && { tools }),
    });

    const lastMessage = request.messages[request.messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const response = result.response;
    const text = response.text();
    const usage = response.usageMetadata;

    const toolCalls = response.candidates?.[0]?.content?.parts
      ?.filter((p: any) => p.functionCall)
      .map((p: any) => ({ name: p.functionCall.name, input: p.functionCall.args }));

    return {
      content: text,
      toolCalls: toolCalls?.length ? toolCalls : undefined,
      usage: {
        inputTokens: usage?.promptTokenCount || 0,
        outputTokens: usage?.candidatesTokenCount || 0,
      },
    };
  }

  private async completeWithVertex(request: AgentRequest): Promise<AgentResponse> {
    const model = this.vertexClient!.getGenerativeModel({ model: request.model });

    const chat = model.startChat({
      history: request.messages.slice(0, -1).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      systemInstruction: { role: 'system', parts: [{ text: request.systemPrompt }] },
    });

    const lastMessage = request.messages[request.messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const response = result.response;
    const text = response.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') || '';
    const usage = response.usageMetadata;

    return {
      content: text,
      usage: {
        inputTokens: usage?.promptTokenCount || 0,
        outputTokens: usage?.candidatesTokenCount || 0,
      },
    };
  }
}
