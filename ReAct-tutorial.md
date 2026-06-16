# Implementação do Padrão ReAct em TypeScript

Tutorial completo de implementação do padrão **ReAct (Reasoning + Acting)** usando OpenAI SDK com Groq API.

---

## O que é ReAct?

ReAct é um paradigma onde o LLM alterna entre raciocínio e ação:

```
┌──────────────────────────────────────────────────────┐
│                    CICLO ReAct                       │
├──────────────────────────────────────────────────────┤
│                                                      │
│   Pergunta ──> Thought ──> Action ──> Observation    │
│                   │ │                     │          │
│                   │ └────────(repete)─────┘          │
│                   │                                  │
│                   ▼                                  │
│                 Answer                               │
│                                                      │
└──────────────────────────────────────────────────────┘
```

## Implementação do Padrão ReAct

```
┌──────────────────┐
│     Pergunta     │
└────────┬─────────┘
         │
         ▼
┌────────────────────────────┐
│     THOUGHT (Raciocínio)   │◄──────────────────────────────┐
└─────────────┬──────────────┘                               │
              │                                              │
              ▼                                              │
       ╔═════════════╗                                       │
       ║ hasAnswer() ║                                       │
       ╚══════╤══════╝                                       │
              │                                              │
     ┌────────┴───────────┐                                  │
     │ SIM                │ NÃO                              │
     ▼                    ▼                                  │
┌──────────────┐  ╔══════════════════╗                       │
│    ANSWER    │  ║ extractAction()  ║                       │
│  (Resposta   │  ╚════════╤═════════╝                       │
│    Final)    │           │                                 │
└──────────────┘  ┌────────┴────────┐                        │
                  │ action?         │ null                   │
                  ▼                 ▼                        │
        ┌──────────────────┐  ┌───────────────┐              │
        │     ACTION       │  │ Pede ao LLM   │              │
        │  executeTool()   │  │ resposta final│──────────────┤
        │  (ferramenta)    │  │ ou action     │              │
        └────────┬─────────┘  └───────────────┘              │
                 │                                           │
                 ▼                                           │
        ┌──────────────────┐                                 │
        │    OBSERVATION   │                                 │
        │   (resultado da  │                                 │
        │    ferramenta)   │                                 │
        └────────┬─────────┘                                 │
                 │                                           │
                 ▼                                           │
          ╔═════════════╗                                    │
          ║ iteration < ║                                    │
          ║    max?     ║                                    │
          ╚══════╤══════╝                                    │
                 │                                           │
        ┌────────┴────────┐                                  │
        │ SIM             │ NÃO                              │
        │                 ▼                                  │
        │          ┌─────────────┐                           │
        │          │   TIMEOU T  │                           │
        │          │ (max iters) │                           │
        │          └─────────────┘                           │
        │                                                    │
        └────────────────────────────────────────────────────┘
```

**Exemplo de fluxo:**

```
User: Quanto é 15% de 340?

Thought: Preciso calcular 15% de 340. Vou usar a calculadora.
Action: calculator(340 * 0.15)

Observation: 51

Thought: Já tenho o resultado do cálculo.
Answer: 15% de 340 é igual a 51.
```

---

## Estrutura do Projeto

```
tool-calling/
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── .env                  # Suas credenciais (não commitar!)
├── .gitignore
├── src/
│   ├── index.ts          # Entry point e demonstração
│   ├── react-agent.ts    # Agente ReAct principal
│   ├── tools.ts          # Implementação das 4 ferramentas
│   └── parser.ts         # Parser de ações do LLM
└── ReAct-tutorial.md     # Este tutorial
```

---

## 1. Setup do Projeto

### 1.1 Inicializar o projeto

```bash
mkdir tool-calling
cd tool-calling
pnpm init
```

### 1.2 Instalar dependências

```bash
pnpm add openai dotenv
pnpm add -D typescript @types/node tsx
```

### 1.3 Configurar TypeScript

Crie o arquivo `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src/**/*"]
}
```

