import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { STATUS_CODES } from 'node:http';
import { ApiError, InMemoryTaskRepository, parseFilter, TaskService } from './domain.js';

export function createApp(service = new TaskService(new InMemoryTaskRepository())) {
  const app = express();
  app.disable('x-powered-by');
  app.set('query parser', 'simple');
  app.use(express.json({ limit: '16kb' }));
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.get('/api/tasks', (req, res) => {
    res.json({ tasks: service.list(parseFilter(req.query)) });
  });
  app.get('/api/tasks/:id', (req, res) => {
    res.json({ task: service.get(req.params.id) });
  });
  app.post('/api/tasks', (req, res) => {
    res.status(201).json({ task: service.create(req.body) });
  });
  app.patch('/api/tasks/:id', (req, res) => {
    res.json({ task: service.update(req.params.id, req.body) });
  });
  app.delete('/api/tasks/:id', (req, res) => {
    service.delete(req.params.id);
    res.status(204).end();
  });
  app.use((_req, _res, next) => next(new ApiError(404, 'Resource not found.')));
  const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const parserError =
      typeof error === 'object' &&
      error !== null &&
      'status' in error &&
      typeof error.status === 'number' &&
      error.status >= 400 &&
      error.status < 500;
    const status = error instanceof ApiError ? error.status : parserError ? 400 : 500;
    const detail =
      error instanceof ApiError
        ? error.message
        : parserError
          ? 'Invalid request body.'
          : 'Unexpected server error.';
    res
      .status(status)
      .type('application/problem+json')
      .json({
        type: 'about:blank',
        title: STATUS_CODES[status],
        status,
        detail,
        ...(error instanceof ApiError && error.errors ? { errors: error.errors } : {}),
      });
  };
  app.use(handleError);
  return app;
}
