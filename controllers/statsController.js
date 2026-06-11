const Article = require('../models/Article');
const User = require('../models/User');

// GET /api/articles/stats/editor — protected (Editor/Admin only)
const getEditorStats = async (req, res) => {
  try {
    const userId = req.user._id;

    // Fetch articles written by this editor
    const articles = await Article.find({ createdBy: userId });

    const totalArticles = articles.length;
    const publishedCount = articles.filter(a => a.status === 'published').length;
    const draftCount = totalArticles - publishedCount;

    let totalLikes = 0;
    let totalShares = 0;
    let totalViews = 0;
    const recentFeedback = [];

    articles.forEach(article => {
      totalLikes += article.likes.length;
      totalShares += article.sharesCount;
      totalViews += (article.viewsCount || 0);

      article.comments.forEach(comment => {
        recentFeedback.push({
          commentId: comment._id,
          userName: comment.userName,
          text: comment.text,
          createdAt: comment.createdAt,
          articleId: article._id,
          articleHeadline: article.headline,
        });
      });
    });

    // Sort recent feedback comments by date descending
    recentFeedback.sort((a, b) => b.createdAt - a.createdAt);

    // Fetch fresh editor followersCount from DB
    const editorUser = await User.findById(userId);
    const followersCount = editorUser ? editorUser.followersCount : 0;

    const editorArticlesList = articles.map(a => ({
      id: a._id,
      headline: a.headline,
      category: a.category,
      status: a.status,
      viewsCount: a.viewsCount || 0,
      likesCount: a.likes.length,
      sharesCount: a.sharesCount,
      commentsCount: a.comments.length,
      createdAt: a.createdAt,
    }));

    res.json({
      stats: {
        totalArticles,
        publishedCount,
        draftCount,
        totalLikes,
        totalShares,
        totalViews,
        followersCount,
      },
      recentFeedback, // Return all comments so details modal can display all
      articles: editorArticlesList,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/articles/stats/admin — protected (Admin only)
const getAdminStats = async (req, res) => {
  try {
    // 1. Total active users (all registered readers + writers)
    const totalUsers = await User.countDocuments({});

    // 2. Fetch all articles with author details
    const articles = await Article.find({}).populate('createdBy', 'name role followersCount');
    const totalArticles = articles.length;

    // Calculate global total views
    let globalViews = 0;
    articles.forEach(a => {
      globalViews += (a.viewsCount || 0);
    });

    // 3. Fetch all users who are editors or admins
    const users = await User.find({ role: { $in: ['admin', 'editor'] } });

    // 4. Map statistics per editor
    const editorsStats = users.map(user => {
      const editorArticles = articles.filter(a => a.createdBy && a.createdBy._id.toString() === user._id.toString());
      const articleCount = editorArticles.length;
      const publishedCount = editorArticles.filter(a => a.status === 'published').length;

      let totalLikes = 0;
      let totalShares = 0;
      let totalViews = 0;

      editorArticles.forEach(a => {
        totalLikes += a.likes.length;
        totalShares += a.sharesCount;
        totalViews += (a.viewsCount || 0);
      });

      return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        followersCount: user.followersCount,
        articleCount,
        publishedCount,
        totalLikes,
        totalShares,
        totalViews,
      };
    });

    // 5. Calculate Top 10 Articles based on engagement (Likes + Shares + Views)
    const topArticles = articles
      .map(a => {
        const score = a.likes.length * 3 + a.sharesCount * 1.5 + (a.viewsCount || 0) * 0.5;
        return {
          id: a._id,
          headline: a.headline,
          category: a.category,
          authorName: a.createdBy ? a.createdBy.name : 'Unknown',
          likesCount: a.likes.length,
          sharesCount: a.sharesCount,
          viewsCount: a.viewsCount || 0,
          score,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    res.json({
      stats: {
        totalUsers,
        totalArticles,
        totalViews: globalViews,
      },
      editors: editorsStats,
      topArticles,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getEditorStats,
  getAdminStats,
};
