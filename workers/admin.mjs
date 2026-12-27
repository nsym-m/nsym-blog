// Standalone editor deployment. Access also protects the old /write entry point.
import { handleEditor } from '../editor/worker.mjs'

export function admin(request, env, resolveKeys, send) {
  return handleEditor(request, env, 'https://admin.nsym.dev', resolveKeys, send)
}

export default { fetch: (request, env) => admin(request, env) }
