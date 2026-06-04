import express from "express";
import {
  createMemo,
  deleteMemoById,
  getMemoById,
  getMemos,
  updateMemoById
} from "../db.js";

const router = express.Router();

function sendSuccess(res, data, status = 200) {
  res.status(status).json({ success: true, data });
}

function sendError(res, message, status = 400) {
  res.status(status).json({ success: false, message });
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeMemoBody(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const imageUrl =
    typeof body.image_url === "string" && body.image_url.trim()
      ? body.image_url.trim()
      : null;

  return {
    title,
    content,
    pinned: Boolean(body.pinned),
    imageUrl
  };
}

router.get("/", (req, res) => {
  const limit = Number(req.query.limit);
  const options = {
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 50,
    sort: req.query.sort === "ASC" ? "ASC" : "DESC",
    q: req.query.q
  };

  getMemos(options, (err, rows) => {
    if (err) return sendError(res, "db error", 500);
    return sendSuccess(res, rows);
  });
});

router.post("/", (req, res) => {
  const memo = normalizeMemoBody(req.body ?? {});

  if (!memo.title) {
    return sendError(res, "title is required", 400);
  }

  createMemo(memo, (err, id) => {
    if (err) return sendError(res, "db error", 500);
    return sendSuccess(res, { id, ...memo, image_url: memo.imageUrl }, 201);
  });
});

router.get("/:id", (req, res) => {
  const id = parseId(req.params.id);

  if (!id) {
    return sendError(res, "invalid id", 400);
  }

  getMemoById(id, (err, row) => {
    if (err) return sendError(res, "db error", 500);
    if (!row) return sendError(res, "memo not found", 404);
    return sendSuccess(res, row);
  });
});

router.put("/:id", (req, res) => {
  const id = parseId(req.params.id);
  const memo = normalizeMemoBody(req.body ?? {});

  if (!id) {
    return sendError(res, "invalid id", 400);
  }

  if (!memo.title) {
    return sendError(res, "title is required", 400);
  }

  updateMemoById(id, memo, (err, changes) => {
    if (err) return sendError(res, "db error", 500);
    if (changes === 0) return sendError(res, "memo not found", 404);
    return sendSuccess(res, { id, updated: changes });
  });
});

router.delete("/:id", (req, res) => {
  const id = parseId(req.params.id);

  if (!id) {
    return sendError(res, "invalid id", 400);
  }

  deleteMemoById(id, (err, changes) => {
    if (err) return sendError(res, "db error", 500);
    if (changes === 0) return sendError(res, "memo not found", 404);
    return sendSuccess(res, { id, deleted: changes });
  });
});

export default router;
