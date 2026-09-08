import mongoose from 'mongoose';

export const COMMENT_MAX_CONTENT_LENGTH = 2000;

const commentSchema = new mongoose.Schema(
    {
        task: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Task',
            required: [true, 'Task reference is required'],
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'User reference is required'],
            index: true,
        },
        content: {
            type: String,
            required: [true, 'Comment content is required'],
            trim: true,
            minlength: [1, 'Comment content cannot be empty'],
            maxlength: [COMMENT_MAX_CONTENT_LENGTH, `Comment content cannot exceed ${COMMENT_MAX_CONTENT_LENGTH} characters`],
        },
    },
    {
        timestamps: true,
    },
);

commentSchema.index({ task: 1, createdAt: -1 });

export default mongoose.model('Comment', commentSchema);
