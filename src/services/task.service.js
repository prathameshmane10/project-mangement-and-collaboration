import mongoose from 'mongoose';
import Task, { TASK_PRIORITIES, TASK_STATUS } from '../models/Task.js';
import Project from '../models/Project.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const ELEVATED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN']);
const TASK_POPULATE = [
    { path: 'projectId', select: 'name description status startDate endDate owner members' },
    { path: 'assignedTo', select: 'firstName lastName email role' },
    { path: 'createdBy', select: 'firstName lastName email role' },
];
const ALLOWED_SORT_FIELDS = new Set([
    'title',
    'priority',
    'status',
    'dueDate',
    'createdAt',
    'updatedAt',
]);

const sameId = (left, right) =>
    left != null && right != null && left.toString() === right.toString();

const isElevated = (user) => ELEVATED_ROLES.has(user.role);

const isProjectParticipant = (project, userId) =>
    sameId(project.owner, userId) || (project.members ?? []).some((memberId) => sameId(memberId, userId));

const ensureObjectId = (value, label) => {
    if (!mongoose.Types.ObjectId.isValid(value)) {
        throw new ApiError(400, `Invalid ${label}`);
    }
};

const getProject = async (projectId) => {
    const project = await Project.findById(projectId);
    if (!project) {
        throw new ApiError(404, 'Project not found');
    }
    return project;
};

const getTaskAndProject = async (taskId) => {
    ensureObjectId(taskId, 'task ID');

    const task = await Task.findById(taskId);
    if (!task) {
        throw new ApiError(404, 'Task not found');
    }

    const project = await getProject(task.projectId);
    return { task, project };
};

const assertProjectAccess = (project, user) => {
    if (!isElevated(user) && !isProjectParticipant(project, user._id)) {
        throw new ApiError(403, 'You do not have access to this project');
    }
};

const assertCanManageTask = (task, project, user) => {
    const isProjectOwner = sameId(project.owner, user._id);
    const isTaskCreator = sameId(task.createdBy, user._id);
    const isParticipatingManager = user.role === 'MANAGER' && isProjectParticipant(project, user._id);

    if (!isElevated(user) && !isProjectOwner && !isTaskCreator && !isParticipatingManager) {
        throw new ApiError(403, 'You do not have permission to manage this task');
    }
};

const assertCanUpdateStatus = (task, project, user) => {
    const isAssignee = sameId(task.assignedTo, user._id);
    if (isElevated(user) || isAssignee || sameId(task.createdBy, user._id) || isProjectParticipant(project, user._id)) {
        return;
    }
    throw new ApiError(403, 'You do not have permission to change this task status');
};

const ensureAssignableUser = async (assignedTo, project) => {
    if (assignedTo === null || assignedTo === undefined) {
        return;
    }

    ensureObjectId(assignedTo, 'assigned user ID');
    const user = await User.findById(assignedTo);
    if (!user) {
        throw new ApiError(404, 'Assigned user does not exist');
    }
    if (!user.isActive) {
        throw new ApiError(400, 'Assigned user is inactive');
    }
    if (!isProjectParticipant(project, assignedTo)) {
        throw new ApiError(400, 'Assigned user must be a project owner or member');
    }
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

const parseDate = (value, field) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw new ApiError(400, `${field} must be a valid date`);
    }
    return date;
};

const parseSort = (sort) => {
    if (typeof sort !== 'string' || sort.trim() === '') {
        throw new ApiError(400, 'sort must be a comma-separated list of task fields');
    }

    const fields = sort.split(',').map((field) => field.trim()).filter(Boolean);
    if (fields.length === 0 || fields.some((field) => !ALLOWED_SORT_FIELDS.has(field.replace(/^-/, '')))) {
        throw new ApiError(400, 'sort contains an unsupported task field');
    }
    return fields.join(' ');
};

const normalizeFilterEnum = (value, field, values) => {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'string' || !values.includes(value.toUpperCase())) {
        throw new ApiError(400, `${field} must be one of: ${values.join(', ')}`);
    }
    return value.toUpperCase();
};

const populateTask = (task) => task.populate(TASK_POPULATE);

