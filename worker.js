// Front door of the site: class requests go to the server code, everything else is a file from /public.
import { DurableObject } from 'cloudflare:workers';
import { onRequestPost } from './functions/api/class.js';

// One storage box per class. Cloudflare keeps it, even when nobody is in the class.
export class ClassStore extends DurableObject {
  async read(parts) {
    const found = await this.ctx.storage.get(parts);
    return Object.fromEntries(found);
  }
  async write(part, value) {
    if (value === null) await this.ctx.storage.delete(part);
    else await this.ctx.storage.put(part, value);
    await this.ctx.storage.setAlarm(Date.now() + 180 * 86400e3); // clean up classes unused for 6 months
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/class') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      return onRequestPost({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
