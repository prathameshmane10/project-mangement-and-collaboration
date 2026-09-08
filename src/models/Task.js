import mongoose from "mongoose";

export const TASK_PRIORITIES = {
    LOW: 'LOW',
    MEDIUM: 'MEDIUM',
    HIGH: 'HIGH',
    URGENT: 'URGENT',
};

export const TASK_STATUS = {
    TODO: 'TODO',
    IN_PROGRESS: 'IN_PROGRESS',
    IN_REVIEW: 'IN_REVIEW',
    DONE: 'DONE',
};

const taskSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: [150, 'Task title cannot exceed 150 characters'],
    },
    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: [2000, 'Task description cannot exceed 2000 characters'],
    },
    priority: {
        type: String,
        enum: Object.values(TASK_PRIORITIES),
        default: TASK_PRIORITIES.MEDIUM
    },
    status: {
        type: String,
        enum: Object.values(TASK_STATUS),
        default: TASK_STATUS.TODO
    },
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Creator reference is required'],
    },
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: [true, 'Project reference is required'],
        index: true,
    },

    dueDate: {
        type: Date,
        default: null
    },
    labels: [
        {
            type: String,
            trim: true,
        },
    ],
},
    {
        timestamps: true,
    });

taskSchema.index({ projectId: 1, status: 1 });
taskSchema.index({ projectId: 1, assignedTo: 1 });

const Task = mongoose.model('Task', taskSchema);

export default Task;
