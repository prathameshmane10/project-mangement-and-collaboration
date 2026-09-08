import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { authorize } from "../middleware/authorize.middlware.js";
import { validateProject } from '../middleware/validators/project.validator.js';
import { createProject } from '../controller/project.controller.js'
import { getProject } from '../controller/project.controller.js'
import { getTasks } from "../controller/task.controller.js";
import { getProjectById } from '../controller/project.controller.js'
import { updateProject } from '../controller/project.controller.js'
import { ApiResponse } from "../utils/ApiResponse.js";
import { ROLES } from "../models/User.js";

const router = Router();

// 1. All routes require authentication
router.use(authenticate);

// router.get('/', (req, res) => {
//     return ApiResponse.success(res, 'Project Fetched successfuly', []);
// });


// http://localhost:5000/api/v1/projects?page=1&limit=10&status=ACTIVE&sort=-createdAt
router.get('/find', getProject);

router.post('/create', 
    authorize(ROLES.ADMIN, ROLES.MANAGER), 
    validateProject, 
    createProject);

router.get('/findOne/:id', getProjectById);

// http://localhost:5000/api/v1/projects/update/66cb0123a1b2c3d4e5f67890
router.patch('/update/:id', updateProject);

// GET /api/v1/projects/:projectId/tasks
router.get('/:projectId/tasks', getTasks);

router.delete('/:id', authorize(ROLES.SUPER_ADMIN), (req, res) => {
    return ApiResponse.success(res, 'Project deleted successfully');
});

export default router;