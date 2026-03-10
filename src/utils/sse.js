const { EventEmitter } = require('events');

class SSEManager extends EventEmitter {
  constructor() {
    super();
    this.clients = new Map(); // userId -> Res object array
  }

  addClient(userId, res) {
    if (!this.clients.has(userId)) {
      this.clients.set(userId, []);
    }
    this.clients.get(userId).push(res);

    // Keep-alive heartbeat
    const interval = setInterval(() => {
      res.write(':\n\n'); // SSE comment to keep connection alive
    }, 15000);

    // Handle client disconnect
    res.on('close', () => {
      clearInterval(interval);
      this.removeClient(userId, res);
    });
  }

  removeClient(userId, res) {
    const userClients = this.clients.get(userId) || [];
    const newClients = userClients.filter(clientRes => clientRes !== res);
    
    if (newClients.length === 0) {
      this.clients.delete(userId);
    } else {
      this.clients.set(userId, newClients);
    }
  }

  sendToUser(userId, data) {
    const clients = this.clients.get(userId) || [];
    clients.forEach(clientRes => {
      clientRes.write(`data: ${JSON.stringify(data)}\n\n`);
    });
  }
}

const sseManager = new SSEManager();
module.exports = sseManager;
