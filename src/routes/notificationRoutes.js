const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const rateLimiter = require('../middlewares/rateLimiter');

router.post('/notifications', rateLimiter, notificationController.createNotification);
router.get('/notifications/stream', notificationController.streamNotifications);
router.post('/subscribe', notificationController.subscribe);

module.exports = router;
