import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 48 },
  category: { type: String, default: 'Personal' },
  icon: { type: String, default: 'leaf' },
  color: { type: String, default: '#b8cdb7' },
  goal: { type: String, default: 'Every day' },
  completions: [{ type: Date }],
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true });

export default mongoose.model('Habit', habitSchema);
