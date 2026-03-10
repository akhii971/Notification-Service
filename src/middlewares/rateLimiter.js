const getRedisClient = require('../config/redis');

const rateLimiter = async (req, res, next) => {
  const { userId } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'userId is required for rate limiting' });
  }

  const currentWindow = Math.floor(Date.now() / 60000); // Current minute
  const key = `rate_limit:${userId}:${currentWindow}`;

  try {
    const redisClient = getRedisClient();
    const requests = await redisClient.incr(key);
    
    // Set expiry for the key on first increment
    if (requests === 1) {
      await redisClient.expire(key, 60); 
    }

    if (requests > 5) {
      return res.status(429).json({ error: 'Too Many Requests: Maximum 5 notifications per minute.' });
    }

    next();
  } catch (error) {
    console.error('Rate Limiter Error:', error);
    next(error); // Proceed on Redis failure or handle as error depending on strictness
  }
};

module.exports = rateLimiter;
