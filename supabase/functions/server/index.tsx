import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "apikey"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

const PREFIX = "/make-server-293b2723";

// Health check endpoint
app.get(`${PREFIX}/health`, (c) => {
  return c.json({ status: "ok" });
});

// Blacklist endpoints
app.get(`${PREFIX}/blacklist`, async (c) => {
  try {
    const list = (await kv.get("blacklist")) || [];
    return c.json(list);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

app.post(`${PREFIX}/blacklist`, async (c) => {
  try {
    const entry = await c.req.json();
    const current = (await kv.get("blacklist")) || [];
    const updated = [entry, ...current.filter((e: any) => e.id !== entry.id)];
    await kv.set("blacklist", updated);
    return c.json(entry);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

app.delete(`${PREFIX}/blacklist/:id`, async (c) => {
  try {
    const id = c.req.param("id");
    const current = (await kv.get("blacklist")) || [];
    const updated = current.filter((e: any) => e.id !== id);
    await kv.set("blacklist", updated);
    return c.json({ deleted: id });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

app.post(`${PREFIX}/seed`, async (c) => {
  try {
    const entries = await c.req.json();
    const existing = await kv.get("blacklist");
    if (!existing || existing.length === 0) {
      await kv.set("blacklist", entries);
      return c.json({ seeded: entries.length });
    }
    return c.json({ seeded: existing.length, skipped: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Alerts endpoints
app.get(`${PREFIX}/alerts`, async (c) => {
  try {
    const list = (await kv.get("alerts")) || [];
    return c.json(list);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

app.post(`${PREFIX}/alerts`, async (c) => {
  try {
    const alert = await c.req.json();
    const current = (await kv.get("alerts")) || [];
    const updated = [alert, ...current.filter((a: any) => a.id !== alert.id)];
    await kv.set("alerts", updated);
    return c.json(alert);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

app.patch(`${PREFIX}/alerts/:id`, async (c) => {
  try {
    const id = c.req.param("id");
    const patch = await c.req.json();
    const current = (await kv.get("alerts")) || [];
    const updated = current.map((a: any) => a.id === id ? { ...a, ...patch } : a);
    await kv.set("alerts", updated);
    const item = updated.find((a: any) => a.id === id);
    return c.json(item || { id, ...patch });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Scans endpoints
app.get(`${PREFIX}/scans`, async (c) => {
  try {
    const list = (await kv.get("scans")) || [];
    return c.json(list);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

app.post(`${PREFIX}/scans`, async (c) => {
  try {
    const record = await c.req.json();
    const current = (await kv.get("scans")) || [];
    const updated = [record, ...current.slice(0, 30)];
    await kv.set("scans", updated);
    return c.json(record);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

app.delete(`${PREFIX}/scans`, async (c) => {
  try {
    await kv.set("scans", []);
    return c.json({ cleared: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// ANPR Scan endpoint
app.post(`${PREFIX}/scan`, async (c) => {
  try {
    const body = await c.req.json();
    const prKey = Deno.env.get("PLATERECOGNIZER_API_KEY");

    let results: any[] = [];
    let processingTime = 120;
    const mode = prKey ? "real" : "demo";

    if (prKey && (body.imageUrl || body.imageBase64)) {
      const formData = new FormData();
      if (body.imageUrl) {
        formData.append("upload_url", body.imageUrl);
      } else {
        // Convert base64 to Blob
        const base64Clean = body.imageBase64.replace(/^data:image\/[a-z]+;base64,/, "");
        const binary = atob(base64Clean);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes], { type: "image/jpeg" });
        formData.append("upload", blob, body.filename || "plate.jpg");
      }
      formData.append("regions", "in");

      const t0 = Date.now();
      const prRes = await fetch("https://api.platerecognizer.com/v1/plate-reader/", {
        method: "POST",
        headers: { Authorization: `Token ${prKey}` },
        body: formData,
      });

      if (prRes.ok) {
        const data = await prRes.json();
        results = data.results || [];
        processingTime = Date.now() - t0;
      }
    }

    // Check blacklist matches
    const blacklist = ((await kv.get("blacklist")) || []) as any[];
    const detectedPlates = results.map((r: any) => r.plate?.toUpperCase());
    const matches = blacklist
      .filter((b: any) => detectedPlates.includes(b.plate.toUpperCase()))
      .map((b: any) => b.plate);

    const record = {
      id: `SCAN-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString("en-IN"),
      filename: body.filename || "scan.jpg",
      results,
      processingTime,
      blacklistMatches: matches,
      mode,
    };

    // Auto-save scan
    try {
      const currentScans = (await kv.get("scans")) || [];
      await kv.set("scans", [record, ...currentScans.slice(0, 30)]);
    } catch {}

    return c.json({
      results,
      processing_time: processingTime,
      timestamp: record.timestamp,
      blacklistMatches: matches,
      record,
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

Deno.serve(app.fetch);