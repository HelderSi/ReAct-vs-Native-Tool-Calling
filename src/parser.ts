// src/parser.ts

/**
 * Tipos de resposta que o LLM pode gerar
 */
export type ParsedResponse =
    | { type: "thought"; content: string }
    | { type: "action"; tool: string; args: string }
    | { type: "answer"; content: string }
    | { type: "unknown"; content: string };

/**
 * Faz o parsing da resposta do LLM para extrair:
 * - Thought: raciocínio do modelo
 * - Action: ferramenta a ser executada
 * - Answer: resposta final
 */
export function parseResponse(response: string): ParsedResponse[] {
    const results: ParsedResponse[] = [];
    const lines = response.split("\n");

    for (const line of lines) {
        const trimmed = line.trim();

        // Verifica se é um Thought
        const thoughtMatch = trimmed.match(/^Thought:\s*(.+)$/i);
        if (thoughtMatch) {
            results.push({ type: "thought", content: thoughtMatch[1] });
            continue;
        }

        // Verifica se é uma Action: tool(args)
        const actionMatch = trimmed.match(/^Action:\s*(\w+)\((.+)\)$/i);
        if (actionMatch) {
            results.push({
                type: "action",
                tool: actionMatch[1],
                args: actionMatch[2],
            });
            continue;
        }

        // Verifica se é uma Answer
        const answerMatch = trimmed.match(/^Answer:\s*(.+)$/i);
        if (answerMatch) {
            results.push({ type: "answer", content: answerMatch[1] });
            continue;
        }

        // Linhas não reconhecidas (ignoramos linhas vazias)
        if (trimmed.length > 0) {
            results.push({ type: "unknown", content: trimmed });
        }
    }

    return results;
}


/**
 * Extrai apenas a primeira ação encontrada na resposta
 */
export function extractAction(
    response: string
): { tool: string; args: string } | null {
    const parsed = parseResponse(response);
    const action = parsed.find((p) => p.type === "action");

    if (action && action.type === "action") {
        return { tool: action.tool, args: action.args };
    }

    return null;
}

/**
 * Verifica se a resposta contém uma resposta final
 */
export function hasAnswer(response: string): boolean {
    const parsed = parseResponse(response);
    return parsed.some((p) => p.type === "answer");
}

/**
 * Extrai a resposta final
 */
export function extractAnswer(response: string): string | null {
    const parsed = parseResponse(response);
    const answer = parsed.find((p) => p.type === "answer");

    if (answer && answer.type === "answer") {
        return answer.content;
    }

    return null;

}
