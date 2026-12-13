// CLAVES DE PRUEBA del dueño (repositorio PRIVADO). Las variables de entorno de Vercel tienen prioridad.
// Antes de hacer público el repo: borra este archivo, rota las claves y usa solo variables de entorno.
export const SECRETS = {
  LLM: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash', key: 'AQ.Ab8RN6JboornxFyV1UrR9vZReqCkqOpEoUDSiaZ77Jb3jEVitw', maxTokens: 6000 },
  LLM2: { base: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', key: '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', maxTokens: 3000 },
  LLM3: { base: 'https://api.mistral.ai/v1', model: 'mistral-small-latest', key: 'mstrl_kWAKHdg6N2LVGxAGqOJrfXSzmhSLDVvu_1QAWn4', maxTokens: 3000 },
  LLM4: { base: 'https://api.cohere.ai/compatibility/v1', model: 'command-r-08-2024', key: '6sRQiXoKQWDWrsvdj0zvaOfTVyPVC11Q5wu51knk', maxTokens: 3000 },
};
