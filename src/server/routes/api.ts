import { Hono } from 'hono';
import { redis, reddit, context } from '@devvit/web/server';
import type { DecrementResponse, IncrementResponse, InitResponse } from '../../shared/api';

type ErrorResponse = { status: 'error'; message: string };

export const api = new Hono();

// 1. Properly defined Save Route (Now at the top level)
api.post('/save', async (c) => {
  const { score, level } = await c.req.json();
  const username = await reddit.getCurrentUsername();

  if (!username) return c.json({ success: false }, 401);

  // Storing as a JSON string in Redis
  await redis.set(`player_stats:${username}`, JSON.stringify({ score, level }));
  return c.json({ success: true });
});

// 2. Properly defined Init Route
api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'postId missing' }, 400);
  }

  try {
    const [count, username] = await Promise.all([
      redis.get('count'),
      reddit.getCurrentUsername(),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId: postId,
      count: count ? parseInt(count) : 0,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Init failed' }, 500);
  }
});

// 3. Increment/Decrement routes...
api.post('/increment', async (c) => {
  const count = await redis.incrBy('count', 1);
  return c.json<IncrementResponse>({ count, postId: context.postId!, type: 'increment' });
});

api.post('/decrement', async (c) => {
  const count = await redis.incrBy('count', -1);
  return c.json<DecrementResponse>({ count, postId: context.postId!, type: 'decrement' });
});


api.get('/load', async (c) => {
  const username = await reddit.getCurrentUsername();
  if (!username) return c.json({ score: 0, level: 1 });

  const data = await redis.get(`player_stats:${username}`);
  // If data exists, parse it; otherwise return default
  return c.json(data ? JSON.parse(data) : { score: 0, level: 1 });
});