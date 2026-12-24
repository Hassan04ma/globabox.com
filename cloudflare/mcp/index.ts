/** Point d'entrée du connecteur ChatGPT. Retourne null pour toute autre adresse : le reste du site n'est pas concerné. */
import { json, type McpEnv } from './common';
import { handleOAuth } from './oauth';
import { handlePreview } from './previewPage';
import { handleMcp } from './server';

const isMcpPath = (p: string) => p === '/mcp' || p.startsWith('/.well-known/oauth-') || p.startsWith('/api/oauth/') || p.startsWith('/api/mcp/');
export async function handleMcpRoutes(request: Request, env: McpEnv, url: URL): Promise<Response | null> {
  if (!isMcpPath(url.pathname)) return null;
  try {
    const r = url.pathname === '/mcp' ? await handleMcp(request, env, url) : await handleOAuth(request, env, url) || await handlePreview(request, env, url);
    return r || json({ error: 'not_found' }, 404);
  } catch (e) {
    console.error('[GLOBABOX] MCP request failed', e);
    return json({ error: 'temporarily_unavailable' }, 503);
  }
}
