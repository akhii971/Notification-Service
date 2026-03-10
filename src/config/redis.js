const Redis = require('ioredis');

let redisClient = null;

const getRedisClient = () => {
  if (!redisClient) {
    const redisOptions = process.env.REDIS_URL ? process.env.REDIS_URL : {
      host: 'localhost',
      port: 6379,
    };

    redisClient = new Redis(redisOptions);

    redisClient.on('connect', () => {
      console.log('Redis Connected');
    });

    redisClient.on('error', (err) => {
      console.error('Redis Connection Error:', err);
    });
  }
  return redisClient;
};

module.exports = getRedisClient;
