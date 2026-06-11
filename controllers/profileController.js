const User = require('../models/User');
const Article = require('../models/Article');

// GET /api/auth/profile/:userId — public
const getPublicProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select(
      'name email avatar role followersCount following createdAt'
    );
    if (!user) return res.status(404).json({ message: 'Profile not found' });

    // Get their published articles
    const articles = await Article.find({ createdBy: req.params.userId, status: 'published' })
      .select('headline excerpt category coverImage publishedAt likes sharesCount viewsCount readTime')
      .sort({ publishedAt: -1 })
      .limit(20);

    // Engagement totals
    let totalLikes = 0, totalViews = 0, totalShares = 0;
    articles.forEach((a) => {
      totalLikes  += a.likes.length;
      totalViews  += a.viewsCount || 0;
      totalShares += a.sharesCount;
    });

    res.json({
      profile: {
        _id: user._id,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
        followersCount: user.followersCount,
        followingCount: user.following?.length || 0,
        memberSince: user.createdAt,
      },
      articles,
      stats: { totalLikes, totalViews, totalShares, publishedCount: articles.length },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getPublicProfile };