### 1.4 Configurar package.json

Adicione os scripts ao `package.json`:

```json
{
  "name": "tool-calling",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "type": "module",
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "dependencies": {
    "dotenv": "^17.4.2",
    "openai": "^6.42.0"
  },
  "devDependencies": {
    "@types/node": "^25.9.3",
    "tsx": "^4.22.4",
    "typescript": "^6.0.3"
  }
}
```

### 1.5 Configurar variáveis de ambiente

Crie o arquivo `.env`:

```env
GROQ_API_KEY=gsk_sua_chave_aqui
```

> **Nota:** Obtenha sua API key em [https://console.groq.com/keys](https://console.groq.com/keys)

---

## 2. Implementação

### 2.1 Parser de Ações (`src/parser.ts`)

O parser extrai as ações do texto gerado pelo LLM.

```typescript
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
```

---

### 2.2 Ferramentas (`src/tools.ts`)

Implementação das 4 ferramentas disponíveis para o agente.

```typescript
// src/tools.ts

/**
 * Interface para definição de uma ferramenta
 */
export interface Tool {
  name: string;
  description: string;
  execute: (args: string) => Promise<string>;
}

/**
 * Ferramenta de Calculadora
 * Avalia expressões matemáticas
 */
export const calculatorTool: Tool = {
  name: "calculator",
  description: "Calcula expressões matemáticas. Ex: calculator(2 + 2 * 3)",

  async execute(expression: string): Promise<string> {
    try {
      // Remove espaços extras e valida a expressão
      const sanitized = expression.trim();

      // Validação básica: apenas números e operadores permitidos
      if (!/^[\d\s+\-*/().%]+$/.test(sanitized)) {
        return `Erro: Expressão inválida. Use apenas números e operadores (+, -, *, /, %, ())`;
      }

      // Avalia a expressão de forma segura
      // NOTA: Em produção, use uma biblioteca como mathjs
      const result = Function(`"use strict"; return (${sanitized})`)();

      if (typeof result !== "number" || !isFinite(result)) {
        return `Erro: Resultado inválido`;
      }

      return String(result);
    } catch (error) {
      return `Erro ao calcular: ${error instanceof Error ? error.message : "erro desconhecido"}`;
    }
  },
};

/**
 * Ferramenta de Busca (simulada)
 * Em produção, conectaria a uma API de busca real
 */
export const searchTool: Tool = {
  name: "search",
  description: "Busca informações na web. Ex: search(capital do Brasil)",

  async execute(query: string): Promise<string> {
    // Simulação de resultados de busca
    const mockResults: Record<string, string> = {
      "capital do brasil": "A capital do Brasil é Brasília, fundada em 1960.",
      "população do brasil":
        "O Brasil tem aproximadamente 215 milhões de habitantes (2024).",
      "presidente do brasil":
        "O atual presidente do Brasil é Luiz Inácio Lula da Silva.",
      "maior rio do brasil":
        "O maior rio do Brasil é o Rio Amazonas, com 6.400 km.",
      "moeda do brasil":
        "A moeda oficial do Brasil é o Real (BRL), criada em 1994.",
    };

    const normalizedQuery = query.toLowerCase().trim();

    // Busca por correspondência parcial
    for (const [key, value] of Object.entries(mockResults)) {
      if (normalizedQuery.includes(key) || key.includes(normalizedQuery)) {
        return value;
      }
    }

    return `Não encontrei informações específicas sobre "${query}". Tente reformular a busca.`;
  },
};

/**
 * Ferramenta de Data/Hora
 * Retorna informações de data e hora atual
 */
export const datetimeTool: Tool = {
  name: "datetime",
  description:
    "Obtém a data e hora atual. Ex: datetime(now) ou datetime(date) ou datetime(time)",

  async execute(format: string): Promise<string> {
    const now = new Date();

    const formatArg = format.toLowerCase().trim();

    if (formatArg === "date" || formatArg === "data") {
      return now.toLocaleDateString("pt-BR", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }

    if (formatArg === "time" || formatArg === "hora") {
      return now.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    }

    // Formato completo (now ou qualquer outro)
    return now.toLocaleString("pt-BR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  },
};

/**
 * Ferramenta de Clima (simulada)
 * Em produção, conectaria a uma API de clima real
 */
export const weatherTool: Tool = {
  name: "weather",
  description: "Obtém o clima atual de uma cidade. Ex: weather(São Paulo)",

  async execute(city: string): Promise<string> {
    // Simulação de dados de clima
    const mockWeather: Record<
      string,
      { temp: number; condition: string; humidity: number }
    > = {
      "são paulo": { temp: 22, condition: "Parcialmente nublado", humidity: 65 },
      "rio de janeiro": { temp: 28, condition: "Ensolarado", humidity: 70 },
      brasília: { temp: 25, condition: "Céu limpo", humidity: 45 },
      "belo horizonte": { temp: 24, condition: "Nublado", humidity: 60 },
      curitiba: { temp: 18, condition: "Chuva leve", humidity: 80 },
      salvador: { temp: 30, condition: "Ensolarado", humidity: 75 },
      fortaleza: { temp: 31, condition: "Ensolarado", humidity: 68 },
      manaus: { temp: 32, condition: "Parcialmente nublado", humidity: 85 },
    };

    const normalizedCity = city.toLowerCase().trim();
    const weather = mockWeather[normalizedCity];

    if (weather) {
      return `Clima em ${city}: ${weather.temp}°C, ${weather.condition}, Umidade: ${weather.humidity}%`;
    }

    // Gera um clima aleatório para cidades não cadastradas
    const randomTemp = Math.floor(Math.random() * 20) + 15;
    const conditions = ["Ensolarado", "Nublado", "Parcialmente nublado", "Chuva leve"];
    const randomCondition = conditions[Math.floor(Math.random() * conditions.length)];
    const randomHumidity = Math.floor(Math.random() * 40) + 40;

    return `Clima em ${city}: ${randomTemp}°C, ${randomCondition}, Umidade: ${randomHumidity}%`;
  },
};

/**
 * Registry de todas as ferramentas disponíveis
 */
export const tools: Tool[] = [
  calculatorTool,
  searchTool,
  datetimeTool,
  weatherTool,
];

/**
 * Busca uma ferramenta pelo nome
 */
export function getTool(name: string): Tool | undefined {
  return tools.find(
    (t) => t.name.toLowerCase() === name.toLowerCase()
  );
}

/**
 * Executa uma ferramenta pelo nome
 */
export async function executeTool(
  name: string,
  args: string
): Promise<string> {
  const tool = getTool(name);

  if (!tool) {
    return `Erro: Ferramenta "${name}" não encontrada. Ferramentas disponíveis: ${tools.map((t) => t.name).join(", ")}`;
  }

  console.log(`\n  🔧 Executando ${name}(${args})`);

  try {
    const result = await tool.execute(args);
    console.log(`  📤 Resultado: ${result}`);
    return result;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Erro desconhecido";
    console.log(`  ❌ Erro: ${errorMsg}`);
    return `Erro ao executar ${name}: ${errorMsg}`;
  }
}

/**
 * Gera a descrição das ferramentas para o prompt
 */
export function getToolsDescription(): string {
  return tools
    .map((t) => `- ${t.name}: ${t.description}`)
    .join("\n");
}
```

---

### 2.3 Agente ReAct (`src/react-agent.ts`)

O coração do sistema - o agente que implementa o loop ReAct.

```typescript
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
```

---

### 2.4 Entry Point (`src/index.ts`)

Demonstração completa do agente em ação.

```typescript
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

    console.log("╔══════════════════════════════════════════════════════════╗");
    console.log("║                 Agente ReAct                             ║");
    console.log("║      TypeScript + OpenAI SDK + Groq API                  ║");
    console.log("╚══════════════════════════════════════════════════════════╝");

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
```

---

## 3. Arquivos de Configuração

### 3.1 `package.json` completo

```json
{
  "name": "tool-calling",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "type": "module",
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "dependencies": {
    "dotenv": "^17.4.2",
    "openai": "^6.42.0"
  },
  "devDependencies": {
    "@types/node": "^25.9.3",
    "tsx": "^4.22.4",
    "typescript": "^6.0.3"
  }
}
```

### 3.2 `tsconfig.json` completo

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src/**/*"]
}
```

### 3.3 `.env` (exemplo)

```env
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### 3.4 `.gitignore`

