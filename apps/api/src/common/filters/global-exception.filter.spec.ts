import { ArgumentsHost, HttpStatus, Logger } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';

/* global jest */
describe('GlobalExceptionFilter', () => {
  it('logs unexpected exceptions while returning the generic response', () => {
    const error = new Error('database connection failed');
    const logger = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const host = {
      switchToHttp: () => ({ getResponse: () => response }),
    } as unknown as ArgumentsHost;

    new GlobalExceptionFilter().catch(error, host);

    expect(logger).toHaveBeenCalledWith(error.stack);
    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
    logger.mockRestore();
  });
});
