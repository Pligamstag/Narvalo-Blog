/**
 * routes/postRoutes.js
 * FIX : DELETE et PUT vérifient que req.admin.uid === post.authorId
 *       POST enregistre authorId + authorEmail depuis le token vérifié
 */

const express = require('express');
const Post    = require('../models/Post');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

/* ─────────────────────────────────────────
   GET /api/posts
   Liste paginée. Filtre publishedAt si non admin.
───────────────────────────────────────── */
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 9, sort = '-publishedAt', category, search } = req.query;
    const filter  = {};
    const isAdmin = req.headers.authorization?.startsWith('Bearer');

    if (!isAdmin) filter.publishedAt = { $lte: new Date() };
    if (category && category !== 'all') filter.category = category;
    if (search) {
      filter.$or = [
        { title:   { $regex: search, $options: 'i' } },
        { author:  { $regex: search, $options: 'i' } },
        { summary: { $regex: search, $options: 'i' } },
      ];
    }

    const total = await Post.countDocuments(filter);
    const posts = await Post.find(filter)
      .sort(sort)
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .select('-content');

    res.json({ posts, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

/* ─────────────────────────────────────────
   GET /api/posts/:id
───────────────────────────────────────── */
router.get('/:id', async (req, res) => {
  try {
    const post    = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post introuvable.' });

    const isAdmin = req.headers.authorization?.startsWith('Bearer');
    if (!isAdmin && post.publishedAt > new Date()) {
      return res.status(404).json({ message: 'Post introuvable.' });
    }

    res.json(post);
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ message: 'Post introuvable.' });
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

/* ─────────────────────────────────────────
   POST /api/posts
   Création — enregistre authorId depuis le token vérifié
───────────────────────────────────────── */
router.post('/', protect, async (req, res) => {
  try {
    const { title, author, category, summary, content, publishedAt } = req.body;

    const post = new Post({
      title,
      author,
      authorId:    req.admin.uid,   // toujours depuis le token, jamais depuis le body
      authorEmail: req.admin.email,
      category,
      summary,
      content,
      publishedAt: publishedAt || new Date(),
    });

    await post.save();
    res.status(201).json(post);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(err.errors).map(e => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

/* ─────────────────────────────────────────
   PUT /api/posts/:id
   Modification — réservée à l'auteur du post
───────────────────────────────────────── */
router.put('/:id', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post introuvable.' });

    // Seul l'auteur peut modifier son post
    if (post.authorId !== req.admin.uid) {
      return res.status(403).json({ message: 'Vous ne pouvez modifier que vos propres posts.' });
    }

    const { title, author, category, summary, content, publishedAt } = req.body;
    const updated = await Post.findByIdAndUpdate(
      req.params.id,
      { title, author, category, summary, content, publishedAt },
      { new: true, runValidators: true }
    );

    res.json(updated);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(err.errors).map(e => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

/* ─────────────────────────────────────────
   DELETE /api/posts/:id
   Suppression — réservée à l'auteur du post
───────────────────────────────────────── */
router.delete('/:id', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post introuvable.' });

    // Seul l'auteur peut supprimer son post
    if (post.authorId !== req.admin.uid) {
      return res.status(403).json({ message: 'Vous ne pouvez supprimer que vos propres posts.' });
    }

    await post.deleteOne();
    res.json({ message: 'Post supprimé avec succès.', id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

/* ─────────────────────────────────────────
   POST /api/posts/:id/like
   Toggle like par IP
───────────────────────────────────────── */
router.post('/:id/like', async (req, res) => {
  try {
    const ip      = req.ip || 'unknown';
    const likerId = Buffer.from(ip).toString('base64');

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post introuvable.' });

    if (!post.likes) post.likes = [];

    if (post.likes.includes(likerId)) {
      post.likes = post.likes.filter(l => l !== likerId);
      liked = false;
    } else {
      post.likes.push(likerId);
      liked = true;
    }

    await post.save();

    // ⚡ Émettre l'événement à TOUS les clients connectés
    const io = req.app.get('io');
    io.emit('like_update', {
      postId: req.params.id,
      likes: post.likes.length,
      liked: liked
    });

    res.json({ likes: post.likes.length, liked });

  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});
