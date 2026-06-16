// src/react-agent.ts
import OpenAI from "openai";
import { extractAction, extractAnswer, hasAnswer } from "./parser.js";
import { executeTool, getToolsDescription } from "./tools.js";

/**
 * Configuração do agente
 */
export interface AgentConfig {
    maxIterations?: number; // Máximo de ciclos thought-action
}

/**
 * Resultado de uma execução do agente
 */
export interface AgentResult {
    answer: string;
    iterations: number;
    history: string[];
}


/**
 * Agente ReAct
 *
 * Implementa o padrão ReAct (Reasoning + Acting) onde o LLM
 * alterna entre pensar sobre o problema e executar ações
 * até chegar em uma resposta final.
 */
export class ReActAgent {
    private client: OpenAI;
    private model: string;
    private config: Required<AgentConfig>;

    constructor(
        apiKey: string,
        model: string = "llama-3.3-70b-versatile",
        config: AgentConfig = {}
    ) {
        // Usa o OpenAI SDK apontando para a API da Groq
        this.client = new OpenAI({
            apiKey,
            baseURL: "https://api.groq.com/openai/v1",
        });

        this.model = model;

        this.config = {
            maxIterations: config.maxIterations ?? 10,
        };
    }

    /**
     * Prompt do sistema que define o comportamento ReAct
     */
    private getSystemPrompt(): string {
        return `Você é um assistente inteligente que resolve problemas passo a passo.
  
  Ferramentas disponíveis:
  ${getToolsDescription()}
  
  REGRAS IMPORTANTES:
  1. Sempre comece com "Thought:" para explicar seu raciocínio
  2. Se precisar usar uma ferramenta, use "Action: nome_ferramenta(argumentos)"
  3. Aguarde o resultado (Observation) antes de continuar
  4. Quando tiver a resposta final, use "Answer: sua resposta"
  5. Use APENAS UMA Action por vez
  6. Não invente resultados - sempre use as ferramentas quando necessário
  
  Formato de resposta:
  Thought: [seu raciocínio sobre o que fazer]
  Action: [ferramenta](argumentos)
  
  Após receber a Observation:
  Thought: [análise do resultado]
  Answer: [resposta final para o usuário]
  
  OU continue com mais ações se necessário:
  Thought: [análise e próximo passo]
  Action: [outra ferramenta](argumentos)`;
    }

    /**
     * Executa o agente para uma pergunta do usuário
     */
    async run(userQuestion: string): Promise<AgentResult> {
        const history: string[] = [];
        let iteration = 0;

        // Monta o contexto inicial
        let conversationContext = `Pergunta do usuário: ${userQuestion}\n\n`;

        console.log("\n" + "=".repeat(60));
        console.log(`🤖 Agente ReAct iniciado (${this.model})`);
        console.log("=".repeat(60));
        console.log(`\n📝 Pergunta: ${userQuestion}\n`);


        while (iteration < this.config.maxIterations) {
            iteration++;

            console.log(`\n--- Iteração ${iteration} ---`);

            // Chama o LLM
            const response = await this.callLLM(conversationContext);

            console.log(`\n💭 LLM:\n${response}`);


            history.push(`[Iteração ${iteration}] LLM: ${response}`);

            // Verifica se há uma resposta final
            if (hasAnswer(response)) {
                const answer = extractAnswer(response) || response;

                console.log("\n" + "=".repeat(60));
                console.log("✅ Resposta final encontrada!");
                console.log("=".repeat(60));


                return {
                    answer,
                    iterations: iteration,
                    history,
                };
            }

            // Extrai a ação
            const action = extractAction(response);

            if (!action) {
                // Sem ação e sem resposta - pede para o modelo continuar
                conversationContext += `${response}\n\nPor favor, continue com uma Action ou forneça uma Answer final.\n`;
                continue;
            }

            // Executa a ferramenta
            const toolResult = await executeTool(action.tool, action.args);

            // Adiciona a observação ao contexto
            const observation = `\nObservation: ${toolResult}\n`;
            conversationContext += `${response}${observation}\n`;

            history.push(`[Iteração ${iteration}] Tool ${action.tool}: ${toolResult}`);

            console.log(`\n👁️  Observation: ${toolResult}`);

        }

        // Atingiu o limite de iterações
        return {
            answer: `Desculpe, não consegui resolver o problema em ${this.config.maxIterations} passos.`,
            iterations: iteration,
            history,
        };
    }

    /**
     * Chama o LLM via API da Groq
     */
    private async callLLM(context: string): Promise<string> {
        try {
            const completion = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: "system", content: this.getSystemPrompt() },
                    { role: "user", content: context },
                ],
                temperature: 0.1, // Baixa temperatura para respostas mais consistentes
                max_tokens: 500,
            });

            return completion.choices[0]?.message?.content || "";
        } catch (error) {
            if (error instanceof Error) {
                throw new Error(`Erro na API: ${error.message}`);
            }
            throw error;
        }
    }
}