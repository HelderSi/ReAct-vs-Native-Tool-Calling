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