import { TaskService } from '../services/task.service.js';
import { asyncErrorHandler } from '../utils/AsyncHandle.js';
import { ApiResponse } from '../utils/ApiResponse.js';

const taskIdFrom = (req) => req.params.taskId ?? req.params.id;

export const createTask = asyncErrorHandler(async (req, res) => {
    const task = await TaskService.createTask(req.body, req.user);
    return ApiResponse.success(res, 'Task created successfully', task, 201);
});

export const getTasks = asyncErrorHandler(async (req, res) => {
    const queryParams = { ...req.query, ...req.params };
    const result = await TaskService.getTasks(queryParams, req.user);
    return ApiResponse.success(res, 'Tasks fetched successfully', result, 200);
});

// Kept as an alias for callers that imported the original controller name.
export const getTask = getTasks;

export const getTaskById = asyncErrorHandler(async (req, res) => {
    const task = await TaskService.getTaskById(taskIdFrom(req), req.user);
    return ApiResponse.success(res, 'Task fetched successfully', task, 200);
});

export const updateTask = asyncErrorHandler(async (req, res) => {
    const task = await TaskService.updateTask(taskIdFrom(req), req.body, req.user);
    return ApiResponse.success(res, 'Task updated successfully', task, 200);
});

export const deleteTask = asyncErrorHandler(async (req, res) => {
    const result = await TaskService.deleteTask(taskIdFrom(req), req.user);
    return ApiResponse.success(res, 'Task deleted successfully', result, 200);
});

export const assignTaskToUser = asyncErrorHandler(async (req, res) => {
    const { assignedTo } = req.body;
    const task = await TaskService.assignTaskToUser(taskIdFrom(req), assignedTo, req.user);
    const message = assignedTo === null ? 'Task unassigned successfully' : 'Task assigned successfully';
    return ApiResponse.success(res, message, task, 200);
});

export const updateTaskStatus = asyncErrorHandler(async (req, res) => {
    const task = await TaskService.updateTaskStatus(taskIdFrom(req), req.body.status, req.user);
    return ApiResponse.success(res, 'Task status updated successfully', task, 200);
});
