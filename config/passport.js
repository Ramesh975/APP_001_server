const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

const GOOGLE_CONFIGURED =
  process.env.GOOGLE_CLIENT_ID &&
  !process.env.GOOGLE_CLIENT_ID.startsWith('your_google');

if (!GOOGLE_CONFIGURED) {
  console.warn('⚠️  Google OAuth is NOT configured — GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing in .env');
  console.warn('   To enable: https://console.cloud.google.com → Credentials → OAuth 2.0 Client ID');
} else {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${process.env.SERVER_URL || 'http://localhost:5000'}/api/auth/google/callback`,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          const name = profile.displayName;
          const avatar = profile.photos?.[0]?.value || '';
          const googleId = profile.id;

          let user = await User.findOne({ $or: [{ googleId }, { email }] });

          if (user) {
            if (!user.googleId) {
              user.googleId = googleId;
              user.avatar = avatar;
              user.isEmailVerified = true;
              await user.save();
            }
          } else {
            user = await User.create({
              name,
              email,
              googleId,
              avatar,
              isEmailVerified: true,
              role: 'editor',
            });
          }

          return done(null, user);
        } catch (error) {
          return done(error, null);
        }
      }
    )
  );
}

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  const user = await User.findById(id);
  done(null, user);
});

module.exports = { passport, GOOGLE_CONFIGURED };

