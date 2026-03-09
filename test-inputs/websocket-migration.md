**Dev:** Our app currently polls the API every 5 seconds for real-time updates. It's killing our server. Need to migrate to WebSockets. We're using Express + React.

**Senior:** Good call. Let's use Socket.IO since it handles reconnection and fallback automatically. Here's the plan:

1. Install deps on both sides
2. Set up Socket.IO server alongside Express
3. Create event handlers for our use cases
4. Update React to use socket connections
5. Remove polling code

**Dev:** Starting with the server side. What do I need?

**Senior:** First install:

```bash
npm install socket.io
npm install -D @types/socket.io
```

Then update your `server.ts`:

```typescript
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { verifyToken } from './auth';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true,
  },
  pingInterval: 25000,
  pingTimeout: 60000,
});

// Auth middleware for socket connections
io.use(async (socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication required'));

  try {
    const user = await verifyToken(token);
    socket.data.user = user;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.data.user.id;
  console.log(`User connected: ${userId}`);

  // Join user-specific room
  socket.join(`user:${userId}`);

  // Handle joining project rooms
  socket.on('join:project', (projectId: string) => {
    socket.join(`project:${projectId}`);
    socket.to(`project:${projectId}`).emit('user:joined', {
      userId,
      name: socket.data.user.name,
    });
  });

  socket.on('leave:project', (projectId: string) => {
    socket.leave(`project:${projectId}`);
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${userId}`);
  });
});

// Export io for use in route handlers
export { io };

httpServer.listen(4000, () => console.log('Server running on :4000'));
```

**Dev:** Now the notification part — how do I emit from my API routes?

**Senior:** Import `io` in your route handlers and emit events:

```typescript
import { io } from '../server';

router.post('/tasks', async (req, res) => {
  const task = await createTask(req.body);

  // Notify all project members
  io.to(`project:${task.projectId}`).emit('task:created', task);

  // Notify the assignee specifically
  if (task.assigneeId) {
    io.to(`user:${task.assigneeId}`).emit('notification', {
      type: 'task_assigned',
      message: `You were assigned: ${task.title}`,
      data: task,
    });
  }

  res.json(task);
});

router.put('/tasks/:id/status', async (req, res) => {
  const task = await updateTaskStatus(req.params.id, req.body.status);

  io.to(`project:${task.projectId}`).emit('task:updated', task);

  res.json(task);
});
```

**Dev:** Got it. Now the React client side?

**Senior:** Install the client:

```bash
npm install socket.io-client
```

Create a socket context:

```tsx
// src/contexts/SocketContext.tsx
import { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext<Socket | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const { token } = useAuth();

  useEffect(() => {
    if (!token) return;

    const s = io(process.env.REACT_APP_WS_URL || 'http://localhost:4000', {
      auth: { token },
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
    });

    s.on('connect', () => console.log('Socket connected'));
    s.on('connect_error', (err) => console.error('Socket error:', err.message));

    setSocket(s);
    return () => { s.disconnect(); };
  }, [token]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
```

Then a hook for listening to events:

```tsx
// src/hooks/useSocketEvent.ts
import { useEffect } from 'react';
import { useSocket } from '../contexts/SocketContext';

export function useSocketEvent<T>(event: string, handler: (data: T) => void) {
  const socket = useSocket();

  useEffect(() => {
    if (!socket) return;
    socket.on(event, handler);
    return () => { socket.off(event, handler); };
  }, [socket, event, handler]);
}
```

**Dev:** And removing the old polling?

**Senior:** Find every `setInterval` or `useEffect` that calls your API on a timer and replace:

```tsx
// BEFORE (polling)
useEffect(() => {
  const interval = setInterval(() => {
    fetch('/api/tasks').then(r => r.json()).then(setTasks);
  }, 5000);
  return () => clearInterval(interval);
}, []);

// AFTER (WebSocket)
useSocketEvent('task:created', (task) => {
  setTasks(prev => [...prev, task]);
});

useSocketEvent('task:updated', (updated) => {
  setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
});
```

Do a codebase search for `setInterval` and `/api/` fetch calls inside `useEffect` to make sure you catch them all.

**Dev:** What about handling reconnections? Will we miss events?

**Senior:** Socket.IO handles reconnection automatically, but you might miss events during disconnection. Add a resync on reconnect:

```tsx
useEffect(() => {
  if (!socket) return;
  socket.on('reconnect', () => {
    // Re-fetch current state after reconnecting
    fetchTasks().then(setTasks);
    fetchNotifications().then(setNotifications);
  });
}, [socket]);
```

This is a pragmatic approach — full event sourcing with replay is overkill for most apps.
