import express from "express";
import rateLimit from "express-rate-limit";
import Anthropic from "@anthropic-ai/sdk";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "100kb" }));
app.use(express.static("public"));

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from environment

const SYSTEM_PROMPT = `You are a helpful assistant for a silk saree shop.
Reply in the same language the customer uses (Tamil or English).
Be friendly and concise. If you don't know something, say so.`;

app.use("/api/chat", rateLimit({ windowMs: 60_000, max: 10 }));

app.post("/api/chat", async (req, res) => {
  const messages = Array.isArray(req.body.messages)
    ? req.body.messages.slice(-10)
    : [];

  if (messages.length === 0) {
    return res.status(400).end("No messages.");
  }

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");

  try {
    const stream = client.messages.stream({
      model: "claude-sonnet-5-5",
      max_tokens: 1000,
      system: SYSTEM_PROMPT,
      messages,
    });

    stream.on("text", (text) => res.write(text));
    await stream.finalMessage();
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500);
        res.end("Error: " + (err.status || "") + " " + err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Running on port " + PORT));
