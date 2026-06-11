const express = require('express');
const router = express.Router();
const {
  getArticles,
  getArticle,
  searchArticles,
  createArticle,
  updateArticle,
  deleteArticle,
  togglePublish,
  uploadCoverImage,
  getPublishedCount,
} = require('../controllers/articleController');
const {
  toggleLike,
  incrementShare,
  addComment,
  deleteComment,
} = require('../controllers/interactController');
const {
  getEditorStats,
  getAdminStats,
} = require('../controllers/statsController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Statistics (placed above /:id to avoid path conflicts)
router.get('/stats/editor', protect, getEditorStats);
router.get('/stats/admin', protect, adminOnly, getAdminStats);

// Public routes
router.get('/',        getArticles);
router.get('/count',   getPublishedCount);
router.get('/search',  searchArticles);
router.get('/:id',     getArticle);

// Protected routes
router.post('/', protect, createArticle);
router.put('/:id', protect, updateArticle);
router.delete('/:id', protect, deleteArticle);
router.patch('/:id/publish', protect, togglePublish);
router.post('/upload-image', protect, upload.single('image'), uploadCoverImage);

// Interactivity routes
router.post('/:id/like', protect, toggleLike);
router.post('/:id/share', incrementShare); // Public
router.post('/:id/comment', protect, addComment);
router.delete('/:id/comment/:commentId', protect, deleteComment);

module.exports = router;
