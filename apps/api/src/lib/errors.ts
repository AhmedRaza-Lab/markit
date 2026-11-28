// A small error class so services can say "this failed with HTTP status X".
// The error middleware turns it into a JSON response.
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