```
node_modules/
dist/
.env
*.log
```

---

## 4. Como Executar

### 4.1 Instalação

```bash
# Clone/crie a pasta do projeto
cd tool-calling

# Instale as dependências
pnpm install

# Configure sua API key
echo "GROQ_API_KEY=sua_chave_aqui" > .env
```

### 4.2 Execução

```bash
# Modo interativo (padrão - conversa livre)
pnpm dev

# Modo com pergunta específica
pnpm dev -q "Quanto é 15% de 340?"
```

### 4.3 Exemplo de Output

```
╔══════════════════════════════════════════════════════════╗
║                 Agente ReAct                             ║
║      TypeScript + OpenAI SDK + Groq API                  ║
╚══════════════════════════════════════════════════════════╝

🧪 Executando testes demonstrativos...

🎮 Modo Interativo
   Digite sua pergunta ou "sair" para encerrar

Você: Quanto é 15% de 340?

────────────────────────────────────────────────────────────

============================================================
🤖 Agente ReAct iniciado (llama-3.1-8b-instant)
============================================================

📝 Pergunta: Quanto é 15% de 340?

--- Iteração 1 ---

💭 LLM:
Thought: Preciso calcular 15% de 340. Vou usar a calculadora para isso.
Action: calculator(340 * 0.15)

  🔧 Executando calculator(340 * 0.15)
  📤 Resultado: 51

👁️  Observation: 51

--- Iteração 2 ---

💭 LLM:
Thought: A calculadora retornou 51. Agora posso responder ao usuário.
Answer: 15% de 340 é igual a 51.

============================================================
✅ Resposta final encontrada!
============================================================

🤖 Agente: 15% de 340 é igual a 51.
```

