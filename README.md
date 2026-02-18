![Sup Screenshot](/public/screenshot.png)

# <img src="/public/logo.svg" width="48" align="center"> Sup 👋

A self-hosted shared clipboard for your local network. Share text and files between devices on the same WiFi instantly - no cloud, no accounts, no setup.

![LANShare Screenshot](https://via.placeholder.com/800x400/007AFF/FFFFFF?text=LANShare)

## ✨ Features

- 📝 **Shared Clipboard** - Type or paste text, everyone on the network sees it instantly
- 📁 **File Sharing** - Share files up to 25MB with everyone on the LAN
- 🕐 **Persistent** - Messages and files stay for 24 hours, visible to new joiners
- 👀 **Live Dashboard** - See all shared messages and files in real-time
- 🔒 **Private & Local** - Works entirely on your local network, no internet required
- 📱 **Cross-Platform** - Works on any device with a modern browser
- 🎨 **Clean UI** - Minimal, modern interface with dark mode support
- ⚡ **Zero Config** - Just open the URL and start sharing

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ or Docker
- All devices on the same WiFi network

### Option 1: Node.js (Recommended for development)

```bash
# Clone the repository
git clone <your-repo-url>
cd sup

# Install dependencies
npm install

# Start the server
npm start

# Open http://your-computer-ip:2000 on any device
```

### Option 2: Docker (Recommended for production)

```bash
# Using docker-compose (host networking for LAN discovery)
docker-compose up -d

# Or using docker run
docker run -d --network host --name sup sup

# Access at http://your-computer-ip:2000
```

**Note for Docker Desktop users (macOS/Windows):** Host networking doesn't work on Docker Desktop. Use the bridge mode instead:
```bash
docker-compose -f docker-compose.bridge.yml up -d
```

## 📖 How to Use

### Sharing Text
1. Open the app on any device connected to your WiFi
2. Type or paste text in the input box at the top
3. Press **Enter** or click **Share**
4. Everyone on the network sees it instantly in the message list

### Sharing Files
1. Click **Attach File** next to the text input
2. Select a file (max 25MB)
3. The file appears in the **Shared Files** section
4. Others can download it with one click

### Managing Content
- **Copy**: Click the **Copy** button on any message to copy to clipboard
- **Delete**: You can delete your own messages and files within 5 minutes of sharing
- **Auto-cleanup**: Messages and files automatically expire after 24 hours

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        LANShare                              │
├─────────────────────────────────────────────────────────────┤
│  Frontend (Vanilla JS)  ←→  Socket.IO  ←→  Node.js Backend │
│                                                              │
│  • Real-time updates        • Message persistence           │
│  • Responsive UI            • File storage (24h)            │
│  • Dark mode                • Auto-cleanup                  │
└─────────────────────────────────────────────────────────────┘
```

## ⚙️ Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `2000` | Server port |

### Custom Port

```bash
# Node.js
PORT=3000 npm start

# Docker
docker run -d --network host -e PORT=3000 --name lanshare lanshare
```

## 🔒 Security Considerations

- **LAN Only**: By default, the server binds to all interfaces (`0.0.0.0`), making it accessible on your local network
- **No Authentication**: Anyone on your WiFi can read and share content
- **Temporary Storage**: Files and messages are automatically deleted after 24 hours
- **HTTPS**: For production use, consider putting behind a reverse proxy (nginx, traefik) with HTTPS

### Production Deployment Tips

1. **Use a reverse proxy** (nginx/traefik) for HTTPS
2. **Firewall rules**: Only expose port 2000 on your local network
3. **Regular backups**: If you want to keep messages longer, implement a backup strategy
4. **Monitoring**: Check logs for any issues: `docker logs sup`

## 🐛 Troubleshooting

### Devices not seeing each other
- Ensure all devices are on the **same WiFi network**
- Check firewall settings - port 2000 needs to be open on the host
- For Docker, ensure you're using `network_mode: host` (Linux) or proper port mapping

### Cannot access from other devices
- Use `http://<server-ip>:2000` not `localhost`
- Find your IP: `ipconfig` (Windows) or `ip addr` (Linux/Mac)
- Ensure your firewall allows connections on port 2000

### Files not downloading
- Check browser console for errors
- Ensure the file hasn't expired (24h limit)
- Try refreshing the page

## 🛠️ Development

```bash
# Install dependencies
npm install

# Run in development mode (no restart on changes)
npm start

# For development with auto-restart, use nodemon
npm install -g nodemon
nodemon server.js
```

## 📝 License

MIT License - feel free to use for personal or commercial projects.

## 🙏 Credits

Built with:
- [Node.js](https://nodejs.org/)
- [Socket.IO](https://socket.io/)
- [Express](https://expressjs.com/)

Inspired by [ipshare.net](https://ipshare.net/)

---

**Sup! Enjoy seamless sharing on your LAN!** 👋
