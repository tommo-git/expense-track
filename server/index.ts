import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    
    // Create user-friendly error messages
    let userMessage = "An unexpected error occurred. Please try again.";
    
    if (status === 400) {
      userMessage = err.message || "Invalid request. Please check your input and try again.";
    } else if (status === 401) {
      userMessage = "You need to be logged in to access this feature.";
    } else if (status === 403) {
      userMessage = "You don't have permission to access this feature.";
    } else if (status === 404) {
      userMessage = "The requested resource was not found.";
    } else if (status === 409) {
      userMessage = err.message || "This action conflicts with existing data.";
    } else if (status >= 500) {
      // Server errors - check for database connection issues
      if (err.message?.includes('database') || err.message?.includes('connection') || err.message?.includes('WebSocket')) {
        userMessage = "We're experiencing database connectivity issues. Please try again in a moment.";
      } else if (err.message?.includes('OpenAI') || err.message?.includes('API')) {
        userMessage = "Our AI service is temporarily unavailable. Please try again later.";
      } else {
        userMessage = "A server error occurred. Our team has been notified.";
      }
    }

    // Log the actual error for debugging
    console.error(`Error ${status} on ${req.method} ${req.path}:`, err);
    
    res.status(status).json({ 
      error: userMessage,
      ...(process.env.NODE_ENV === 'development' && { debug: err.message })
    });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
