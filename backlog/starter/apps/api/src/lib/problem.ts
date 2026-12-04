// Erreurs au format RFC 9457 (application/problem+json), identiques pour l'UI, les partenaires et l'IA.
export class Problem extends Error {
  constructor(
    public status: number,
    public type: string,          // ex. 'forbidden', 'overlap', 'needs-approval'
    public title: string,
    public detail?: string,
    public extra: Record<string, unknown> = {},
  ) { super(title); }

  toJSON() {
    return { type: `https://docs.vela.example/errors/${this.type}`, title: this.title,
             status: this.status, detail: this.detail, ...this.extra };
  }
}
