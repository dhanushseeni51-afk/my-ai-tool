import express from "express";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "100kb" }));
app.use(express.static("public"));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";

const SYSTEM_PROMPT = `You are a helpful assistant for a silk saree shop.
Reply in the same language the customer uses (Tamil or English).
Be friendly and concise. If you don't know something, say so.`;

app.use("/api/chat", rateLimit({ windowMs: 60_000, max: 10 }));

app.post("/api/chat", async (req, res) => {
  const history = Array.isArray(req.body.messages)
    ? req.body.messages.slice(-10)
    : [];

  const contents = history.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: String(m.content) }],
  }));

  while (contents.length && contents[0].role !== "user") contents.shift();

  if (contents.length === 0) {
    return res.status(400).end("No messages.");

  }

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");

  try {
    const stream = await ai.models.generateContentStream({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        maxOutputTokens: 2048,
      },
    });

    for await (const chunk of stream) {
      if (chunk.text) res.write(chunk.text);
    }
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500);
    res.end("Error: " + (err.status || "") + " " + err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Running on port " + PORT));
