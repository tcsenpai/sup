/**
 * LANShare - Shared Clipboard for LAN
 * Persistent messages and files like ipshare.net
 */

class LANShare {
  constructor() {
    this.socket = null;
    this.peers = new Map();
    this.myId = null;
    this.myName = null;
    this.messages = [];
    this.files = new Map();
    this.pendingFileUpload = null;
    this.pendingFileDownload = null;
    
    this.init();
  }
  
  async init() {
    this.setupEventListeners();
    
    // Check for saved name or fetch hostname from server
    let name = localStorage.getItem('lanshare-name');
    if (!name) {
      name = await this.fetchHostnameName();
      localStorage.setItem('lanshare-name', name);
    }
    
    this.myName = name;
    this.autoJoin();
  }
  
  async fetchHostnameName() {
    try {
      const response = await fetch('/api/hostname');
      const data = await response.json();
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      return `${data.hostname}-${randomNum}`;
    } catch (err) {
      return this.generateRandomName();
    }
  }
  
  autoJoin() {
    this.showMainScreen();
    this.updateDeviceName(this.myName);
    this.showLoading();
    this.connect();
  }
  
  generateRandomName() {
    const adjectives = ['Happy', 'Swift', 'Bright', 'Cool', 'Smart', 'Quick', 'Calm'];
    const devices = ['Device', 'Phone', 'Laptop', 'Desktop', 'Tablet'];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const dev = devices[Math.floor(Math.random() * devices.length)];
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return `${adj}${dev}${randomNum}`;
  }
  
