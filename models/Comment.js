const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  postId: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', default: null },
  content: { type: String, required: true },
  author: { type: String, required: true },
  authorId: { type: String, required: true },
  authorAvatar: { type: String, default: null },
  likes: { type: Number, default: 0 },
  likedBy: { type: [String], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('Comment', commentSchema);
