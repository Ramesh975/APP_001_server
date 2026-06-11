const { Server } = require('socket.io');

let io;

const initSocket = (server, clientUrls) => {
  io = new Server(server, {
    cors: {
      origin: clientUrls,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    // Join room for real-time notification dispatching
    socket.on('join', (userId) => {
      if (userId) {
        socket.join(`user_${userId}`);
        console.log(`🔌 Socket ${socket.id} joined room user_${userId}`);
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  return io;
};

const sendNotificationToUser = (userId, notification) => {
  if (io) {
    io.to(`user_${userId}`).emit('new_notification', notification);
    console.log(`🔔 Emitted new_notification to room user_${userId}`);
  } else {
    console.warn('⚠️ Cannot send socket notification: socket server not initialized.');
  }
};

const broadcastNotification = (event, data) => {
  if (io) {
    io.emit(event, data);
    console.log(`📢 Broadcasted event "${event}" to all connected clients`);
  } else {
    console.warn(`⚠️ Cannot broadcast socket event "${event}": socket server not initialized.`);
  }
};

module.exports = {
  initSocket,
  getIO,
  sendNotificationToUser,
  broadcastNotification,
};
