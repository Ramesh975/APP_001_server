const Article = require('../models/Article');
const User = require('../models/User');
const { createNotification } = require('./notificationController');

// POST /api/articles/:id/like — protected
const toggleLike = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    const userId   = req.user._id;
    const likeIndex = article.likes.indexOf(userId);

    if (likeIndex > -1) {
      article.likes.splice(likeIndex, 1);
    } else {
      article.likes.push(userId);
      // Notify article author
      if (article.createdBy) {
        createNotification({
          recipient: article.createdBy,
          sender:    userId,
          type:      'article_liked',
          title:     'New Like',
          message:   `${req.user.name} liked your article "${article.headline.substring(0, 60)}"`,
          link:      `/article/${article._id}`,
        });
      }
    }

    await article.save();

    const { broadcastNotification } = require('../utils/socket');
    broadcastNotification('article_like_updated', {
      articleId: article._id,
      likesCount: article.likes.length,
    });

    res.json({
      message:    likeIndex > -1 ? 'Article unliked' : 'Article liked',
      likesCount: article.likes.length,
      isLiked:    likeIndex === -1,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/articles/:id/share — public
const incrementShare = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    article.sharesCount += 1;
    await article.save();
    res.json({ message: 'Share counter incremented', sharesCount: article.sharesCount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/articles/:id/comment — protected
const addComment = async (req, res) => {
  try {
    const { text, parentId } = req.body;
    if (!text) return res.status(400).json({ message: 'Comment text is required' });

    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    const comment = {
      user:      req.user._id,
      userName:  req.user.name,
      text,
      parentId:  parentId || null,
      createdAt: new Date(),
    };

    article.comments.push(comment);
    await article.save();

    // Notify article author or parent comment owner
    if (parentId) {
      const parentComment = article.comments.id(parentId);
      if (parentComment && parentComment.user.toString() !== req.user._id.toString()) {
        createNotification({
          recipient: parentComment.user,
          sender:    req.user._id,
          type:      'new_comment',
          title:     'New Reply',
          message:   `${req.user.name} replied to your comment: "${text.substring(0, 80)}"`,
          link:      `/article/${article._id}#comment-${parentComment._id}`,
        });
      }
    } else if (article.createdBy && article.createdBy.toString() !== req.user._id.toString()) {
      createNotification({
        recipient: article.createdBy,
        sender:    req.user._id,
        type:      'new_comment',
        title:     'New Comment',
        message:   `${req.user.name} commented on "${article.headline.substring(0, 60)}": "${text.substring(0, 80)}"`,
        link:      `/article/${article._id}#comments-section`,
      });
    }

    const { broadcastNotification } = require('../utils/socket');
    broadcastNotification('article_comment_updated', {
      articleId: article._id,
      comments: article.comments,
    });

    res.status(201).json({ message: 'Comment added successfully', comments: article.comments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// DELETE /api/articles/:id/comment/:commentId — protected
const deleteComment = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    const comment = article.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const isCommentOwner = comment.user.toString() === req.user._id.toString();
    const isArticleOwner = article.createdBy && article.createdBy.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isEditor = req.user.role === 'editor';

    const canDelete = isAdmin || isCommentOwner || (isEditor && isArticleOwner);

    if (!canDelete) {
      return res.status(403).json({ message: 'Not authorized to delete this comment' });
    }

    // Pull the comment
    article.comments.pull(req.params.commentId);
    
    // Cascading delete: pull any replies that reference this comment as parentId
    const replies = article.comments.filter(c => c.parentId && c.parentId.toString() === comment._id.toString());
    replies.forEach(r => article.comments.pull(r._id));

    await article.save();

    const { broadcastNotification } = require('../utils/socket');
    broadcastNotification('article_comment_updated', {
      articleId: article._id,
      comments: article.comments,
    });

    res.json({ message: 'Comment deleted successfully', comments: article.comments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/auth/follow/:editorId — protected
const toggleFollow = async (req, res) => {
  try {
    const editorId = req.params.editorId;
    if (editorId === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot follow yourself' });
    }

    const editor = await User.findById(editorId);
    if (!editor) return res.status(404).json({ message: 'Editor not found' });

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const followIndex = user.following.indexOf(editorId);
    let isFollowing = false;

    if (followIndex > -1) {
      user.following.splice(followIndex, 1);
      editor.followersCount = Math.max(0, editor.followersCount - 1);
    } else {
      user.following.push(editorId);
      editor.followersCount += 1;
      isFollowing = true;

      // Notify the followed editor
      createNotification({
        recipient: editorId,
        sender:    req.user._id,
        type:      'new_follower',
        title:     'New Follower',
        message:   `${req.user.name} started following you`,
        link:      `/profile/${req.user._id}`,
      });
    }

    await Promise.all([user.save(), editor.save()]);

    const { broadcastNotification } = require('../utils/socket');
    broadcastNotification('author_follower_updated', {
      authorId: editorId,
      followersCount: editor.followersCount,
    });

    res.json({
      message:        isFollowing ? 'Followed successfully' : 'Unfollowed successfully',
      isFollowing,
      followersCount: editor.followersCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { toggleLike, incrementShare, addComment, deleteComment, toggleFollow };