export class TaskService {
    static async createTask(taskData, currentUser) {
        ensureObjectId(taskData.projectId, 'project ID');
        const project = await getProject(taskData.projectId);

        if (!['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(currentUser.role)) {
            throw new ApiError(403, 'You do not have permission to create tasks');
        }
        assertProjectAccess(project, currentUser);
        await ensureAssignableUser(taskData.assignedTo, project);

        const task = await Task.create({
            title: taskData.title.trim(),
            description: taskData.description.trim(),
            priority: taskData.priority ?? TASK_PRIORITIES.MEDIUM,
            status: taskData.status ?? TASK_STATUS.TODO,
            assignedTo: taskData.assignedTo ?? null,
            projectId: project._id,
            dueDate: taskData.dueDate ?? null,
            labels: taskData.labels?.map((label) => label.trim()) ?? [],
            createdBy: currentUser._id,
        });

        return populateTask(task);
    }

    static async getTasks(queryParams, currentUser) {
        const {
            projectId,
            status,
            priority,
            assignedTo,
            search,
            dueDateFrom,
            dueDateTo,
            page,
            limit,
            sort = '-createdAt',
        } = queryParams;

        const pageNum = parsePositiveInteger(page, 'page', 1, Number.MAX_SAFE_INTEGER);
        const limitNum = parsePositiveInteger(limit, 'limit', 10, 100);
        const query = {};

        if (projectId !== undefined) {
            ensureObjectId(projectId, 'project ID');
            const project = await getProject(projectId);
            assertProjectAccess(project, currentUser);
            query.projectId = project._id;
        } else if (!isElevated(currentUser)) {
            const projects = await Project.find({
                $or: [{ owner: currentUser._id }, { members: currentUser._id }],
            }).select('_id');
            query.projectId = { $in: projects.map((project) => project._id) };
        }

        const normalizedStatus = normalizeFilterEnum(status, 'status', Object.values(TASK_STATUS));
        if (normalizedStatus) {
            query.status = normalizedStatus;
        }
        const normalizedPriority = normalizeFilterEnum(priority, 'priority', Object.values(TASK_PRIORITIES));
        if (normalizedPriority) {
            query.priority = normalizedPriority;
        }

        if (assignedTo !== undefined) {
            if (assignedTo === 'unassigned') {
                query.assignedTo = null;
            } else {
                ensureObjectId(assignedTo, 'assigned user ID');
                query.assignedTo = assignedTo;
            }
        }

        if (search !== undefined) {
            if (typeof search !== 'string') {
                throw new ApiError(400, 'search must be a string');
            }
            query.$or = [
                { title: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
            ];
        }

        if (dueDateFrom !== undefined || dueDateTo !== undefined) {
            query.dueDate = {};
            if (dueDateFrom !== undefined) query.dueDate.$gte = parseDate(dueDateFrom, 'dueDateFrom');
            if (dueDateTo !== undefined) query.dueDate.$lte = parseDate(dueDateTo, 'dueDateTo');
            if (query.dueDate.$gte && query.dueDate.$lte && query.dueDate.$gte > query.dueDate.$lte) {
                throw new ApiError(400, 'dueDateFrom must be before or equal to dueDateTo');
            }
        }

        const sortBy = parseSort(sort);
        const skip = (pageNum - 1) * limitNum;
        const [tasks, totalTasks] = await Promise.all([
            Task.find(query)
                .populate(TASK_POPULATE)
                .sort(sortBy)
                .skip(skip)
                .limit(limitNum)
                .lean(),
            Task.countDocuments(query),
        ]);
        const totalPages = Math.ceil(totalTasks / limitNum);

        return {
            tasks,
            pagination: {
                totalTasks,
                totalPages,
                currentPage: pageNum,
                limit: limitNum,
                hasNextPage: pageNum < totalPages,
                hasPrevPage: pageNum > 1,
            },
        };
    }

    // Backward-compatible alias for the original service method name.
    static async getTask(queryParams, currentUser) {
        return this.getTasks(queryParams, currentUser);
    }

    static async getTaskById(taskId, currentUser) {
        const { task, project } = await getTaskAndProject(taskId);
        assertProjectAccess(project, currentUser);
        return populateTask(task);
    }

    static async updateTask(taskId, taskData, currentUser) {
        const { task, project } = await getTaskAndProject(taskId);
        assertCanManageTask(task, project, currentUser);

        const allowedUpdates = ['title', 'description', 'priority', 'status', 'assignedTo', 'dueDate', 'labels'];
        const updateData = {};
        for (const field of allowedUpdates) {
            if (taskData[field] !== undefined) {
                updateData[field] = taskData[field];
            }
        }

        if (updateData.assignedTo !== undefined) {
            await ensureAssignableUser(updateData.assignedTo, project);
        }
        if (updateData.title !== undefined) updateData.title = updateData.title.trim();
        if (updateData.description !== undefined) updateData.description = updateData.description.trim();
        if (updateData.labels !== undefined) updateData.labels = updateData.labels.map((label) => label.trim());

        Object.assign(task, updateData);
        await task.save();
        return populateTask(task);
    }

    static async deleteTask(taskId, currentUser) {
        const { task, project } = await getTaskAndProject(taskId);
        assertCanManageTask(task, project, currentUser);

        await task.deleteOne();
        return { deletedTaskId: task._id };
    }

    static async assignTaskToUser(taskId, assignedToUserId, currentUser) {
        const { task, project } = await getTaskAndProject(taskId);
        assertCanManageTask(task, project, currentUser);
        await ensureAssignableUser(assignedToUserId, project);

        task.assignedTo = assignedToUserId;
        await task.save();
        return populateTask(task);
    }

    static async updateTaskStatus(taskId, newStatus, currentUser) {
        if (!Object.values(TASK_STATUS).includes(newStatus)) {
            throw new ApiError(400, `Status must be one of: ${Object.values(TASK_STATUS).join(', ')}`);
        }

        const { task, project } = await getTaskAndProject(taskId);
        assertCanUpdateStatus(task, project, currentUser);

        task.status = newStatus;
        await task.save();
        return populateTask(task);
    }

    // Backward-compatible alias for the original intended service name.
    static async assignTask(taskId, assignedToUserId, currentUser) {
        return this.assignTaskToUser(taskId, assignedToUserId, currentUser);
    }
}
