require('dotenv').config();

const express = require('express');
const cors = require('cors');

const connectDB = require('./config/db');
const { connectRabbitMQ } = require('./config/rabbitmq');
const { startWorker } = require('./services/worker');
const { startScheduler } = require('./services/scheduler');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/api', notificationRoutes);

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

const startServer = async () => {
  try {
    // 1. Connect MongoDB
    await connectDB();
    
    // 2. Connect RabbitMQ
    await connectRabbitMQ();
    
    // 3. Start Background Worker
    await startWorker();
    
    // 4. Start Scheduler
    startScheduler();

    app.listen(PORT, () => {
      console.log(`Notification Service running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

startServer();
