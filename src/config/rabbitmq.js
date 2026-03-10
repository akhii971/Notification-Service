const amqp = require('amqplib');

let channel;
let connection;

const connectRabbitMQ = async () => {
  try {
    const amqpServer = process.env.RABBITMQ_URL || 'amqp://localhost';
    connection = await amqp.connect(amqpServer);
    channel = await connection.createChannel();

    // Assert main queue
    await channel.assertQueue('notification_queue', {
      durable: true
    });

    // Assert DLQ
    await channel.assertQueue('notification_dlq', {
      durable: true
    });

    console.log('RabbitMQ Connected');
    return channel;
  } catch (err) {
    console.error('RabbitMQ Connection Error:', err);
    process.exit(1);
  }
};

const getChannel = () => channel;

module.exports = { connectRabbitMQ, getChannel };
