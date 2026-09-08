import { CommentService } from '../services/comment.service.js';
import { asyncErrorHandler } from '../utils/AsyncHandle.js';
import { ApiResponse } from '../utils/ApiResponse.js';

export const createComment = asyncErrorHandler(async (req, res) => {
    const comment = await CommentService.createComment(req.params.taskId, req.body.content, req.user);
    return ApiResponse.success(res, 'Comment created successfully', comment, 201);
});

export const getTaskComments = asyncErrorHandler(async (req, res) => {
    const result = await CommentService.getTaskComments(req.params.taskId, req.query, req.user);
    return ApiResponse.success(res, 'Comments fetched successfully', result, 200);
});

export const updateComment = asyncErrorHandler(async (req, res) => {
    const comment = await CommentService.updateComment(req.params.commentId, req.body.content, req.user);
    return ApiResponse.success(res, 'Comment updated successfully', comment, 200);
});

export const deleteComment = asyncErrorHandler(async (req, res) => {
    const result = await CommentService.deleteComment(req.params.commentId, req.user);
    return ApiResponse.success(res, 'Comment deleted successfully', result, 200);
});
