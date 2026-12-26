process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.REDIS_ENABLED = 'false';
process.env.KAFKA_ENABLED = 'false';
process.env.SCHEDULER_ENABLED = 'false';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-min-32-chars!!';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-min-32-chars!';
process.env.BCRYPT_SALT_ROUNDS = '4';
