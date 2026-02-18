const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const os = require('os');

// Get system hostname
const HOSTNAME = os.hostname();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// API to get hostname
app.get('/api/hostname', (req, res) => {
  res.json({ hostname: HOSTNAME });
});

// Store connected peers on the LAN: { socketId: { id, name, userAgent, lastSeen } }
const peers = new Map();

// Store messages persistently: [{ id, sender, senderName, text, timestamp }]
// Max 100 messages, auto-expire after 24 hours
const messages = [];
const MAX_MESSAGES = 100;
const MESSAGE_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours

// Store shared files: { fileId: { senderName, filename, mimeType, data, timestamp } }
const sharedFiles = new Map();
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB
const FILE_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours

// Get server IP for display
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// Clean up expired messages
function cleanupExpiredMessages() {
  const now = Date.now();
  const validMessages = messages.filter(m => now - m.timestamp < MESSAGE_EXPIRY);
  messages.length = 0;
  messages.push(...validMessages);
}

// Clean up expired files
function cleanupExpiredFiles() {
  const now = Date.now();
  for (const [fileId, fileData] of sharedFiles.entries()) {
    if (now - fileData.timestamp > FILE_EXPIRY) {
      sharedFiles.delete(fileId);
    }
  }
}

// Periodic cleanup
setInterval(() => {
  cleanupExpiredMessages();
  cleanupExpiredFiles();
}, 60 * 60 * 1000); // Every hour

