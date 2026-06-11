const Article = require('../models/Article');
const { uploadImage, deleteImage } = require('../utils/cloudinary');

// GET /api/articles/search?q=query — public full-text search
const searchArticles = async (req, res) => {
  try {
    const { q = '', category, page = 1, limit = 12 } = req.query;
    if (!q.trim()) return res.json({ articles: [], total: 0 });

    const filter = { status: 'published' };
    if (category && category !== 'All') filter.category = category;

    // Regex-based search across headline, excerpt, body, author
    const regex = new RegExp(q.trim(), 'i');
    const searchFilter = {
      ...filter,
      $or: [
        { headline: regex },
        { excerpt: regex },
        { author: regex },
        { category: regex },
      ],
    };

    const skip = (Number(page) - 1) * Number(limit);
    const [articles, total] = await Promise.all([
      Article.find(searchFilter)
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate('createdBy', 'name avatar'),
      Article.countDocuments(searchFilter),
    ]);

    res.json({ articles, total, query: q });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getArticles = async (req, res) => {
  try {
    const { category, featured, page = 1, limit = 20 } = req.query;
    const filter = { status: 'published' };

    if (category && category !== 'All') filter.category = category;
    if (featured === 'true') filter.featured = true;

    const skip = (Number(page) - 1) * Number(limit);

    const [articles, total] = await Promise.all([
      Article.find(filter)
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate('createdBy', 'name avatar followersCount'),
      Article.countDocuments(filter),
    ]);

    res.json({ articles, total, page: Number(page), limit: Number(limit) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/articles/:id — public
const getArticle = async (req, res) => {
  try {
    const article = await Article.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewsCount: 1 } },
      { new: true }
    ).populate('createdBy', 'name avatar followersCount');
    if (!article) return res.status(404).json({ message: 'Article not found' });
    res.json(article);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/articles — protected
const createArticle = async (req, res) => {
  try {
    const articleData = { ...req.body, createdBy: req.user._id };
    let article = await Article.create(articleData);
    
    if (article.status === 'published') {
      article = await article.populate('createdBy', 'name avatar');
      const { broadcastNotification } = require('../utils/socket');
      broadcastNotification('breaking_news', {
        type: 'publish',
        article,
      });
    }
    
    res.status(201).json(article);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// PUT /api/articles/:id — protected
const updateArticle = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    if (req.user.role !== 'admin' && article.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this article' });
    }

    // Update fields
    Object.assign(article, req.body);
    article.updatedAt = new Date();
    await article.save();
    
    const populated = await article.populate('createdBy', 'name avatar');

    if (populated.status === 'published') {
      const { broadcastNotification } = require('../utils/socket');
      broadcastNotification('breaking_news', {
        type: 'update',
        article: populated,
      });
    }

    res.json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// DELETE /api/articles/:id — protected
const deleteArticle = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    if (req.user.role !== 'admin' && article.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this article' });
    }

    // Delete cover image from Cloudinary if present
    if (article.coverImage?.publicId) {
      await deleteImage(article.coverImage.publicId);
    }

    await article.deleteOne();
    res.json({ message: 'Article deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PATCH /api/articles/:id/publish — toggle publish/draft
const togglePublish = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    if (req.user.role !== 'admin' && article.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to publish/unpublish this article' });
    }

    article.status = article.status === 'published' ? 'draft' : 'published';
    if (article.status === 'published') {
      article.publishedAt = new Date();
    }
    await article.save();
    
    // Populate before broadcast
    const populated = await article.populate('createdBy', 'name avatar');
    
    const { broadcastNotification } = require('../utils/socket');
    broadcastNotification('breaking_news', {
      type: populated.status === 'published' ? 'publish' : 'retract',
      article: populated,
    });
    
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/articles/upload-image — protected
const uploadCoverImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }
    const result = await uploadImage(req.file.buffer);
    res.json({ url: result.secure_url, publicId: result.public_id });
  } catch (error) {
    res.status(500).json({ message: 'Image upload failed: ' + error.message });
  }
};

// GET /api/articles/count — public count of published articles
const getPublishedCount = async (req, res) => {
  try {
    const count = await Article.countDocuments({ status: 'published' });
    res.json({ count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getArticles,
  getArticle,
  searchArticles,
  createArticle,
  updateArticle,
  deleteArticle,
  togglePublish,
  uploadCoverImage,
  getPublishedCount,
};
