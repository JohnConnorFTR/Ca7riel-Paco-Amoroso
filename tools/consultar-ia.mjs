/**
 * LUMEN — consulta a otros modelos (ChatGPT, Gemini, Grok) desde la terminal.
 *
 * Uso:
 *   1. Creá un archivo .env en la raíz del proyecto con las claves que tengas:
 *        OPENROUTER_API_KEY=...   (una sola clave para GPT, Gemini y Grok)
 *        OPENAI_API_KEY=...       (opcional, directo)
 *        GEMINI_API_KEY=...       (opcional, gratis en Google AI Studio)
 *        XAI_API_KEY=...          (opcional, directo)
 *   2. Ejecutá:
 *        node --env-file=.env tools/consultar-ia.mjs
 *        node --env-file=.env tools/consultar-ia.mjs --roles concepto,historia
 *        node --env-file=.env tools/consultar-ia.mjs --dry   (solo muestra el plan)
 *
 * Las respuestas quedan en respuestas-ia/ y después se integran al juego.
 */
import { writeFileSync, mkdirSync } from 'node:fs';

const CONTEXTO = `Proyecto: LUMEN, juego de plataformas y acción en 2D, HTML5 + JavaScript puro, resolución interna 480x270, tiles de 16 px, arte pixel-art generado por código en Canvas 2D, música y efectos sintetizados en vivo con WebAudio (sin archivos externos).
Estado: motor, 5 zonas, enemigos, jefe final de 3 fases, menús, pausa, opciones, guardado, créditos y final ya funcionan. Buscamos opiniones para mejorar, no para empezar de cero.
Controles: A/D mover, ESPACIO saltar (doble salto y impulso se desbloquean), X atacar, MAYÚS impulso, ESC pausa.
Protagonista: Luz, lleva la última chispa del Sol apagado en un farol.
Zonas: Bosque de Ceniza, Ruinas Sumergidas, Cañón de Obsidiana, Cielo Roto, Corazón del Apagón.
Antagonista: el Devorador de Días.`;

const ROLES = {
  concepto: `${CONTEXTO}

Actuá como director creativo. Dame:
1) los 3 riesgos de diseño más grandes de esta premisa,
2) una propuesta concreta que mejore el bucle central sin agregar pantallas nuevas,
3) qué recortarías para que el juego se sienta terminado en vez de largo.
Respondé en español, máximo 250 palabras, en lista. Nada de introducción.`,
  historia: `${CONTEXTO}

Actuá como guionista. Dame:
1) el costo personal del viaje (qué pierde Luz al encender el último farol),
2) 5 textos cortos, uno entre zona y zona, que cuenten un giro real,
3) 3 líneas del jefe (fase 1, fase 2 y fase 3),
4) un final de 8 líneas que cierre el tema.
Respondé en español, máximo 300 palabras, en lista. No inventes personajes nuevos.`,
  mecanicas: `${CONTEXTO}

Valores actuales (60 fps): correr 2,7 px/frame; salto -8,6 con gravedad 0,58 al subir y 0,92 al caer; coyote 5 frames; buffer de salto 6; doble salto -7,0; ataque de 12 frames, caja 26x18, 2 de daño; impulso 8 px/frame durante 9 frames cada 26; enemigos de 2, 2 y 3 de vida; jefe de 24 de vida en 3 fases; monedas de luz y faroles de control.

Actuá como diseñador de sistemas. Dame:
1) los 5 ajustes numéricos más urgentes, con el valor exacto que pondrías,
2) una tabla de dificultad por zona (enemigos, huecos, pinchos),
3) qué desbloqueo va en cada zona y por qué en ese orden.
Respondé en español, máximo 250 palabras, en lista.`,
  arte: `${CONTEXTO}

Actuá como director de arte de pixel-art. El héroe mide 20-24 px, con capucha y farol ámbar. Enemigos: caminante encapuchado, polilla, ojo flotante, jefe con núcleo naranja. Fondos de 3 capas en azul nocturno.

Dame:
1) 5 correcciones de silueta y lectura para personajes de 20 px,
2) reglas de paleta y contraste entre personaje y fondo,
3) cómo animar el farol con retardo para dar sensación de calidad,
4) 2 detalles ambientales por zona que no requieran arte nuevo.
Respondé en español, máximo 250 palabras, en lista.`,
  audio: `${CONTEXTO}

Actuá como director de audio. La música se sintetiza en vivo: 6 pistas (menú, 5 zonas, jefe) más victoria y derrota, y unos 20 efectos. Hay buses separados de música y efectos, volumen y silencio.

Dame:
1) mezcla recomendada por bus y por tipo de efecto,
2) 5 reglas de cuándo bajar la música o callarla,
3) 3 efectos que faltan y cómo sintetizarlos con osciladores y ruido,
4) un truco para que el jefe suene distinto sin otra pista.
Respondé en español, máximo 250 palabras, en lista.`,
  qa: `${CONTEXTO}

Actuá como QA. Riesgos: huecos de 3 a 5 tiles, pinchos de 1 tile, enemigos que disparan, jefe con salto y proyectiles, guardado en localStorage, pausa con volúmenes, muerte con reaparición en el último farol.

Dame:
1) 10 casos de prueba de recorrido completo, ordenados,
2) los 5 bugs más probables en este tipo de juego,
3) qué debe probar alguien en los primeros 60 segundos para saber que el juego está terminado.
Respondé en español, máximo 250 palabras, en lista.`
};

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const rolesArg = args.find((a) => a.startsWith('--roles='));
const roles = rolesArg ? rolesArg.split('=')[1].split(',').map((s) => s.trim()) : ['concepto', 'historia', 'mecanicas'];
const outDir = 'respuestas-ia';

