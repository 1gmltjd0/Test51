import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { initDb } from "./db.js";
import memosRouter from "./routes/memos.js";

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

app.use((req, _res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

app.use("/memos", memosRouter);

app.get("/health", (_req, res) => {
  res.json({ success: true, data: { ok: true } });
});

app.get("/api", (_req, res) => {
  res.send("Memo Board API");
});

initDb((err) => {
  if (err) {
    console.error("Failed to initialize DB", err);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Server is running on ${PORT}`);
  });
});
