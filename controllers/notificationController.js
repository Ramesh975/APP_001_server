const Notification = require('../models/Notification');
const Article = require('../models/Article');
const { sendNotificationToUser } = require('../utils/socket');

// Helper to create a notification safely (no throw)
const createNotification = async (data) => {
  try {
    // Don't notify yourself
    if (data.recipient && data.sender && data.recipient.toString() === data.sender.toString()) return;
    const notification = await Notification.create(data);
    
    // Populate sender details for Socket.io push
    const populated = await Notification.findById(notification._id)
      .populate('sender', 'name avatar');
      
    sendNotificationToUser(data.recipient.toString(), populated);
  } catch (e) {
    // silent
  }
};

// GET /api/notifications — protected
const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('sender', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = notifications.filter((n) => !n.read).length;
    res.json({ notifications, unreadCount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PATCH /api/notifications/read-all — mark all as read
const markAllRead = async (req, res) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, read: false }, { read: true });
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PATCH /api/notifications/:id/read — mark single read
const markRead = async (req, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { read: true }
    );
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// DELETE /api/notifications/:id — delete single
const deleteNotification = async (req, res) => {
  try {
    await Notification.findOneAndDelete({ _id: req.params.id, recipient: req.user._id });
    res.json({ message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/notifications/my-comments — all comments this user made
const getMyComments = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find all articles that have a comment from this user
    const articles = await Article.find({ 'comments.user': userId })
      .select('headline _id category coverImage comments publishedAt author')
      .sort({ 'comments.createdAt': -1 });

    // Flatten + filter only this user's comments
    const myComments = [];
    articles.forEach((article) => {
      article.comments
        .filter((c) => c.user.toString() === userId.toString())
        .forEach((comment) => {
          myComments.push({
            commentId: comment._id,
            text: comment.text,
            createdAt: comment.createdAt,
            articleId: article._id,
            articleHeadline: article.headline,
            articleCategory: article.category,
            articleCover: article.coverImage?.url || '',
            articleAuthor: article.author,
          });
        });
    });

    // Sort newest first
    myComments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ comments: myComments, total: myComments.length });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createNotification,
  getNotifications,
  markAllRead,
  markRead,
  deleteNotification,
  getMyComments,
};