---

## 5. Exercícios Propostos

### Exercício 1: Adicionar Nova Ferramenta

Implemente uma ferramenta `converter` que converte unidades (km para milhas, Celsius para Fahrenheit, etc).

### Exercício 2: Melhorar o Parser

Adicione suporte para ações com múltiplos argumentos separados por vírgula:

```
Action: converter(100, km, miles)
```

### Exercício 3: Adicionar Memória

Implemente um histórico de conversas para que o agente "lembre" de interações anteriores.

### Exercício 4: Error Handling

Adicione retry automático quando a API falhar e tratamento para ações malformadas.

---

## 6. Conceitos-Chave Aprendidos


| Conceito               | Descrição                                                      |
| ---------------------- | -------------------------------------------------------------- |
| **ReAct Pattern**      | Alternância entre raciocínio (Thought) e ação (Action)         |
| **Prompt Engineering** | Criação de prompts estruturados que induzem formato específico |
| **Parsing Manual**     | Extração de informações de texto livre usando regex            |
| **Agentic Loop**       | Loop de execução que continua até obter resposta final         |
| **Tool Execution**     | Execução de código real baseado em decisões do LLM             |


---

## 7. Próximos Passos

Após dominar este módulo, avance para:

- **Módulo 3**: Function Calling Nativo (sem parsing manual!)
- **Módulo 4**: Agentic Loop Completo com estado persistente
- **Módulo 5**: Padrões de Orquestração (multi-agentes)

---

## Recursos Adicionais

- [Groq Console](https://console.groq.com) - Obter API key
- [OpenAI SDK Docs](https://platform.openai.com/docs) - Documentação do SDK
- [Paper Original ReAct](https://arxiv.org/abs/2210.03629) - Artigo acadêmico do ReAct

