const express = require("express");
const crypto = require('crypto');
const db = require('./db');
const winston = require('winston');


const app = express();
const port = 3000;
app.use(express.json());

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  defaultMeta: { service: 'user-service' },
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});


pool = db.connectDB()


app.post("/shorten", async (req, res) => {
  const { url } = req.body;
  const reqId = Math.random().toString(36).substr(2, 9);
  if (!url) {
    logger.error("Missing URL in request", { reqId });
    return res.status(400).json({ error: "longUrl is required" });
  }
  logger.info("Incoming Request POST /shorten", { reqId, url });
  try {
    const shortCode = crypto
      .randomBytes(4)
      .toString("base64url")
      .substring(0, 6);
    const query = `INSERT INTO urls (long_url, short_code)
                    VALUES($1, $2)
                    RETURNING short_code, long_url`;

    const result = await pool.query(query, [url, shortCode]);
    logger.info("URL shortened successfully", { reqId, shortCode, url });
    return res.status(200).json({ message: "url shortner successful" });
  } catch (error) {
    logger.error("Request Crashed POST /shorten", {
      reqId,
      url,
      error: error.message,
    });
    return res.status(500).json({ error: "internal error" });
  }
});
app.get("/shorten", async (req, res) => {
  const reqId = Math.random().toString(36).substr(2, 9);
  logger.info("Incoming Request GET /shorten", { reqId });
  try {
    const result = await pool.query("SELECT short_code, long_url FROM urls");
    logger.info("Retrieved all short codes", {
      reqId,
      count: result.rows.length,
    });
    return res.status(200).json(result.rows);
  } catch (error) {
    logger.error("Request Crashed GET /shorten", {
      reqId,
      error: error.message,
    });
    return res.status(500).json({ error: "internal error" });
  }
});
app.get("/:shortCode", async (req, res) => {
  const { shortCode } = req.params;
  const reqId = Math.random().toString(36).substr(2, 9);
  logger.info("Incoming Request GET /:shortCode", { reqId, shortCode });
  try {
    const result = await pool.query(
      "SELECT long_url FROM urls WHERE short_code = $1",
      [shortCode],
    );
    if (result.rows.length === 0) {
      logger.warn("Short code not found", { reqId, shortCode });
      return res.status(404).json({ error: "shortcode not found" });
    }
    const longUrl = result.rows[0].long_url;
    logger.info("Redirecting short code", { reqId, shortCode, longUrl });
    return res.redirect(longUrl);
  } catch (error) {
    logger.error("Request Crashed GET /:shortCode", {
      reqId,
      shortCode,
      error: error.message,
    });
    return res.status(500).json({ error: "internal error" });
  }
});
app.get("/health", (req, res) => {
  res.status(200).json({ status: "UP", timestamp: new Date() });
});



app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
