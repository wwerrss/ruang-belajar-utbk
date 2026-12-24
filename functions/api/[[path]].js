import worker from '../../workers/src/index.js';

export function onRequest(context) {
  return worker.fetch(context.request, context.env, {
    waitUntil: (promise) => context.waitUntil(promise)
  });
}
