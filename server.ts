import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // In-memory subscription store (for demo purposes)
  // In a real app, this would be in SQLite
  const subscriptions: Record<string, Set<string>> = {};

  // In-memory message store for recent chat (last 50 messages)
  const chatHistory: any[] = [];

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Send chat history to new user
    socket.emit("chat_history", chatHistory);

    socket.on("chat_message", (msg: { user: string, text: string, timestamp: string }) => {
      const message = { ...msg, id: Math.random().toString(36).substr(2, 9) };
      chatHistory.push(message);
      if (chatHistory.length > 50) chatHistory.shift();
      io.emit("chat_message", message);
    });

    socket.on("subscribe", (keyword: string) => {
      if (!subscriptions[keyword]) {
        subscriptions[keyword] = new Set();
      }
      subscriptions[keyword].add(socket.id);
      console.log(`User ${socket.id} subscribed to: ${keyword}`);
    });

    socket.on("unsubscribe", (keyword: string) => {
      if (subscriptions[keyword]) {
        subscriptions[keyword].delete(socket.id);
      }
      console.log(`User ${socket.id} unsubscribed from: ${keyword}`);
    });

    // When a client finds an alert, it broadcasts it to the server
    // which then broadcasts it to all interested clients
    socket.on("new_alert", (data: { keyword: string, news: any }) => {
      console.log(`Alert found for ${data.keyword}: ${data.news.title}`);
      // Broadcast to all clients who are subscribed to this keyword
      // (including the one who found it, for simplicity)
      if (subscriptions[data.keyword]) {
        subscriptions[data.keyword].forEach(socketId => {
          io.to(socketId).emit("alert_received", data);
        });
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
      // Cleanup subscriptions
      Object.keys(subscriptions).forEach(keyword => {
        subscriptions[keyword].delete(socket.id);
      });
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
