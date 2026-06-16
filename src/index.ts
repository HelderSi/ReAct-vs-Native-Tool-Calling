// src/index.ts

import "dotenv/config";
import { ReActAgent } from "./react-agent.js";

/**
 * Exemplos de perguntas para testar o agente
 */
const testQuestions = [
    "Quanto é 15% de 340?",
    "Qual é o clima em São Paulo hoje?",
    "Qual é a capital do Brasil e quantos habitantes tem?",
    "Que dia é hoje e que horas são?",
    "Calcule 25 * 4 e depois divida por 2",
    "Qual é o clima no Rio de Janeiro e em Curitiba?",
];

// bom em tool calling: llama-3.3-70b-versatile
// fraco em tool calling: llama-3.1-8b-instant
const MODEL = "llama-3.1-8b-instant"
const GROQ_API_KEY = process.env.GROQ_API_KEY
/**
 * Função principal
 */
async function main() {
    // Verifica se a API key está configurada
    const apiKey = GROQ_API_KEY;

    if (!apiKey) {
        console.error("❌ Erro: GROQ_API_KEY não encontrada!");
        console.error("   Crie um arquivo .env com: GROQ_API_KEY=sua_chave");
        console.error("   Obtenha sua chave em: https://console.groq.com/keys");
        process.exit(1);
    }

    console.log("╔══════════════════════════════════════════════════╗");
    console.log("║                 Agente ReAct                     ║");
    console.log("║      TypeScript + OpenAI SDK + Groq API          ║");
    console.log("╚══════════════════════════════════════════════════╝");

    // Cria o agente
    const agent = new ReActAgent(
        apiKey,
        MODEL, 
        {
            maxIterations: 10,
        }
    );

    // Executa alguns testes
    console.log("\n🧪 Executando testes demonstrativos...\n");
    // Modo interativo (opcional)
    if (process.argv.includes("-q")) {
        await runAgent(agent, process.argv[3]);
        return;
    }
    await interactiveMode(agent);
}

/**
 * Executa o agente para uma pergunta individual
 */
async function runAgent(agent: ReActAgent, question: string) {
    console.log("\n" + "─".repeat(60));

    try {
        const result = await agent.run(question);

        console.log("\n📊 Resumo:");
        console.log(`   Iterações: ${result.iterations}`);
        console.log(`   Resposta: ${result.answer}`);
    } catch (error) {
        console.error(`❌ Erro: ${error instanceof Error ? error.message : error}`);
    }

    console.log("\n" + "─".repeat(60));

    // Pequena pausa entre testes para não sobrecarregar a API
    await sleep(1000);
}


/**
* Modo interativo - conversa com o usuário
*/
async function interactiveMode(agent: ReActAgent) {
    const readline = await import("readline");

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    console.log("\n🎮 Modo Interativo");
    console.log('   Digite sua pergunta ou "sair" para encerrar\n');

    const askQuestion = () => {
        rl.question("Você: ", async (input) => {
            const trimmed = input.trim();

            if (trimmed.toLowerCase() === "sair" || trimmed.toLowerCase() === "exit") {
                console.log("\n👋 Até logo!");
                rl.close();
                return;
            }

            if (trimmed.length === 0) {
                askQuestion();
                return;
            }

            try {
                const result = await agent.run(trimmed);
                console.log(`\n🤖 Agente: ${result.answer}\n`);
            } catch (error) {
                console.error(`❌ Erro: ${error instanceof Error ? error.message : error}\n`);
            }

            askQuestion();
        });
    };

    askQuestion();
}

/**
* Utilitário para pausas
*/
function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Executa
main().catch(console.error);