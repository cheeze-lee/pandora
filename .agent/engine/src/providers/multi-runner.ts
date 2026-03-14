import type { AgentProvider, AgentRequest, AgentResponse } from './interface.js';

export interface MultiRunResult {
  providerName: string;
  primary: boolean;
  content: string;
  usage: AgentResponse['usage'];
  error?: string;
}

export async function runMultiProvider(
  providers: AgentProvider[],
  request: AgentRequest,
  primaryProvider?: string,
): Promise<MultiRunResult[]> {
  const results = await Promise.allSettled(
    providers.map(async (provider) => {
      const response = await provider.complete(request);
      return {
        providerName: provider.name,
        content: response.content,
        usage: response.usage,
      };
    }),
  );

  return results.map((result, i) => {
    if (result.status === 'fulfilled') return { ...result.value, primary: result.value.providerName === primaryProvider };
    return {
      providerName: providers[i].name,
      primary: providers[i].name === primaryProvider,
      content: '',
      usage: { inputTokens: 0, outputTokens: 0 },
      error: String(result.reason),
    };
  });
}
