const cron = require('node-cron');
const Notification = require('../models/Notification');
const { getChannel } = require('../config/rabbitmq');

const startScheduler = () => {
  // Run every minute
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      
      // Find pending scheduled notifications whose time has arrived
      const notifications = await Notification.find({
        status: 'pending',
        scheduleAt: { $lte: now }
      });

      if (notifications.length > 0) {
        console.log(`Found ${notifications.length} scheduled notifications to process.`);
        
        const channel = getChannel();
        if (!channel) return;

        for (const notification of notifications) {
          // Update status to prevent duplicate picking
          notification.status = 'processing';
          await notification.save();

          // Push to RabbitMQ
          channel.sendToQueue('notification_queue', Buffer.from(JSON.stringify({
            notificationId: notification._id,
            userId: notification.userId,
            message: notification.message,
            retryCount: 0
          })), { persistent: true });
        }
      }
    } catch (error) {
      console.error('Error in cron scheduler:', error);
    }
  });
  
  console.log('Scheduler started. Checking for scheduled notifications every minute.');
};

module.exports = { startScheduler };
