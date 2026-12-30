// Substitui o módulo "cloudflare:workers" quando o jogo roda no seu computador (sem a Cloudflare).
export class DurableObject {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
}
