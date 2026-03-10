const { getChannel } = require('../config/rabbitmq');
const Notification = require('../models/Notification');
const Subscription = require('../models/Subscription');
const webpush = require('../config/webpush');
const sseManager = require('../utils/sse');

const startWorker = async () => {
  const channel = getChannel();
  if (!channel) {
    console.error('RabbitMQ channel not available for worker');
    return;
  }

  console.log('Worker is listening for messages on notification_queue...');

  channel.consume('notification_queue', async (msg) => {
    if (msg !== null) {
      const data = JSON.parse(msg.content.toString());
      const { notificationId, userId, message, retryCount = 0 } = data;

      try {
        const subscriptionDoc = await Subscription.findOne({ userId });

        if (!subscriptionDoc) {
          throw new Error('User subscription not found');
        }

        const payload = JSON.stringify({
          title: 'New Notification',
          message: message,
          timestamp: new Date()
        });

        // Send via Web Push
        await webpush.sendNotification(
          {
            endpoint: subscriptionDoc.endpoint,
            keys: subscriptionDoc.keys
          },
          payload
        );

        // Update DB
        const notification = await Notification.findByIdAndUpdate(
          notificationId,
          { status: 'completed', updatedAt: new Date() },
          { new: true }
        );

        // Emit SSE
        sseManager.sendToUser(userId, {
          event: 'notification_processed',
          notification
        });

        // Acknowledge the message
        channel.ack(msg);
        console.log(`Notification ${notificationId} sent successfully`);
      } catch (error) {
        console.error(`Error processing notification ${notificationId}:`, error.message);
        
        const nextRetryCount = retryCount + 1;
        
        if (nextRetryCount <= 3) {
          console.log(`Retrying notification ${notificationId} (Retry ${nextRetryCount}/3)`);
          
          // Re-publish to the main queue
          channel.sendToQueue('notification_queue', Buffer.from(JSON.stringify({
            ...data,
            retryCount: nextRetryCount
          })), { persistent: true });
          
          // Update DB
          await Notification.findByIdAndUpdate(notificationId, { retries: nextRetryCount });
        } else {
          console.log(`Notification ${notificationId} failed after 3 retries. Moving to DLQ.`);
          
          // Publish to Dead Letter Queue
          channel.sendToQueue('notification_dlq', Buffer.from(JSON.stringify({
            ...data,
            error: error.message,
            failedAt: new Date()
          })), { persistent: true });
          
          // Update DB status to failed
          await Notification.findByIdAndUpdate(notificationId, { status: 'failed', updatedAt: new Date() });
        }
        
        // Always ack the original message to remove it from the current queue
        channel.ack(msg);
      }
    }
  });
};

module.exports = { startWorker };
