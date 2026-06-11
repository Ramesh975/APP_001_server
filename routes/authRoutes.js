const express = require('express');
const router = express.Router();
const { passport, GOOGLE_CONFIGURED } = require('../config/passport');
const {
  register,
  verifyEmail,
  login,
  resendVerification,
  getMe,
  googleCallback,
} = require('../controllers/authController');
const {
  updateProfile,
  updatePassword,
  deleteAccount,
  uploadAvatar,
} = require('../controllers/userController');
const { toggleFollow } = require('../controllers/interactController');
const { getPublicProfile } = require('../controllers/profileController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Email/password auth
router.post('/register', register);
router.post('/login', login);
router.get('/verify-email/:token', verifyEmail);
router.post('/resend-verification', resendVerification);
router.get('/me', protect, getMe);

// User settings & account management
router.put('/profile', protect, updateProfile);
router.put('/password', protect, updatePassword);
router.delete('/account', protect, deleteAccount);
router.post('/upload-avatar', protect, upload.single('image'), uploadAvatar);
router.post('/follow/:editorId', protect, toggleFollow);
router.get('/profile/:userId', getPublicProfile); // public

// Google OAuth — only register routes if credentials are configured
if (GOOGLE_CONFIGURED) {
  router.get(
    '/google',
    passport.authenticate('google', { scope: ['profile', 'email'], session: false })
  );
  router.get(
    '/google/callback',
    passport.authenticate('google', {
      failureRedirect: `${process.env.CLIENT_URL}/login?error=google_failed`,
      session: false,
    }),
    googleCallback
  );
} else {
  // Return a clear 503 if Google OAuth is hit but not configured
  router.get('/google', (req, res) => {
    res.status(503).json({
      message: 'Google OAuth is not configured on this server. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to server/.env',
    });
  });
}

module.exports = router;
