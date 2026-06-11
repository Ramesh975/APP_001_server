const mongoose = require('mongoose');

const articleSchema = new mongoose.Schema(
  {
    headline: {
      type: String,
      required: [true, 'Headline is required'],
      maxlength: [200, 'Headline cannot exceed 200 characters'],
      trim: true,
    },
    excerpt: {
      type: String,
      required: [true, 'Excerpt is required'],
      maxlength: [300, 'Excerpt cannot exceed 300 characters'],
      trim: true,
    },
    body: {
      type: String,
      required: [true, 'Article body is required'],
    },
    author: {
      type: String,
      required: [true, 'Author is required'],
      trim: true,
    },
    readTime: {
      type: Number,
      default: 1,
    },
    category: {
      type: String,
      enum: ['World', 'Politics', 'Tech', 'Business', 'Climate', 'Culture'],
      required: [true, 'Category is required'],
    },
    featured: {
      type: Boolean,
      default: false,
    },
    coverImage: {
      url: {
        type: String,
        default: '',
        validate: {
          validator: function (v) {
            if (!v) return true;
            return !v.startsWith('blob:') && !v.startsWith('data:');
          },
          message: 'Cover image URL cannot be a temporary local blob or data URL.',
        },
      },
      publicId: { type: String, default: '' },
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
    publishedAt: {
      type: Date,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    // Interactivity fields
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    sharesCount: {
      type: Number,
      default: 0,
    },
    viewsCount: {
      type: Number,
      default: 0,
    },
    comments: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        userName: {
          type: String,
          required: true,
        },
        text: {
          type: String,
          required: true,
        },
        parentId: {
          type: mongoose.Schema.Types.ObjectId,
          default: null,
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

// Auto-calculate read time from body word count before save
// Mongoose 9: do NOT use next() parameter for pre-save hooks
articleSchema.pre('save', function () {
  if (this.isModified('body')) {
    const plainText = this.body.replace(/<[^>]*>/g, '');
    const wordCount = plainText.split(/\s+/).filter(Boolean).length;
    this.readTime = Math.max(1, Math.ceil(wordCount / 200));
  }
});

// Index for common queries
articleSchema.index({ status: 1, category: 1 });
articleSchema.index({ featured: 1, status: 1 });
articleSchema.index({ publishedAt: -1 });

module.exports = mongoose.model('Article', articleSchema);