io.on('connection', (socket) => {
  console.log('Device connected:', socket.id);
  
  // Send existing messages to new user
  socket.emit('messages-list', messages);
  
  // Send existing files
  const filesList = Array.from(sharedFiles.entries()).map(([id, data]) => ({
    id,
    senderName: data.senderName,
    filename: data.filename,
    mimeType: data.mimeType,
    size: data.data.length,
    timestamp: data.timestamp
  }));
  socket.emit('files-list', filesList);
  
  // Join the single LAN "room"
  socket.on('join', ({ name }) => {
    const peerName = name || `Device ${Math.floor(Math.random() * 1000)}`;
    
    const peer = {
      id: socket.id,
      name: peerName,
      userAgent: socket.handshake.headers['user-agent'],
      lastSeen: Date.now()
    };
    
    peers.set(socket.id, peer);
    
    // Send confirmation to peer
    socket.emit('joined', { 
      peerId: socket.id, 
      name: peerName,
      serverIp: getLocalIP()
    });
    
    // Notify all other peers about new device
    socket.broadcast.emit('peer-joined', {
      id: socket.id,
      name: peerName
    });
    
    // Send existing peers to new peer
    const otherPeers = Array.from(peers.values())
      .filter(p => p.id !== socket.id)
      .map(p => ({ id: p.id, name: p.name }));
    socket.emit('peers-list', otherPeers);
    
    console.log(`Device ${peerName} joined the LAN`);
  });
  
  // WebRTC signaling for P2P file transfer (optional)
  socket.on('signal', ({ target, signal }) => {
    io.to(target).emit('signal', {
      sender: socket.id,
      senderName: peers.get(socket.id)?.name || 'Unknown',
      signal
    });
  });
  
  // Share text message (persistent)
  socket.on('share-text', ({ text }) => {
    const sender = peers.get(socket.id);
    if (!sender) return;
    
    if (text.length > 10000) {
      socket.emit('error', { message: 'Message too long (max 10000 chars)' });
      return;
    }
    
    const message = {
      id: uuidv4(),
      sender: socket.id,
      senderName: sender.name,
      text,
      timestamp: Date.now()
    };
    
    // Add to persistent store
    messages.push(message);
    
    // Keep only last MAX_MESSAGES
    if (messages.length > MAX_MESSAGES) {
      messages.shift();
    }
    
    // Broadcast to all peers
    io.emit('new-message', message);
    
    socket.emit('text-shared', { messageId: message.id });
    console.log(`${sender.name} shared message (${text.length} chars)`);
  });
  
  // Share file (persistent, stored on server)
  socket.on('share-file-start', ({ filename, mimeType, totalSize }) => {
    const sender = peers.get(socket.id);
    if (!sender) return;
    
    if (totalSize > MAX_FILE_SIZE) {
      socket.emit('error', { message: 'File too large (max 25MB)' });
      return;
    }
    
    const fileId = uuidv4();
    
    sharedFiles.set(fileId, {
      senderName: sender.name,
      filename,
      mimeType,
      data: Buffer.alloc(0),
      receivedSize: 0,
      totalSize,
      timestamp: Date.now()
    });
    
    socket.emit('share-file-accept', { fileId });
    console.log(`${sender.name} started sharing file: ${filename} (${totalSize} bytes)`);
  });
  
  // Receive file chunk
  socket.on('share-file-chunk', ({ fileId, chunk, isLast }) => {
    const fileData = sharedFiles.get(fileId);
    if (!fileData) return;
    
    const chunkBuffer = Buffer.from(chunk);
    fileData.data = Buffer.concat([fileData.data, chunkBuffer]);
    fileData.receivedSize += chunkBuffer.length;
    
    socket.emit('share-file-progress', { 
      fileId, 
      received: fileData.receivedSize,
      total: fileData.totalSize,
      percent: Math.round((fileData.receivedSize / fileData.totalSize) * 100)
    });
    
    if (isLast || fileData.receivedSize >= fileData.totalSize) {
      // File complete, notify all
      io.emit('new-file', {
        id: fileId,
        senderName: fileData.senderName,
        filename: fileData.filename,
        mimeType: fileData.mimeType,
        size: fileData.data.length,
        timestamp: fileData.timestamp
      });
      
      socket.emit('share-file-complete', { fileId });
      console.log(`File shared: ${fileData.filename}`);
    }
  });
  
  // Request file download
  socket.on('download-file', ({ fileId }) => {
    console.log(`Download requested: ${fileId} by ${peers.get(socket.id)?.name}`);
    const fileData = sharedFiles.get(fileId);
    if (!fileData) {
      console.log(`File not found: ${fileId}`);
      socket.emit('error', { message: 'File not found or expired' });
      return;
    }
    console.log(`Sending file: ${fileData.filename} (${fileData.data.length} bytes)`)
    
    // Send file in chunks
    const chunkSize = 65536; // 64KB chunks
    let offset = 0;
    
    function sendNextChunk() {
      if (offset >= fileData.data.length) {
        socket.emit('download-file-complete', { fileId });
        return;
      }
      
      const chunk = fileData.data.slice(offset, offset + chunkSize);
      socket.emit('download-file-chunk', {
        fileId,
        chunk: chunk.toArrayBuffer ? chunk.toArrayBuffer() : chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength),
        offset,
        total: fileData.data.length
      });
      
      offset += chunkSize;
      setTimeout(sendNextChunk, 10);
    }
    
    // Send metadata first
    socket.emit('download-file-start', {
      fileId,
      filename: fileData.filename,
      mimeType: fileData.mimeType,
      size: fileData.data.length
    });
    
    sendNextChunk();
  });
  
  // Delete message (only by sender, within 5 minutes)
  socket.on('delete-message', ({ messageId }) => {
    const sender = peers.get(socket.id);
    if (!sender) return;
    
    const index = messages.findIndex(m => m.id === messageId && m.sender === socket.id);
    if (index === -1) return;
    
    const message = messages[index];
    const age = Date.now() - message.timestamp;
    
    if (age > 5 * 60 * 1000) { // 5 minutes
      socket.emit('error', { message: 'Can only delete messages within 5 minutes' });
      return;
    }
    
    messages.splice(index, 1);
    io.emit('message-deleted', { messageId });
  });
  
  // Delete file (only by sender, within 5 minutes)
  socket.on('delete-file', ({ fileId }) => {
    const sender = peers.get(socket.id);
    if (!sender) return;
    
    const fileData = sharedFiles.get(fileId);
    if (!fileData || fileData.senderName !== sender.name) return;
    
    const age = Date.now() - fileData.timestamp;
    if (age > 5 * 60 * 1000) {
      socket.emit('error', { message: 'Can only delete files within 5 minutes' });
      return;
    }
    
    sharedFiles.delete(fileId);
    io.emit('file-deleted', { fileId });
  });
  
  // Heartbeat
  socket.on('heartbeat', () => {
    const peer = peers.get(socket.id);
    if (peer) {
      peer.lastSeen = Date.now();
    }
  });
  
  // Handle disconnect
  socket.on('disconnect', () => {
    const peer = peers.get(socket.id);
    if (peer) {
      io.emit('peer-left', { id: socket.id });
      peers.delete(socket.id);
      console.log(`Device ${peer.name} left`);
    }
  });
});

// Cleanup inactive peers every 30 seconds
setInterval(() => {
  const now = Date.now();
  const TIMEOUT = 2 * 60 * 1000; // 2 minutes
  
  for (const [socketId, peer] of peers.entries()) {
    if (now - peer.lastSeen > TIMEOUT) {
      io.emit('peer-left', { id: socketId });
      peers.delete(socketId);
    }
  }
}, 30000);

const PORT = process.env.PORT || 2000;
server.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIP();
  console.log(`🚀 Sup running on:`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Network: http://${ip}:${PORT}`);
  console.log(`\n📱 Sup! Open on any device connected to the same WiFi`);
});
