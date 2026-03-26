export class StopRequestedError extends Error {
  constructor(message = 'Stop requested by admin') {
    super(message);
    this.name = 'StopRequestedError';
  }
}
