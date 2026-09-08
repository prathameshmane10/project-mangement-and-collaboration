import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorize.middlware.js';
import {
    validateAssignTask,
    validateTask,
    validateTaskStatus,
    validateUpdateTask,
} from '../middleware/validators/task.validator.js';
import {
    assignTaskToUser,
    createTask,
    deleteTask,
    getTaskById,
    getTasks,
    updateTask,
    updateTaskStatus,
} from '../controller/task.controller.js';
import {
    createComment,
    getTaskComments,
} from '../controller/comment.controller.js';
import {
    validateCreateComment,
    validateTaskId,
} from '../middleware/validators/comment.validator.js';
import { ROLES } from '../models/User.js';

const router = Router();

router.use(authenticate);

router.post('/create', authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER), validateTask, createTask);
router.get('/find', getTasks);
router.get('/findOne/:id', getTaskById);
router.patch('/update/:id', validateUpdateTask, updateTask);
router.patch('/assign/:taskId', validateAssignTask, assignTaskToUser);
router.patch('/:taskId/status', validateTaskStatus, updateTaskStatus);
router.delete('/delete/:id', deleteTask);
router.post('/:taskId/comments', validateTaskId, validateCreateComment, createComment);
router.get('/:taskId/comments', validateTaskId, getTaskComments);

export default router;
