import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { COMMENT_MAX_CONTENT_LENGTH } from '../../models/Comment.js';

const validationError = (errors) => new ApiError(400, 'Validation failed', errors);

const isPlainObject = (value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

const validateObjectId = (value, field) => {
    if (!mongoose.Types.ObjectId.isValid(value)) {
        throw validationError([{ field, message: `Invalid ${field} format` }]);
    }
};

const validateContentBody = (req) => {
    if (!isPlainObject(req.body)) {
        throw validationError([{ field: 'body', message: 'Request body must be a JSON object' }]);
    }

    const fields = Object.keys(req.body);
    if (fields.some((field) => field !== 'content')) {
        throw validationError([{ field: 'body', message: 'Only content can be provided for a comment' }]);
    }

    const { content } = req.body;
    if (typeof content !== 'string' || content.trim().length === 0) {
        throw validationError([{ field: 'content', message: 'Comment content is required' }]);
    }
    if (content.trim().length > COMMENT_MAX_CONTENT_LENGTH) {
        throw validationError([{
            field: 'content',
            message: `Comment content cannot exceed ${COMMENT_MAX_CONTENT_LENGTH} characters`,
        }]);
    }

    req.body.content = content.trim();
};

export const validateTaskId = (req, res, next) => {
    validateObjectId(req.params.taskId, 'taskId');
    next();
};

export const validateCommentId = (req, res, next) => {
    validateObjectId(req.params.commentId, 'commentId');
    next();
};

export const validateCreateComment = (req, res, next) => {
    validateContentBody(req);
    next();
};

export const validateUpdateComment = (req, res, next) => {
    validateContentBody(req);
    next();
};
