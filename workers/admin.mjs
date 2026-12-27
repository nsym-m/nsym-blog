// Standalone editor deployment. It has its own Access application and no public assets.
import { handleEditor } from '../editor/worker.mjs'

export function admin(request, env, resolveKeys, send) {
  return handleEditor(request, env, 'https://admin.nsym.dev', resolveKeys, send)
}

export default { fetch: (request, env) => admin(request, env) }
