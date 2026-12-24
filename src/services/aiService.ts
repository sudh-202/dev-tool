export interface AIGeneratedTool {
  name: string;
  url: string;
  description: string;
  category: string;
  tags: string[];
}

interface AIResponse {
  dashboard: string;
  tools: AIGeneratedTool[];
  categories: string[];
}

export interface AIFieldContent {
  description?: string;
  tags?: string[];
  notes?: string;
}

// Import toast
import { toast } from '@/hooks/use-toast';

// Import user settings service
import { getUserSettings } from './userSettingsService';

// API key configuration
// Fallback to environment variables if user settings are not available
// Initialize API keys as empty, they will be loaded from user settings
let GEMINI_API_KEY = '';
let OPENAI_API_KEY = '';
let OPENAI7_API_KEY = '';
let ANTHROPIC_API_KEY = '';
let ANTHROPICCLAUDE_API_KEY = '';
let GROQ_API_KEY = '';
let STABILITYAI_API_KEY = '';
let REPLICATE_API_KEY = '';
let OPENROUTER_API_KEY = '';
let HUGGINGFACE_API_KEY = '';
let GOOGLEAI_API_KEY = '';
let DEEPSEEK_API_KEY = '';

export type AIProvider = 'gemini' | 'openai' | 'anthropic' | 'groq' | 'stabilityai' | 'replicate' | 'anthropicclaude' | 'openai7' | 'openrouter' | 'huggingface' | 'googleai' | 'deepseek';

