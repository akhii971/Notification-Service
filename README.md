# Notification Service

A robust Notification Service built with Node.js that supports instant notifications, scheduled notifications, and real-time updates via Server-Sent Events (SSE). It integrates Rate Limiting, a RabbitMQ message broker for reliability, and a retry & Dead-Letter Queue (DLQ) mechanism.

## Features Built
- **API Endpoints**: 
  - `POST /api/notifications` (Submit an instant or scheduled notification)
  - `GET /api/notifications/stream` (Subscribe to SSE for real-time completion updates)
  - `POST /api/subscribe` (Save user Web Push subscriptions)
- **Rate Limiting**: Uses Redis (`ioredis`) sliding window to strict-limit users to exactly **5 requests per minute**.
- **Asynchronous Processing**: Uses RabbitMQ (`amqplib`) with a `notification_queue`.
- **Worker & Web Push**: A background worker consumes the queue and relies on `web-push` to dispatch payloads to browsers.
- **Retry Logic & DLQ**: If sending fails (e.g. invalid endpoint), the worker retries the job up to 3 times. On the 3rd failure, jobs are permanently moved to a Dead-Letter Queue (`notification_dlq`).
- **Scheduled Notifications**: Integrates `node-cron` scanning MongoDB for delayed notifications (`scheduleAt`) every minute and pushing valid items into RabbitMQ.

## Architecture

1. **Framework**: Node.js + Express.js
2. **Database (MongoDB)**: Stores `Notification` states (`pending`, `processing`, `completed`, `failed`) and `Subscription` keys.
3. **Queue (RabbitMQ)**: Guarantees at-least-once processing via message acknowledgments.
4. **Cache/Limiter (Redis)**: Ensures atomic tracking of fast-paced API requests to prevent abuse.

## Setup Instructions

This project is pre-configured to point to managed cloud environments (MongoDB Atlas, Upstash Redis, CloudAMQP). You **do not** need to install databases locally.

1. Unzip the project folder.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the application:
   ```bash
   node src/index.js
   ```

*The server will start on port 5000: `http://localhost:5000`*

## Postman Testing Guide

### 1. Test Instanst Notifications & SSE Real-Time Stream
1. First, open the stream by creating a `GET` request in Postman:
   `http://localhost:5000/api/notifications/stream?userId=akhilesh`
   *(Click "Send and Download" if required to keep connection open)*
2. In a New Tab, trigger a `POST` request to `http://localhost:5000/api/notifications`
   ```json
   {
     "userId": "akhilesh",
     "message": "Testing instant notification!"
   }
   ```
3. Look back at the first Tab; the Stream will instantly reflect the `notification_processed` event.

### 2. Test Scheduled Notifications
1. Create a `POST` request to `http://localhost:5000/api/notifications`
2. Provide a future `scheduleAt` ISO string:
   ```json
   {
     "userId": "akhilesh",
     "message": "This is a future notification",
     "scheduleAt": "2026-03-10T17:30:00Z" 
   }
   ```
3. The cron-job runs every 1 minute. Watch the server logs trigger it exactly at the scheduled time!

### 3. Test Rate Limiting
1. Rapidly submit exactly 6 `POST` requests to `/api/notifications` under the same `userId` within 60 seconds.
2. The 6th request will be blocked, returning an HTTP `429 Too Many Requests` status code. 

**Submitted By:** Akhilesh KV
