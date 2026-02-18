FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install --production

# Copy app files
COPY . .

# Expose port
EXPOSE 2000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:2000', (r) => r.statusCode === 200 ? process.exit(0) : process.exit(1))"

# Start server on all interfaces (0.0.0.0)
CMD ["node", "server.js"]
