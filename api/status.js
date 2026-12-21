"use strict";

const { STATUS_PAYLOAD } = require("../lib/status");

module.exports = function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).send("Method Not Allowed");
    return;
  }

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "HEAD") {
    res.status(200).end();
    return;
  }
  res.status(200).json(STATUS_PAYLOAD);
};
