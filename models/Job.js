import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    // The user who owns this job
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    // Where the work happens, which may not be where the customer lives
    address: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['quoted', 'scheduled', 'done', 'canceled'],
      default: 'quoted',
    },
    price: {
      type: Number,
      min: 0,
    },
    paid: {
      type: Boolean,
      default: false,
    },
    scheduledDate: {
      type: Date,
    },
    // Where the job's photo is, not the photo itself
    imageUrl: {
      type: String,
    },
  },
  { timestamps: true }
);

const Job = mongoose.model('Job', jobSchema);

export default Job;
