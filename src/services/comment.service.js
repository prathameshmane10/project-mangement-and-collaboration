import mongoose from 'mongoose';
import Comment, { COMMENT_MAX_CONTENT_LENGTH } from '../models/Comment.js';
import { TaskService } from './task.service.js';
import { ApiError } from '../utils/ApiError.js';

const ELEVATED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN']);
const COMMENT_USER_FIELDS = 'firstName lastName email role';

const sameId = (left, right) =>
    left != null && right != null && left.toString() === right.toString();

const ensureObjectId = (value, label) => {
    if (!mongoose.Types.ObjectId.isValid(value)) {
        throw new ApiError(400, `Invalid ${label}`);
    }
};

const normalizeContent = (content) => {
    if (typeof content !== 'string' || content.trim().length === 0) {
        throw new ApiError(400, 'Comment content is required');
    }

    const normalizedContent = content.trim();
    if (normalizedContent.length > COMMENT_MAX_CONTENT_LENGTH) {
        throw new ApiError(400, `Comment content cannot exceed ${COMMENT_MAX_CONTENT_LENGTH} characters`);
    }
    return normalizedContent;
};

const parsePositiveInteger = (value, field, fallback, maximum) => {
    if (value === undefined) {
        return fallback;
    }
    if (typeof value !== 'string' && typeof value !== 'number') {
        throw new ApiError(400, `${field} must be a positive integer`);
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
        throw new ApiError(400, `${field} must be an integer between 1 and ${maximum}`);
    }
    return parsed;
};

const populateCommentUser = (comment) =>
    comment.populate('user', COMMENT_USER_FIELDS);

const assertCanModifyComment = (comment, currentUser) => {
    if (sameId(comment.user, currentUser._id) || ELEVATED_ROLES.has(currentUser.role)) {
        return;
    }
    throw new ApiError(403, 'You do not have permission to modify this comment');
};

export class CommentService {
    static async createComment(taskId, content, currentUser) {
        ensureObjectId(taskId, 'task ID');
        await TaskService.getTaskById(taskId, currentUser);

        const comment = await Comment.create({
            task: taskId,
            user: currentUser._id,
            content: normalizeContent(content),
        });

        return populateCommentUser(comment);
    }

    static async getTaskComments(taskId, queryParams, currentUser) {
        ensureObjectId(taskId, 'task ID');
        await TaskService.getTaskById(taskId, currentUser);

        const page = parsePositiveInteger(queryParams.page, 'page', 1, Number.MAX_SAFE_INTEGER);
        const limit = parsePositiveInteger(queryParams.limit, 'limit', 10, 100);
        const skip = (page - 1) * limit;
        const query = { task: taskId };

        const [comments, totalComments] = await Promise.all([
            Comment.find(query)
                .populate('user', COMMENT_USER_FIELDS)
                .sort('-createdAt')
                .skip(skip)
                .limit(limit)
                .lean(),
            Comment.countDocuments(query),
        ]);
        const totalPages = Math.ceil(totalComments / limit);

        return {
            comments,
            pagination: {
                totalComments,
                totalPages,
                currentPage: page,
                limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1,
            },
        };
    }

    static async updateComment(commentId, content, currentUser) {
        ensureObjectId(commentId, 'comment ID');
        const comment = await Comment.findById(commentId);
        if (!comment) {
            throw new ApiError(404, 'Comment not found');
        }

        await TaskService.getTaskById(comment.task, currentUser);
        assertCanModifyComment(comment, currentUser);

        comment.content = normalizeContent(content);
        await comment.save();
        return populateCommentUser(comment);
    }

    static async deleteComment(commentId, currentUser) {
        ensureObjectId(commentId, 'comment ID');
        const comment = await Comment.findById(commentId);
        if (!comment) {
            throw new ApiError(404, 'Comment not found');
        }

        await TaskService.getTaskById(comment.task, currentUser);
        assertCanModifyComment(comment, currentUser);

        await comment.deleteOne();
        return { deletedCommentId: comment._id };
    }
}
