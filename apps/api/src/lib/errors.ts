// A small error class so services can say "this failed with HTTP status X".
// `fields` puts a message under a form input; `extra` adds more data to the JSON (e.g. schedule conflicts).
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string> = {},
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
