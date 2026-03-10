const Notification = require('../models/Notification');
const Subscription = require('../models/Subscription');
const { getChannel } = require('../config/rabbitmq');
const sseManager = require('../utils/sse');

exports.createNotification = async (req, res) => {
  const { userId, message, scheduleAt } = req.body;

  if (!userId || !message) {
    return res.status(400).json({ error: 'userId and message are required' });
  }

  try {
    let status = 'pending';
    let isScheduled = false;

    if (scheduleAt && new Date(scheduleAt) > new Date()) {
      isScheduled = true;
    } else {
      status = 'processing';
    }

    const notification = new Notification({
      userId,
      message,
      scheduleAt: isScheduled ? new Date(scheduleAt) : null,
      status
    });

    await notification.save();

    if (!isScheduled) {
      // Push to RabbitMQ for immediate processing
      const channel = getChannel();
      if (channel) {
        channel.sendToQueue('notification_queue', Buffer.from(JSON.stringify({
          notificationId: notification._id,
          userId,
          message,
          retryCount: 0
        })), { persistent: true });
      }
    }

    res.status(201).json({
      success: true,
      message: isScheduled ? 'Notification scheduled' : 'Notification queued for processing',
      data: notification
    });
  } catch (err) {
    console.error('Error creating notification:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

exports.streamNotifications = (req, res) => {
  const { userId } = req.query;

  if (!userId) {
    return res.status(400).json({ error: 'userId is required for stream' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Add client to SSE Manager
  sseManager.addClient(userId, res);
};

// Also an endpoint to subscribe via Web Push
exports.subscribe = async (req, res) => {
  const { userId, subscription } = req.body;
  if (!userId || !subscription) {
    return res.status(400).json({ error: 'userId and subscription object are required' });
  }
  
  try {
    const existing = await Subscription.findOne({ userId });
    if (existing) {
      existing.endpoint = subscription.endpoint;
      existing.keys = subscription.keys;
      await existing.save();
    } else {
      await Subscription.create({ userId, ...subscription });
    }
    res.status(201).json({ success: true, message: 'Subscribed successfully' });
  } catch(err) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
}
