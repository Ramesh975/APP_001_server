const express = require('express');
const router = express.Router();

const {
  getNotifications,
  markAllRead,
  markRead,
  deleteNotification,
  getMyComments,
} = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');

router.get('/',              protect, getNotifications);
router.patch('/read-all',    protect, markAllRead);
router.patch('/:id/read',    protect, markRead);
router.delete('/:id',        protect, deleteNotification);
router.get('/my-comments',   protect, getMyComments);

module.exports = router;
