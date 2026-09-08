import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { TASK_PRIORITIES, TASK_STATUS } from '../../models/Task.js';

const isPlainObject = (value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

const isObjectId = (value) =>
    typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);

const isValidDate = (value) =>
    typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Date.parse(value));

const validationError = (errors) =>
    new ApiError(400, 'Validation failed', errors);

const validateFields = (body, { creating = false } = {}) => {
    const errors = [];

    if (!isPlainObject(body)) {
        throw validationError([{ field: 'body', message: 'Request body must be a JSON object' }]);
    }

    const allowedFields = [
        'title',
        'description',
        'priority',
        'status',
        'assignedTo',
        'dueDate',
        'labels',
    ];
    if (creating) {
        allowedFields.push('projectId');
    }

    Object.keys(body).forEach((field) => {
        if (!allowedFields.includes(field)) {
            errors.push({ field, message: 'This field cannot be updated' });
        }
    });

    if (creating && (typeof body.title !== 'string' || body.title.trim() === '')) {
        errors.push({ field: 'title', message: 'Task title is required' });
    }
    if (body.title !== undefined &&
        (typeof body.title !== 'string' || body.title.trim() === '' || body.title.trim().length > 150)) {
        errors.push({ field: 'title', message: 'Title must be between 1 and 150 characters' });
    }

    if (creating && (typeof body.description !== 'string' || body.description.trim() === '')) {
        errors.push({ field: 'description', message: 'Task description is required' });
    }
    if (body.description !== undefined &&
        (typeof body.description !== 'string' || body.description.trim().length > 2000)) {
        errors.push({ field: 'description', message: 'Description cannot exceed 2000 characters' });
    }

    if (creating && !isObjectId(body.projectId)) {
        errors.push({ field: 'projectId', message: 'A valid projectId is required' });
    } else if (body.projectId !== undefined && !isObjectId(body.projectId)) {
        errors.push({ field: 'projectId', message: 'Invalid projectId format' });
    }

    if (body.priority !== undefined && !Object.values(TASK_PRIORITIES).includes(body.priority)) {
        errors.push({
            field: 'priority',
            message: `Priority must be one of: ${Object.values(TASK_PRIORITIES).join(', ')}`,
        });
    }
    if (body.status !== undefined && !Object.values(TASK_STATUS).includes(body.status)) {
        errors.push({
            field: 'status',
            message: `Status must be one of: ${Object.values(TASK_STATUS).join(', ')}`,
        });
    }
    if (body.assignedTo !== undefined && body.assignedTo !== null && !isObjectId(body.assignedTo)) {
        errors.push({ field: 'assignedTo', message: 'Invalid assignedTo user ID' });
    }
    if (body.dueDate !== undefined && body.dueDate !== null && !isValidDate(body.dueDate)) {
        errors.push({ field: 'dueDate', message: 'Invalid dueDate format' });
    }
    if (body.labels !== undefined &&
        (!Array.isArray(body.labels) || body.labels.some((label) => typeof label !== 'string' || !label.trim()))) {
        errors.push({ field: 'labels', message: 'Labels must be an array of non-empty strings' });
    }

    if (!creating && Object.keys(body).length === 0) {
        errors.push({ field: 'body', message: 'At least one field is required to update a task' });
    }

    if (errors.length > 0) {
        throw validationError(errors);
    }

    return body;
};

export const validateTask = (req, res, next) => {
    validateFields(req.body, { creating: true });
    next();
};

export const validateUpdateTask = (req, res, next) => {
    validateFields(req.body);
    next();
};

export const validateAssignTask = (req, res, next) => {
    const { assignedTo } = req.body ?? {};
    if (!Object.prototype.hasOwnProperty.call(req.body ?? {}, 'assignedTo') ||
        (assignedTo !== null && !isObjectId(assignedTo))) {
        throw validationError([{ field: 'assignedTo', message: 'assignedTo must be a valid user ID or null' }]);
    }
    next();
};

export const validateTaskStatus = (req, res, next) => {
    const { status } = req.body ?? {};
    if (!Object.values(TASK_STATUS).includes(status)) {
        throw validationError([{
            field: 'status',
            message: `Status must be one of: ${Object.values(TASK_STATUS).join(', ')}`,
        }]);
    }
    next();
};