  setupEventListeners() {
    // Share text
    document.getElementById('share-text-btn').addEventListener('click', () => this.shareText());
    document.getElementById('share-input').addEventListener('input', (e) => {
      document.getElementById('char-count').textContent = `${e.target.value.length}/10000`;
    });
    document.getElementById('share-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.shareText();
      }
    });
    
    // Share file
    document.getElementById('share-file-btn').addEventListener('click', () => {
      document.getElementById('file-input').click();
    });
    document.getElementById('file-input').addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        this.shareFile(e.target.files[0]);
        e.target.value = '';
      }
    });
    
    // Name editing
    document.getElementById('my-name-display').addEventListener('click', () => this.openNameEditor());
    
    // Setup screen fallback
    document.getElementById('join-btn')?.addEventListener('click', () => this.manualJoin());
  }
  
  connect() {
    this.socket = io();
    
    this.socket.on('connect', () => {
      this.socket.emit('join', { name: this.myName });
    });
    
    this.socket.on('joined', ({ peerId, name }) => {
      this.myId = peerId;
      this.myName = name;
      this.hideLoading();
      this.showToast(`Connected as ${name}`, 'success');
    });
    
    // Peers
    this.socket.on('peers-list', (peers) => {
      peers.forEach(peer => this.addPeer(peer));
    });
    
    this.socket.on('peer-joined', (peer) => {
      this.addPeer(peer);
    });
    
    this.socket.on('peer-left', ({ id }) => {
      this.removePeer(id);
    });
    
    // Messages
    this.socket.on('messages-list', (messages) => {
      this.messages = messages;
      this.renderMessages();
    });
    
    this.socket.on('new-message', (message) => {
      this.messages.push(message);
      // Keep only last 100
      if (this.messages.length > 100) {
        this.messages.shift();
      }
      this.renderMessages();
      
      // Show toast for new messages from others
      if (message.sender !== this.myId) {
        this.showToast(`New message from ${message.senderName}`, 'success');
      }
    });
    
    this.socket.on('message-deleted', ({ messageId }) => {
      this.messages = this.messages.filter(m => m.id !== messageId);
      this.renderMessages();
    });
    
    this.socket.on('text-shared', () => {
      document.getElementById('share-input').value = '';
      document.getElementById('char-count').textContent = '0/10000';
      this.showToast('Message shared!', 'success');
    });
    
    // Files
    this.socket.on('files-list', (files) => {
      files.forEach(file => this.files.set(file.id, file));
      this.renderFiles();
    });
    
    this.socket.on('new-file', (file) => {
      this.files.set(file.id, file);
      this.renderFiles();
      if (file.senderName !== this.myName) {
        this.showToast(`New file: ${file.filename}`, 'success');
      }
    });
    
    this.socket.on('file-deleted', ({ fileId }) => {
      this.files.delete(fileId);
      this.renderFiles();
    });
    
    // File upload
    this.socket.on('share-file-accept', ({ fileId }) => {
      if (this.pendingFileUpload) {
        this.uploadFile(fileId, this.pendingFileUpload);
      }
    });
    
    this.socket.on('share-file-progress', ({ received, total, percent }) => {
      this.showToast(`Uploading... ${percent}%`, 'info');
    });
    
    this.socket.on('share-file-complete', () => {
      this.pendingFileUpload = null;
      this.showToast('File shared!', 'success');
    });
    
    // File download
    this.socket.on('download-file-start', (meta) => {
      console.log('Download started:', meta);
      this.pendingFileDownload = {
        id: meta.fileId,
        filename: meta.filename,
        mimeType: meta.mimeType,
        size: meta.size,
        chunks: []
      };
    });
    
    this.socket.on('download-file-chunk', ({ fileId, chunk }) => {
      console.log('Got chunk for', fileId, 'size:', chunk?.byteLength || chunk?.length);
      if (this.pendingFileDownload && this.pendingFileDownload.id === fileId) {
        // Ensure chunk is ArrayBuffer
        let buffer;
        if (chunk instanceof ArrayBuffer) {
          buffer = chunk;
        } else if (chunk.buffer) {
          buffer = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength);
        } else {
          buffer = new Uint8Array(chunk).buffer;
        }
        this.pendingFileDownload.chunks.push(buffer);
      }
    });
    
    this.socket.on('download-file-complete', ({ fileId }) => {
      console.log('Download complete for', fileId);
      if (this.pendingFileDownload && this.pendingFileDownload.id === fileId) {
        this.completeFileDownload();
      } else {
        console.error('Download complete but no pending download matches', fileId);
      }
    });
    
    // Errors
    this.socket.on('error', ({ message }) => {
      this.showToast(message, 'error');
    });
    
    // Connection
    this.socket.on('disconnect', () => {
      document.getElementById('connection-status').classList.add('disconnected');
      document.querySelector('#connection-status .status-text').textContent = 'Reconnecting...';
    });
    
    this.socket.on('reconnect', () => {
      document.getElementById('connection-status').classList.remove('disconnected');
      document.querySelector('#connection-status .status-text').textContent = 'Connected';
      this.socket.emit('join', { name: this.myName });
    });
  }
  
  // ========================================
  // PEER MANAGEMENT
  // ========================================
  
  addPeer(peer) {
    this.peers.set(peer.id, peer);
    this.renderPeers();
  }
  
  removePeer(peerId) {
    this.peers.delete(peerId);
    this.renderPeers();
  }
  
  renderPeers() {
    const container = document.getElementById('devices-container');
    const countEl = document.getElementById('device-count');
    
    countEl.textContent = `${this.peers.size} online`;
    
    if (this.peers.size === 0) {
      container.innerHTML = '<p class="no-devices">No other devices online</p>';
      return;
    }
    
    container.innerHTML = '';
    this.peers.forEach((peer, id) => {
      const device = document.createElement('div');
      device.className = 'device online';
      device.innerHTML = `
        <div class="device-avatar">${this.getAvatar(peer.name)}</div>
        <span class="device-name">${this.escapeHtml(peer.name)}</span>
        <span class="device-status">online</span>
      `;
      container.appendChild(device);
    });
  }
  
  // ========================================
  // MESSAGE BOARD
  // ========================================
  
  shareText() {
    const text = document.getElementById('share-input').value.trim();
    if (!text) return;
    
    this.socket.emit('share-text', { text });
  }
  
  renderMessages() {
    const container = document.getElementById('messages-container');
    const emptyState = document.getElementById('empty-messages');
    const countEl = document.getElementById('message-count');
    
    countEl.textContent = `${this.messages.length} message${this.messages.length !== 1 ? 's' : ''}`;
    
    if (this.messages.length === 0) {
      container.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }
    
    emptyState.classList.add('hidden');
    container.innerHTML = '';
    
    // Show newest first
    [...this.messages].reverse().forEach(msg => {
      const el = document.createElement('div');
      el.className = 'message';
      el.setAttribute('data-message-id', msg.id);
      
      const time = new Date(msg.timestamp).toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
      
      const isMine = msg.sender === this.myId;
      const canDelete = isMine && (Date.now() - msg.timestamp < 5 * 60 * 1000);
      
      el.innerHTML = `
        <div class="message-header">
          <span class="message-sender">${this.escapeHtml(msg.senderName)}</span>
          <span class="message-time">${time}</span>
        </div>
        <div class="message-content">${this.escapeHtml(msg.text)}</div>
        <div class="message-actions">
          <button class="message-btn copy-btn" data-text="${this.escapeHtml(msg.text)}">Copy</button>
          ${canDelete ? `<button class="message-btn delete-btn" data-id="${msg.id}">Delete</button>` : ''}
        </div>
      `;
      
      // Add event listeners
      el.querySelector('.copy-btn').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(msg.text);
          this.showClipboardFeedback();
          this.showToast('Copied!', 'success');
        } catch (err) {
          // Fallback for non-secure contexts
          const textarea = document.createElement('textarea');
          textarea.value = msg.text;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          try {
            document.execCommand('copy');
            this.showClipboardFeedback();
            this.showToast('Copied!', 'success');
          } catch (e) {
            this.showToast('Failed to copy', 'error');
          }
          document.body.removeChild(textarea);
        }
      });
      
      if (canDelete) {
        el.querySelector('.delete-btn').addEventListener('click', () => {
          this.socket.emit('delete-message', { messageId: msg.id });
        });
      }
      
      container.appendChild(el);
    });
  }
  
  // ========================================
  // FILES
  // ========================================
  
  shareFile(file) {
    if (file.size > 25 * 1024 * 1024) {
      this.showToast('File too large (max 25MB)', 'error');
      return;
    }
    
    this.pendingFileUpload = file;
    this.socket.emit('share-file-start', {
      filename: file.name,
      mimeType: file.type,
      totalSize: file.size
    });
  }
  
  async uploadFile(fileId, file) {
    const chunkSize = 65536; // 64KB
    const buffer = await file.arrayBuffer();
    let offset = 0;
    
    while (offset < buffer.byteLength) {
      const chunk = buffer.slice(offset, Math.min(offset + chunkSize, buffer.byteLength));
      const isLast = offset + chunkSize >= buffer.byteLength;
      
      this.socket.emit('share-file-chunk', {
        fileId,
        chunk,
        isLast
      });
      
      offset += chunkSize;
      await new Promise(r => setTimeout(r, 10));
    }
  }
  
  renderFiles() {
    const container = document.getElementById('files-list');
    const section = document.getElementById('files-section');
    
    if (this.files.size === 0) {
      section.classList.add('hidden');
      return;
    }
    
    section.classList.remove('hidden');
    container.innerHTML = '';
    
    [...this.files.values()].sort((a, b) => b.timestamp - a.timestamp).forEach(file => {
      const el = document.createElement('div');
      el.className = 'file-item';
      el.setAttribute('data-file-id', file.id);
      
      const time = new Date(file.timestamp).toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
      
      const size = this.formatFileSize(file.size);
      const isMine = file.senderName === this.myName;
      const canDelete = isMine && (Date.now() - file.timestamp < 5 * 60 * 1000);
      
      el.innerHTML = `
        <div class="file-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
            <polyline points="13 2 13 9 20 9"/>
          </svg>
        </div>
        <div class="file-info">
          <span class="file-name">${this.escapeHtml(file.filename)}</span>
          <span class="file-meta">${this.escapeHtml(file.senderName)} • ${size} • ${time}</span>
        </div>
        <div class="file-actions">
          <button class="file-btn download-btn" data-id="${file.id}">Download</button>
          ${canDelete ? `<button class="file-btn delete-btn" data-id="${file.id}">Delete</button>` : ''}
        </div>
      `;
      
      el.querySelector('.download-btn').addEventListener('click', () => {
        this.downloadFile(file.id);
      });
      
      if (canDelete) {
        el.querySelector('.delete-btn').addEventListener('click', () => {
          this.socket.emit('delete-file', { fileId: file.id });
        });
      }
      
      container.appendChild(el);
    });
  }
  
  downloadFile(fileId) {
    console.log('Requesting download for', fileId);
    this.pendingFileDownload = null; // Reset any previous download
    this.socket.emit('download-file', { fileId });
    this.showToast('Downloading...', 'info');
  }
  
  completeFileDownload() {
    if (!this.pendingFileDownload) {
      console.error('No pending download');
      return;
    }
    
    try {
      const { filename, mimeType, chunks } = this.pendingFileDownload;
      
      if (!chunks || chunks.length === 0) {
        this.showToast('Download failed: no data', 'error');
        return;
      }
      
      // Combine chunks
      const totalSize = chunks.reduce((acc, c) => acc + (c.byteLength || c.length), 0);
      const combined = new Uint8Array(totalSize);
      let offset = 0;
      
      chunks.forEach((chunk, i) => {
        try {
          const arr = new Uint8Array(chunk);
          combined.set(arr, offset);
          offset += arr.length;
        } catch (e) {
          console.error(`Error processing chunk ${i}:`, e);
        }
      });
      
      // Download
      const blob = new Blob([combined], { type: mimeType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      
      // Trigger download
      const clickEvent = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window
      });
      a.dispatchEvent(clickEvent);
      
      // Cleanup
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
      
      this.pendingFileDownload = null;
    } catch (err) {
      console.error('Download error:', err);
      this.showToast('Download failed', 'error');
      this.pendingFileDownload = null;
    }
  }
  
  // ========================================
  // UI HELPERS
  // ========================================
  
  showMainScreen() {
    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('main-screen').classList.add('active');
  }
  
  updateDeviceName(name) {
    const display = document.getElementById('my-name-display');
    if (display) {
      display.querySelector('span').textContent = name;
    }
  }
  
  openNameEditor() {
    const newName = prompt('Enter your name:', this.myName);
    if (newName && newName.trim() && newName.trim() !== this.myName) {
      this.myName = newName.trim();
      localStorage.setItem('lanshare-name', this.myName);
      this.updateDeviceName(this.myName);
      if (this.socket) {
        this.socket.emit('join', { name: this.myName });
      }
      this.showToast(`Name changed to ${this.myName}`, 'success');
    }
  }
  
  manualJoin() {
    const nameInput = document.getElementById('peer-name');
    const name = nameInput?.value.trim() || this.myName;
    if (name !== this.myName) {
      this.myName = name;
      localStorage.setItem('lanshare-name', name);
    }
    this.showMainScreen();
    this.updateDeviceName(this.myName);
    this.connect();
  }
  
  showLoading() {
    document.getElementById('loading-overlay').classList.remove('hidden');
  }
  
  hideLoading() {
    document.getElementById('loading-overlay').classList.add('hidden');
  }
  
  showClipboardFeedback() {
    const feedback = document.getElementById('clipboard-feedback');
    feedback.classList.remove('hidden');
    setTimeout(() => feedback.classList.add('hidden'), 1500);
  }
  
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  
  getAvatar(name) {
    const icons = ['📱', '💻', '⌨️', '🖥️', '📟', '💾', '🔌', '🖱️', '📲', '💿'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return icons[Math.abs(hash) % icons.length];
  }
  
  formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
  
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize
const app = new LANShare();
