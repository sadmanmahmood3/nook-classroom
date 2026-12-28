// Front door of the site: class requests go to the server code, everything else is a file from /public.
import { onRequestPost } from './functions/api/class.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/class') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      return onRequestPost({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
