import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { GoogleGenAI, HarmCategory, HarmBlockThreshold, ThinkingLevel } from "@google/genai";
import dotenv from "dotenv";
import Razorpay from "razorpay";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env if it exists
if (fs.existsSync(path.join(process.cwd(), ".env"))) {
  console.log(".env file found, loading...");
  dotenv.config();
} else {
  console.log(".env file not found, relying on platform environment variables.");
}

let razorpayInstance: Razorpay | null = null;
function getRazorpay() {
  if (!razorpayInstance) {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    if (key_id && key_secret) {
      razorpayInstance = new Razorpay({ key_id, key_secret });
    }
  }
  return razorpayInstance;
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);

  const PORT = 3000;

  console.log("--- API KEY DEBUG ---");
  console.log("GEMINI_API_KEY present:", !!process.env.GEMINI_API_KEY);
  if (process.env.GEMINI_API_KEY) {
    console.log("GEMINI_API_KEY prefix:", process.env.GEMINI_API_KEY.substring(0, 4));
  }
  console.log("API_KEY present:", !!process.env.API_KEY);
  console.log("---------------------");

  app.use(express.json({ limit: '10mb' }));

  // API routes
  app.get("/api/health", (req, res) => {
    const geminiKey = process.env.GEMINI_API_KEY;
    const apiKey = process.env.API_KEY;
    const viteApiKey = process.env.VITE_API_KEY;
    const viteGeminiApiKey = process.env.VITE_GEMINI_API_KEY;
    const allKeys = Object.keys(process.env);
    
    res.json({ 
      status: "ok", 
      env: process.env.NODE_ENV,
      hasGeminiKey: (!!geminiKey && geminiKey !== "MY_GEMINI_API_KEY") || !!viteGeminiApiKey,
      hasApiKey: (!!apiKey && apiKey !== "") || !!viteApiKey,
      geminiKeyPrefix: geminiKey ? geminiKey.substring(0, 4) + "..." : "none",
      apiKeyPrefix: apiKey ? apiKey.substring(0, 4) + "..." : "none",
      isPlaceholder: geminiKey === "MY_GEMINI_API_KEY",
      envKeys: allKeys.filter(k => !k.includes("KEY") && !k.includes("SECRET")), // Security: don't leak other keys
      timestamp: new Date().toISOString()
    });
  });

  app.get("/api/test", (req, res) => {
    res.send("Server is alive and kicking!");
  });

  app.post("/api/roast", async (req, res) => {
    const { imageBase64 } = req.body;
    if (!imageBase64) return res.status(400).json({ error: "Bhai, photo toh bhej!" });

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.VITE_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.length < 10) {
      console.error("Server API Key missing or invalid:", apiKey ? "INVALID" : "MISSING");
      return res.status(400).json({ error: "Server pe API key nahi mili ya galat hai. Secrets check karein!" });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = "gemini-3-flash-preview";
      const base64Data = imageBase64.split(",")[1];
      const mimeType = imageBase64.match(/^data:(image\/[a-zA-Z+]+);base64,/)?.[1] || "image/jpeg";

      const prompt = `
        You are a savage Indian stand-up comedian who specializes in roasting cars. 
        Look at this image of a car and roast it mercilessly in an "Indian way".
        Guidelines: Use Hinglish, keep it crisp (3-4 lines), use Indian tropes like EMI, Mileage, Papa ki pari.
        CRITICAL: End with [MODEL: Name].
      `;

      const result = await ai.models.generateContent({
        model,
        contents: { parts: [{ inlineData: { mimeType, data: base64Data } }, { text: prompt }] },
        config: {
          safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
          ],
        }
      });

      res.json({ text: result.text });
    } catch (error: any) {
      console.error("Server Roast Error:", error);
      const msg = error?.message || "Unknown error";
      if (msg.includes("API key")) {
        return res.status(401).json({ error: "Server API Key invalid hai. Secrets check karo!" });
      }
      if (msg.includes("safety")) {
        return res.status(400).json({ error: "Safety filter hit! Gaadi ki photo saaf honi chahiye." });
      }
      res.status(500).json({ error: `Server error: ${msg.substring(0, 50)}` });
    }
  });

  app.post("/api/create-order", async (req, res) => {
    try {
      const razorpay = getRazorpay();
      if (!razorpay) {
        return res.status(500).json({ error: "Razorpay keys not configured in Secrets." });
      }

      const options = {
        amount: 1000, // 10 INR = 1000 paise
        currency: "INR",
        receipt: `receipt_${Date.now()}`
      };

      const order = await razorpay.orders.create(options);
      res.json({ ...order, key_id: process.env.RAZORPAY_KEY_ID });
    } catch (error: any) {
      console.error("Razorpay Order Error:", error);
      res.status(500).json({ error: error.message || "Failed to create order" });
    }
  });

  // Explicitly serve manifest and assetlinks with correct headers
  const serveFile = (res: any, fileName: string, contentType: string) => {
    const paths = [
      path.join(process.cwd(), "dist", fileName),
      path.join(process.cwd(), "public", fileName)
    ];
    
    for (const p of paths) {
      if (fs.existsSync(p)) {
        res.setHeader("Content-Type", contentType);
        return res.sendFile(p);
      }
    }
    res.status(404).send("File not found");
  };

  app.get("/manifest.json", (req, res) => {
    serveFile(res, "manifest.json", "application/json");
  });

  app.get("/.well-known/assetlinks.json", (req, res) => {
    serveFile(res, ".well-known/assetlinks.json", "application/json");
  });

  app.get("/privacy", (req, res) => {
    res.send(`
      <html>
        <head><title>Privacy Policy - Roast Kar</title><style>body{font-family:sans-serif;padding:40px;line-height:1.6;max-width:800px;margin:0 auto;}</style></head>
        <body>
          <h1>Privacy Policy</h1>
          <p>Last Updated: February 2026</p>
          <p>Roast Kar ("we", "us", or "our") operates the Roast Kar application. This page informs you of our policies regarding the collection, use, and disclosure of personal data when you use our Service.</p>
          <h2>Information Collection and Use</h2>
          <p>We collect your email address only if you choose to provide it to unlock unlimited roasts. We use this information to track your usage limits and provide the service.</p>
          <h2>Image Data</h2>
          <p>Images you upload are processed by Google Gemini AI to generate roasts. We do not store your images permanently on our servers.</p>
          <h2>Cookies</h2>
          <p>We use local storage to remember your roast count and email address on your device.</p>
          <h2>Contact Us</h2>
          <p>If you have any questions about this Privacy Policy, please contact us.</p>
          <hr/>
          <a href="/">Back to App</a>
        </body>
      </html>
    `);
  });

  app.get("/terms", (req, res) => {
    res.send(`
      <html>
        <head><title>Terms of Service - Roast Kar</title><style>body{font-family:sans-serif;padding:40px;line-height:1.6;max-width:800px;margin:0 auto;}</style></head>
        <body>
          <h1>Terms of Service</h1>
          <p>By using Roast Kar, you agree to these terms:</p>
          <ul>
            <li>You will not upload offensive, illegal, or inappropriate images.</li>
            <li>The roasts generated are for entertainment purposes only. Don't take them seriously!</li>
            <li>We are not responsible for any emotional damage caused by our savage AI.</li>
          </ul>
          <hr/>
          <a href="/">Back to App</a>
        </body>
      </html>
    `);
  });

  // Request logging
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
  });

  // Vite middleware for development
  const isProd = process.env.NODE_ENV === "production" || fs.existsSync(path.join(process.cwd(), "dist"));
  
  if (!isProd) {
    console.log("Starting in development mode with Vite middleware...");
    try {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } catch (err) {
      console.error("Failed to start Vite dev server:", err);
      process.exit(1);
    }
  } else {
    const distPath = path.join(process.cwd(), "dist");
    console.log(`Starting in production mode. Serving static files from: ${distPath}`);
    
    if (!fs.existsSync(distPath)) {
      console.error(`ERROR: dist directory not found at ${distPath}`);
    } else {
      const files = fs.readdirSync(distPath);
      console.log(`Contents of dist: ${files.join(", ")}`);
    }

    // Serve static files with custom headers for sw.js
    app.use(express.static(distPath, {
      setHeaders: (res, path) => {
        if (path.endsWith('sw.js') || path.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      }
    }));
    
    // Serve index.html for all other routes (SPA fallback)
    app.get("*", (req, res) => {
      // Skip API routes
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Not found' });
      }

      const indexPath = path.join(distPath, "index.html");
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(indexPath);
      } else {
        console.error(`ERROR: index.html not found at ${indexPath}`);
        res.status(404).send("Application build not found. Please try again later.");
      }
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
