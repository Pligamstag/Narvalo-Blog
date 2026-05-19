/**
 * models/Post.js
 * FIX : ajout de authorId (UID Firebase) et likes dans le schéma
 */

const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  author:      { type: String, required: true },
  authorId:    { type: String, required: true }, // UID Firebase — sert à vérifier la suppression
  authorEmail: { type: String, required: true }, // Email Firebase — informatif
  category:    { type: String, required: true },
  summary:     { type: String, required: true },
  content:     { type: String, required: true },
  publishedAt: { type: Date, default: Date.now },
  views:       { type: Number, default: 0 },
  likes:       { type: [String], default: [] }, // tableau d'IP encodées en base64
}, { timestamps: true });

module.exports = mongoose.model('Post', postSchema);