// Function to load API keys from user settings
export async function loadApiKeys(): Promise<void> {
  try {
    const userSettings = await getUserSettings();

    if (userSettings) {
      // Override environment variables with user settings if available (and trim them to prevent whitespace issues)
      if (userSettings.gemini_api_key) {
        GEMINI_API_KEY = userSettings.gemini_api_key.trim();
      }

      if (userSettings.openai_api_key) {
        OPENAI_API_KEY = userSettings.openai_api_key.trim();
      }

      if (userSettings.openai7_api_key) {
        OPENAI7_API_KEY = userSettings.openai7_api_key.trim();
      }

      if (userSettings.anthropic_api_key) {
        ANTHROPIC_API_KEY = userSettings.anthropic_api_key.trim();
      }

      if (userSettings.anthropicclaude_api_key) {
        ANTHROPICCLAUDE_API_KEY = userSettings.anthropicclaude_api_key.trim();
      }

      if (userSettings.groq_api_key) {
        GROQ_API_KEY = userSettings.groq_api_key.trim();
      }

      if (userSettings.stabilityai_api_key) {
        STABILITYAI_API_KEY = userSettings.stabilityai_api_key.trim();
      }

      if (userSettings.replicate_api_key) {
        REPLICATE_API_KEY = userSettings.replicate_api_key.trim();
      }

      if (userSettings.openrouter_api_key) {
        OPENROUTER_API_KEY = userSettings.openrouter_api_key.trim();
      }

      if (userSettings.huggingface_api_key) {
        HUGGINGFACE_API_KEY = userSettings.huggingface_api_key.trim();
      }

      if (userSettings.googleai_api_key) {
        GOOGLEAI_API_KEY = userSettings.googleai_api_key.trim();
      }

      if (userSettings.deepseek_api_key) {
        DEEPSEEK_API_KEY = userSettings.deepseek_api_key.trim();
      }
    }

    // Log API key status for debugging
    console.log(`Gemini API Key status: ${GEMINI_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`OpenAI API Key status: ${OPENAI_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`OpenAI GPT-3.5 API Key status: ${OPENAI7_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`Anthropic API Key status: ${ANTHROPIC_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`Claude 3 API Key status: ${ANTHROPICCLAUDE_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`Groq API Key status: ${GROQ_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`StabilityAI API Key status: ${STABILITYAI_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`Replicate API Key status: ${REPLICATE_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`OpenRouter API Key status: ${OPENROUTER_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`HuggingFace API Key status: ${HUGGINGFACE_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`Google AI API Key status: ${GOOGLEAI_API_KEY ? 'Available' : 'Missing'}`);
    console.log(`DeepSeek API Key status: ${DEEPSEEK_API_KEY ? 'Available' : 'Missing'}`);
  } catch (error) {
    console.error('Error loading API keys from user settings:', error);
  }
}

// Call loadApiKeys on module initialization
loadApiKeys();

// Function to get available AI providers
export async function getAvailableAIProviders(): Promise<{ id: AIProvider; name: string }[]> {
  // Ensure API keys are loaded
  await loadApiKeys();

  const providers = [];

  if (GEMINI_API_KEY) {
    providers.push({ id: 'gemini', name: 'Gemini AI' });
  }

  if (OPENAI_API_KEY) {
    providers.push({ id: 'openai', name: 'OpenAI (GPT-4)' });
  }

  if (OPENAI7_API_KEY) {
    providers.push({ id: 'openai7', name: 'OpenAI (GPT-3.5)' });
  }

  if (ANTHROPIC_API_KEY) {
    providers.push({ id: 'anthropic', name: 'Claude' });
  }

  if (ANTHROPICCLAUDE_API_KEY) {
    providers.push({ id: 'anthropicclaude', name: 'Claude 3' });
  }

  if (GROQ_API_KEY) {
    providers.push({ id: 'groq', name: 'Groq' });
  }

  if (STABILITYAI_API_KEY) {
    providers.push({ id: 'stabilityai', name: 'StabilityAI' });
  }

  if (REPLICATE_API_KEY) {
    providers.push({ id: 'replicate', name: 'Replicate' });
  }

  if (OPENROUTER_API_KEY) {
    providers.push({ id: 'openrouter', name: 'OpenRouter' });
  }

  if (HUGGINGFACE_API_KEY) {
    providers.push({ id: 'huggingface', name: 'HuggingFace' });
  }

  if (GOOGLEAI_API_KEY) {
    providers.push({ id: 'googleai', name: 'Google AI' });
  }

  if (DEEPSEEK_API_KEY) {
    providers.push({ id: 'deepseek', name: 'DeepSeek' });
  }

  return providers;
}

// Default provider selection
export const getDefaultProvider = async (): Promise<AIProvider> => {
  // Ensure API keys are loaded
  await loadApiKeys();

  // Prefer Gemini by default when available
  if (GEMINI_API_KEY) return 'gemini';
  if (OPENAI_API_KEY) return 'openai';
  if (OPENAI7_API_KEY) return 'openai7';
  if (ANTHROPIC_API_KEY) return 'anthropic';
  if (ANTHROPICCLAUDE_API_KEY) return 'anthropicclaude';
  if (GROQ_API_KEY) return 'groq';
  if (STABILITYAI_API_KEY) return 'stabilityai';
  if (REPLICATE_API_KEY) return 'replicate';
  if (OPENROUTER_API_KEY) return 'openrouter';
  if (HUGGINGFACE_API_KEY) return 'huggingface';
  if (GOOGLEAI_API_KEY) return 'googleai';
  if (DEEPSEEK_API_KEY) return 'deepseek';
  return 'gemini'; // Fallback
};

export async function generateToolsFromPrompt(prompt: string, toolCount: number = 5, provider: AIProvider = 'gemini'): Promise<AIResponse> {
  console.log(`Starting tool generation with prompt: "${prompt}" and count: ${toolCount}`);

  // Ensure API keys are loaded before proceeding
  await loadApiKeys();

  const systemPrompt = `You are a helpful AI that generates developer tool recommendations based on user prompts. 
  
Given a user prompt, respond with a JSON object containing:
- dashboard: A name for the dashboard theme
- tools: An array of exactly ${toolCount} relevant tools with name, url, description, category, and tags
- categories: An array of relevant categories

Example response format:
{
  "dashboard": "AI Research Tools",
  "tools": [
    {
      "name": "Hugging Face",
      "url": "https://huggingface.co",
      "description": "ML models and datasets platform",
      "category": "AI Tools",
      "tags": ["ml", "models", "datasets"]
    }
  ],
  "categories": ["AI Tools", "Research", "Development"]
}
  

Only respond with valid JSON. Ensure all URLs are real and working.`;

  // Check if the selected provider is available
  const availableProviders = await getAvailableAIProviders();
  const providerExists = availableProviders.some(p => p.id === provider);

  // Use the default provider if the specified one is not available
  if (!providerExists) {
    provider = await getDefaultProvider();
    console.log(`Selected AI provider not available. Using ${provider} instead.`);
    toast({
      title: "Provider Unavailable",
      description: `Selected AI provider not available. Using ${provider} instead.`,
      variant: "destructive"
    });
  }

  try {
    console.log(`Making API request to ${provider}...`);
    let responseText = '';
    const fullPrompt = `${systemPrompt}\n\nUser prompt: "${prompt}"`;

    // Use the appropriate provider-specific function
    switch (provider) {
      case 'openai':
        responseText = await generateWithOpenAI(fullPrompt);
        break;
      case 'anthropic':
        responseText = await generateWithAnthropic(fullPrompt);
        break;
      case 'openrouter':
        responseText = await generateWithOpenRouter(fullPrompt);
        break;
      case 'gemini':
      default:
        responseText = await generateWithGemini(fullPrompt);
        break;
    }

    // Clean the response to extract JSON
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('No JSON found in response:', responseText);
      throw new Error('No valid JSON found in response');
    }

    // Process the extracted JSON

    try {
      const jsonText = jsonMatch[0];
      console.log('Extracted JSON:', jsonText.slice(0, 200) + '...');
      const aiResponse = JSON.parse(jsonText);

      // Validate response structure
      if (!aiResponse.tools || !Array.isArray(aiResponse.tools) || aiResponse.tools.length === 0) {
        console.error('Invalid tools array in response:', aiResponse);
        throw new Error('Generated response is missing tools array');
      }

      return aiResponse;
    } catch (parseError) {
      console.error('JSON parse error:', parseError, 'Original text:', jsonMatch[0]);
      throw new Error('Failed to parse JSON response from API');
    }
  } catch (error) {
    console.error('Error generating tools from prompt:', error);
    throw error instanceof Error
      ? error
      : new Error('Failed to generate tools. Please try again.');
  }
}

export async function suggestSimilarTools(existingTools: string[]): Promise<AIGeneratedTool[]> {
  const prompt = `Based on these existing tools: ${existingTools.join(', ')}, suggest 3 similar or complementary tools that would be useful for this user's workflow.`;

  try {
    const response = await generateToolsFromPrompt(prompt);
    return response.tools.slice(0, 3);
  } catch (error) {
    console.error('Error suggesting similar tools:', error);
    return [];
  }
}

export async function categorizeAndTagTool(
  toolName: string,
  url: string,
  description?: string,
  provider?: AIProvider
): Promise<{ category: string; tags: string[] }> {
  const selectedProvider = provider || await getDefaultProvider();
  const prompt = `Categorize this tool and suggest relevant tags:
  Name: ${toolName}
  URL: ${url}
  Description: ${description || 'No description'}
  
  Respond with JSON: {"category": "CategoryName", "tags": ["tag1", "tag2", "tag3"]}`;

  try {
    console.log(`Categorizing tool with ${selectedProvider}: ${toolName}`);
    let generatedText = '';

    switch (selectedProvider) {
      case 'openai':
        generatedText = await generateWithOpenAI(prompt);
        break;
      case 'anthropic':
        generatedText = await generateWithAnthropic(prompt);
        break;
      case 'openrouter':
        generatedText = await generateWithOpenRouter(prompt);
        break;
      case 'gemini':
      default:
        generatedText = await generateWithGemini(prompt);
        break;
    }

    const jsonMatch = generatedText.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return {
        category: result.category || 'Other',
        tags: result.tags || []
      };
    }
  } catch (error) {
    console.error('Error categorizing tool:', error);
  }

  return { category: 'Other', tags: [] };
}

// Robustly extract a tools array from a model response. Handles: clean JSON
// arrays, markdown fences, wrapper objects ({tools:[...]}), and truncated output
// (salvages the complete objects when the array got cut off at the token limit).
function parseToolsFromResponse(responseText: string): AIGeneratedTool[] | null {
  const cleaned = responseText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  const tryParse = (s: string): unknown => {
    try {
      return JSON.parse(s);
    } catch {
      return undefined;
    }
  };

  const looksLikeTool = (o: unknown): o is AIGeneratedTool =>
    !!o && typeof o === 'object' && ('url' in o || 'name' in o);

  const normalize = (val: unknown): AIGeneratedTool[] | null => {
    if (Array.isArray(val)) {
      const tools = val.filter(looksLikeTool);
      return tools.length ? tools : null;
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      // Common wrapper keys the model sometimes uses despite instructions.
      for (const key of ['tools', 'results', 'data', 'items']) {
        if (Array.isArray(obj[key])) {
          const tools = (obj[key] as unknown[]).filter(looksLikeTool);
          if (tools.length) return tools;
        }
      }
      // A single bare tool object.
      if (looksLikeTool(obj)) return [obj];
    }
    return null;
  };

  // 1. Direct parse.
  let result = normalize(tryParse(cleaned));
  if (result) return result;

  // 2. Slice from the first [ to the last ] (strips any surrounding prose).
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start !== -1 && end > start) {
    result = normalize(tryParse(cleaned.slice(start, end + 1)));
    if (result) return result;
  }

  // 3. Salvage individual objects — recovers a truncated array by keeping every
  // complete {...} object (tool objects have no nested braces, only [] for tags).
  const objectMatches = cleaned.match(/\{[^{}]*\}/g);
  if (objectMatches) {
    const tools = objectMatches
      .map((o) => tryParse(o))
      .filter(looksLikeTool);
    if (tools.length) return tools;
  }

  return null;
}

/** Web search needs the person's own AI key (Settings). The site ships none, so for most people there is no web search. */
export async function canSearchWeb(): Promise<boolean> {
  await loadApiKeys();
  return !!(OPENAI_API_KEY || GEMINI_API_KEY || ANTHROPIC_API_KEY || OPENROUTER_API_KEY);
}

export async function searchTools(query: string, provider: AIProvider = 'gemini'): Promise<AIGeneratedTool[]> {
  // Ensure API keys are loaded before proceeding
  await loadApiKeys();

  const prompt = `You are a developer tools search engine. Find exactly 5 developer tools related to: "${query}".

Respond with ONLY a raw JSON array (no markdown, no code fences, no explanation, no extra text).
Each item in the array must be an object with:
- name: tool name (string)
- url: official URL (string, must be accurate)
- description: brief description, 20-30 words (string)
- category: one of: AI, Productivity, Design, Frontend, Backend, DevOps, Testing, Database, Analytics, Other (string)
- tags: 3-5 relevant tags (array of strings)`;

  try {
    console.log(`Searching for tools with query: "${query}" using ${provider}`);

    // Check if the selected provider is available
    const availableProviders = await getAvailableAIProviders();
    const providerExists = availableProviders.some(p => p.id === provider);

    // Use the default provider if the specified one is not available
    if (!providerExists) {
      const defaultProvider = await getDefaultProvider();
      console.log(`Selected AI provider ${provider} not available. Using ${defaultProvider} instead.`);
      provider = defaultProvider;
    }
    // Double-check that the provider we're about to use has an API key
    let hasApiKey = false;
    switch (provider) {
      case 'openai':
        hasApiKey = !!OPENAI_API_KEY;
        break;
      case 'anthropic':
        hasApiKey = !!ANTHROPIC_API_KEY;
        break;
      case 'gemini':
        hasApiKey = !!GEMINI_API_KEY;
        break;
      case 'openrouter':
        hasApiKey = !!OPENROUTER_API_KEY;
        break;
    }

    if (!hasApiKey) {
      console.log(`No API key available for ${provider}, falling back to another provider`);
      // Try each provider in order of preference
      if (OPENAI_API_KEY) {
        provider = 'openai';
      } else if (GEMINI_API_KEY) {
        provider = 'gemini';
      } else if (ANTHROPIC_API_KEY) {
        provider = 'anthropic';
      } else if (OPENROUTER_API_KEY) {
        provider = 'openrouter';
      } else {
        throw new Error('No API keys available. Please add at least one API key in Settings.');
      }
      console.log(`Falling back to ${provider} for search`);
    }

    let responseText = '';

    // Use the appropriate provider-specific function
    switch (provider) {
      case 'openai':
        responseText = await generateWithOpenAI(prompt);
        break;
      case 'anthropic':
        responseText = await generateWithAnthropic(prompt);
        break;
      case 'openrouter':
        responseText = await generateWithOpenRouter(prompt);
        break;
      case 'gemini':
      default:
        responseText = await generateWithGemini(prompt, true);
        break;
    }

    const parsed = parseToolsFromResponse(responseText);
    if (parsed) {
      return parsed;
    }

    console.error('No JSON array found in response:', responseText);
    throw new Error('No valid JSON array found in response');
  } catch (error) {
    console.error('Error searching for tools:', error);
    throw error instanceof Error
      ? error
      : new Error('Failed to search for tools. Please try again.');
  }
}

export async function generateFieldContent(
  toolName: string,
  toolUrl: string,
  field: 'description' | 'notes' | 'tags',
  existingDescription?: string,
  provider?: AIProvider
): Promise<AIFieldContent> {
  const selectedProvider = provider || await getDefaultProvider();

  let prompt = '';

  switch (field) {
    case 'description':
      prompt = `Generate a concise description (30-50 words) for this developer tool:
Name: ${toolName}
URL: ${toolUrl}
      
Return ONLY the text of the description, nothing else.`;
      break;
    case 'notes':
      prompt = `Generate helpful usage notes for this developer tool:
Name: ${toolName}
URL: ${toolUrl}
Description: ${existingDescription || 'No description available'}

Include:
- Main use cases
- Tips for getting started
- Any key limitations
- Common alternatives

Return ONLY the notes text, nothing else.`;
      break;
    case 'tags':
      prompt = `Generate 3-5 relevant tags for this developer tool:
Name: ${toolName}
URL: ${toolUrl}
Description: ${existingDescription || 'No description available'}

Return ONLY a JSON array of tags, like this: ["tag1", "tag2", "tag3"]`;
      break;
  }

  try {
    console.log(`Generating ${field} with ${selectedProvider} for ${toolName}`);
    console.log(`Using prompt: ${prompt}`);

    let generatedText = '';

    switch (selectedProvider) {
      case 'openai':
        generatedText = await generateWithOpenAI(prompt);
        break;
      case 'anthropic':
        generatedText = await generateWithAnthropic(prompt);
        break;
      case 'openrouter':
        generatedText = await generateWithOpenRouter(prompt);
        break;
      case 'gemini':
      default:
        generatedText = await generateWithGemini(prompt);
        break;
    }

    console.log(`Generated text for ${field}:`, generatedText);

    const result: AIFieldContent = {};

    switch (field) {
      case 'description':
        result.description = generatedText;
        break;
      case 'notes':
        result.notes = generatedText;
        break;
      case 'tags':
        try {
          // Try to parse as JSON array if it looks like one
          if (generatedText.startsWith('[') && generatedText.endsWith(']')) {
            const tagsArray = JSON.parse(generatedText);
            if (Array.isArray(tagsArray)) {
              result.tags = tagsArray.filter(tag => typeof tag === 'string');
              break;
            }
          }

          // Fallback: split by commas or lines if not valid JSON
          result.tags = generatedText
            .split(/[,\n]/)
            .map(tag => tag.trim().replace(/^["'\-•\s]+|["'\s]+$/g, ''))
            .filter(Boolean);
        } catch (error) {
          console.error('Error parsing tags:', error);
          // Fallback for any parsing errors
          result.tags = generatedText
            .split(/[,\n]/)
            .map(tag => tag.trim().replace(/^["'\-•\s]+|["'\s]+$/g, ''))
            .filter(Boolean);
        }
        break;
    }

    console.log(`Final result for ${field}:`, result);
    return result;
  } catch (error) {
    console.error(`Error generating ${field} with AI:`, error);
    toast({
      title: `AI Generation Failed`,
      description: `Could not generate ${field}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      variant: "destructive"
    });
    throw error instanceof Error
      ? error
      : new Error(`Failed to generate ${field}. Please try again.`);
  }
}

// Provider-specific generation functions

async function generateWithGemini(prompt: string, jsonMode = false): Promise<string> {
  // Ensure API keys are loaded
  await loadApiKeys();

  if (!GEMINI_API_KEY) {
    throw new Error('Gemini API key is missing. Please add your API key in the Settings page.');
  }

  // Models in priority order — 2.5/2.0 flash first, aliases as last-resort fallbacks
  const models = [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-2.0-flash-001',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash-lite-001',
    'gemini-flash-latest',
  ];
  let lastError: Error | null = null;

  for (const model of models) {
    try {
      console.log(`Attempting Gemini API request with model: ${model}`);

      // Build generationConfig per-model: 2.5 flash is a *thinking* model, and its
      // thinking tokens consume maxOutputTokens — leaving little/no room for the
      // actual answer (the root cause of empty/truncated "No valid JSON" responses).
      // Disable thinking on 2.5 models and give a generous output budget.
      const generationConfig: Record<string, unknown> = {
        temperature: 0.3,
        // Larger budget in JSON mode so a 5-item array never gets truncated.
        maxOutputTokens: jsonMode ? 4096 : 2048,
      };
      if (jsonMode) {
        generationConfig.responseMimeType = 'application/json';
      }
      if (model.includes('2.5')) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const requestBody = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig,
      };

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (response.ok) {
        const data = await response.json();

        if (data.candidates?.[0]?.content?.parts) {
          const parts = data.candidates[0].content.parts;
          // Thinking models return [{thought: true, text: '...'}, {text: 'actual answer'}]
          // We want only the non-thought parts (the actual response text)
          const textParts = parts
            .filter((p: { thought?: boolean; text?: string }) => !p.thought && typeof p.text === 'string')
            .map((p: { text: string }) => p.text)
            .join('');
          if (textParts) {
            console.log(`Gemini API request succeeded using model: ${model}`);
            return textParts.trim();
          }
        }

        // Empty / thinking-only response (often finishReason MAX_TOKENS) — try next model
        console.warn(`Model ${model} returned no usable text (finishReason: ${data.candidates?.[0]?.finishReason ?? 'unknown'}), trying next.`);
        lastError = new Error(`Gemini model ${model} returned an empty response.`);
        continue;
      } else {
        const errorText = await response.text();
        console.warn(`Gemini API request failed for model ${model} with status ${response.status}:`, errorText);

        // 403 always means auth failure — throw immediately, retrying won't help
        if (response.status === 403) {
          const errorJson = JSON.parse(errorText).catch?.(() => ({})) ?? {};
          throw new Error(errorJson?.error?.message || `Gemini API auth failed (403)`);
        }

        // 400 might be model-specific (e.g. unsupported param) — only throw if it's a key error
        if (response.status === 400) {
          try {
            const errorJson = JSON.parse(errorText);
            const errMsg = errorJson.error?.message || '';
            if (errMsg.toLowerCase().includes('api key') || errMsg.toLowerCase().includes('invalid key')) {
              throw new Error(errMsg);
            }
            // Model-specific 400 (unsupported param etc.) — try next model
            console.warn(`Model ${model} returned 400 (likely unsupported param), trying next.`);
            lastError = new Error(`Model ${model} error 400: ${errMsg || response.statusText}`);
            continue;
          } catch (e) {
            if (e instanceof Error && (e.message.includes('API key') || e.message.includes('invalid key'))) throw e;
            lastError = new Error(`Gemini API request failed for model ${model}: 400`);
            continue;
          }
        }

        // Special handling for 503 errors — try next model
        if (response.status === 503) {
          lastError = new Error(`Gemini API is currently unavailable (503) for model ${model}.`);
          continue;
        }

        lastError = new Error(`Gemini API request failed for model ${model}: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error(`Error generating with model ${model}:`, error);
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // If it was a fatal auth error or key check error, stop model loop
      if (error instanceof Error && (error.message.includes('key') || error.message.includes('API key') || error.message.includes('403') || error.message.includes('400'))) {
        throw error;
      }
    }
  }

  throw lastError || new Error('All Gemini model requests failed.');
}

async function generateWithOpenAI(prompt: string): Promise<string> {
  // Ensure API keys are loaded
  await loadApiKeys();

  if (!OPENAI_API_KEY) {
    throw new Error('OpenAI API key is missing. Please add your API key in the Settings page.');
  }

  const requestBody = {
    model: "gpt-4-turbo", // Using the most capable model
    messages: [
      { role: "system", content: "You are a helpful assistant that provides concise, accurate information about developer tools." },
      { role: "user", content: prompt }
    ],
    temperature: 0.3,
    max_tokens: 500
  };

  console.log('OpenAI request (without credentials):', JSON.stringify(requestBody));

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('OpenAI API error response:', errorText);
    try {
      const errorData = JSON.parse(errorText);
      console.error('Parsed OpenAI error:', errorData);
    } catch (e) {
      // Text wasn't valid JSON
    }
    throw new Error(`OpenAI API request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  if (!data.choices || !data.choices[0] || !data.choices[0].message || !data.choices[0].message.content) {
    console.error('Unexpected OpenAI API response structure:', data);
    throw new Error('Invalid response from OpenAI API');
  }

  return data.choices[0].message.content.trim();
}

async function generateWithAnthropic(prompt: string): Promise<string> {
  // Ensure API keys are loaded
  await loadApiKeys();

  if (!ANTHROPIC_API_KEY) {
    throw new Error('Anthropic API key is missing. Please add your API key in the Settings page.');
  }

  const requestBody = {
    model: "claude-3-haiku-20240307",
    messages: [
      { role: "user", content: prompt }
    ],
    max_tokens: 500,
    temperature: 0.3
  };

  console.log('Anthropic request (without credentials):', JSON.stringify(requestBody));

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Anthropic API error response:', errorText);
    try {
      const errorData = JSON.parse(errorText);
      console.error('Parsed Anthropic error:', errorData);
    } catch (e) {
      // Text wasn't valid JSON
    }
    throw new Error(`Anthropic API request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  if (!data.content || !data.content[0] || !data.content[0].text) {
    console.error('Unexpected Anthropic API response structure:', data);
    throw new Error('Invalid response from Anthropic API');
  }

  return data.content[0].text.trim();
}

async function generateWithOpenRouter(prompt: string): Promise<string> {
  // Ensure API keys are loaded
  await loadApiKeys();

  if (!OPENROUTER_API_KEY) {
    throw new Error('OpenRouter API key is missing. Please add your API key in the Settings page.');
  }

  const requestBody = {
    model: "openai/gpt-3.5-turbo", // Default cheap model, user can change this if we add model selection
    messages: [
      { role: "user", content: prompt }
    ],
    temperature: 0.3,
    max_tokens: 1000
  };

  console.log('OpenRouter request (without credentials):', JSON.stringify(requestBody));

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
      'HTTP-Referer': window.location.origin, // Required by OpenRouter
      'X-Title': 'DevTools' // Required by OpenRouter
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('OpenRouter API error response:', errorText);
    try {
      const errorData = JSON.parse(errorText);
      console.error('Parsed OpenRouter error:', errorData);
    } catch (e) {
      // Text wasn't valid JSON
    }
    throw new Error(`OpenRouter API request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  if (!data.choices || !data.choices[0] || !data.choices[0].message || !data.choices[0].message.content) {
    console.error('Unexpected OpenRouter API response structure:', data);
    throw new Error('Invalid response from OpenRouter API');
  }

  return data.choices[0].message.content.trim();
}