function slug(s) {
  return s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
}

async function post(url, headers, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 180000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, headers),
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
    const text = await res.text();
    if (!res.ok) throw new Error(res.status + ' ' + text.slice(0, 300));
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function askOpenAICompatible(url, key, model, prompt, extraHeaders) {
  const data = await post(url, Object.assign({ Authorization: 'Bearer ' + key }, extraHeaders || {}), {
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.8,
    max_tokens: 1200
  });
  return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || JSON.stringify(data).slice(0, 500);
}

async function askGemini(key, model, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const data = await post(url, {}, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.8, maxOutputTokens: 1200 }
  });
  const cand = data.candidates && data.candidates[0];
  const parts = cand && cand.content && cand.content.parts;
  return (parts && parts.map((p) => p.text || '').join('\n')) || JSON.stringify(data).slice(0, 500);
}

async function openRouterFreeCount(key) {
  try {
    const res = await fetch('https://openrouter.ai/api/v1/models');
    const data = await res.json();
    return data.data || [];
  } catch (e) { return []; }
}

async function main() {
  if (!roles.every((r) => ROLES[r])) {
    console.error('Rol desconocido. Usá: ' + Object.keys(ROLES).join(', '));
    process.exit(1);
  }
  const tasks = [];
  const env = process.env;

  if (env.OPENAI_API_KEY) {
    tasks.push({ name: 'ChatGPT (OpenAI)', run: (p) => askOpenAICompatible('https://api.openai.com/v1/chat/completions', env.OPENAI_API_KEY, env.OPENAI_MODEL || 'gpt-4o-mini', p) });
  }
  if (env.GEMINI_API_KEY) {
    tasks.push({ name: 'Gemini (Google)', run: (p) => askGemini(env.GEMINI_API_KEY, env.GEMINI_MODEL || 'gemini-2.0-flash', p) });
  }
  if (env.XAI_API_KEY) {
    tasks.push({ name: 'Grok (xAI)', run: (p) => askOpenAICompatible('https://api.x.ai/v1/chat/completions', env.XAI_API_KEY, env.XAI_MODEL || 'grok-2-latest', p) });
  }
  if (env.OPENROUTER_API_KEY) {
    // una clave, tres familias: elegimos el primer modelo disponible de cada familia
    const models = await openRouterFreeCount(env.OPENROUTER_API_KEY);
    const families = { 'openai/': 'ChatGPT (vía OpenRouter)', 'google/': 'Gemini (vía OpenRouter)', 'x-ai/': 'Grok (vía OpenRouter)' };
    Object.keys(families).forEach((prefix) => {
      const found = models.find((m) => m.id && m.id.startsWith(prefix));
      if (!found) return;
      tasks.push({
        name: families[prefix] + ' [' + found.id + ']',
        run: (p) => askOpenAICompatible('https://openrouter.ai/api/v1/chat/completions', env.OPENROUTER_API_KEY, found.id, p, { 'HTTP-Referer': 'http://localhost', 'X-Title': 'LUMEN' })
      });
    });
  }

  if (!tasks.length) {
    console.log('\nNo hay ninguna clave configurada.\n');
    console.log('Creá un archivo .env en la raíz del proyecto con una o más de estas líneas:');
    console.log('  OPENROUTER_API_KEY=...   (una sola clave para GPT, Gemini y Grok)');
    console.log('  OPENAI_API_KEY=...');
    console.log('  GEMINI_API_KEY=...       (gratis en Google AI Studio)');
    console.log('  XAI_API_KEY=...');
    console.log('\nDespués:  node --env-file=.env tools/consultar-ia.mjs\n');
    process.exit(0);
  }

  console.log('\nModelos a consultar:');
  tasks.forEach((t) => console.log('  · ' + t.name));
  console.log('Roles: ' + roles.join(', ') + '\n');
  if (dry) { console.log('(--dry: no se envió nada)'); return; }

  mkdirSync(outDir, { recursive: true });
  for (const task of tasks) {
    for (const role of roles) {
      const file = `${outDir}/${slug(task.name)}-${role}.md`;
      try {
        process.stdout.write('consultando ' + task.name + ' / ' + role + ' ... ');
        const answer = await task.run(ROLES[role]);
        writeFileSync(file, `# ${task.name} — ${role}\n\n## Consigna\n\n${ROLES[role]}\n\n## Respuesta\n\n${answer}\n`, 'utf8');
        console.log('ok');
      } catch (e) {
        console.log('error: ' + e.message);
      }
      await new Promise((r) => setTimeout(r, 800));
    }
  }
  console.log('\nListo. Respuestas en ' + outDir + '/');
}

main().catch((e) => { console.error(e); process.exit(1); });
