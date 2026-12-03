import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  passwordHash: { type: String, default: null },
  googleId: { type: String, default: null, sparse: true },
}, { timestamps: true });

export default mongoose.model('User', userSchema);
