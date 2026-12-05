// Errors in RFC 9457 format (application/problem+json), the same for the UI, partners and the AI.
export class Problem extends Error {
  constructor(
    public status: number,
    public type: string,          // e.g. 'forbidden', 'overlap', 'needs-approval'
    public title: string,
    public detail?: string,
    public extra: Record<string, unknown> = {},
  ) { super(title); }

  toJSON() {
    return { type: `https://docs.orla.example/errors/${this.type}`, title: this.title,
             status: this.status, detail: this.detail, ...this.extra };
  }
}
