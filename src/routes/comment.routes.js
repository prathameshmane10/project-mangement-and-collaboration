import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import {
    validateCommentId,
    validateUpdateComment,
} from '../middleware/validators/comment.validator.js';
import {
    deleteComment,
    updateComment,
} from '../controller/comment.controller.js';

const router = Router();

router.use(authenticate);

router.patch('/:commentId', validateCommentId, validateUpdateComment, updateComment);
router.delete('/:commentId', validateCommentId, deleteComment);

export default router;
