import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import Habit from './models/Habit.js';
import User from './models/User.js';
import Session from './models/Session.js';

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map(origin => origin.trim()).filter(Boolean);
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) res.header('Access-Control-Allow-Origin', origin);
  res.header('Vary', 'Origin');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
const hash = value => createHash('sha256').update(value).digest('hex');
const publicUser = user => ({ id: user._id, email: user.email, name: user.name });
async function createSession(user, res) {
  const token = randomBytes(32).toString('base64url');
  await Session.create({ tokenHash: hash(token), userId: user._id, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) });
  res.json({ token, user: publicUser(user) });
}
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
app.get('/api/auth/config', (_req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '' }));
app.get('/api/auth/config', (_req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '' }));
app.post('/api/auth/register', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const name = String(req.body.name || '').trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ message: 'Use a password with at least 8 characters.' });
    if (!name || name.length > 80) return res.status(400).json({ message: 'Enter your name (up to 80 characters).' });
    if (await User.exists({ email })) return res.status(409).json({ message: 'An account with that email already exists.' });
    const salt = randomBytes(16).toString('hex');
    const user = await User.create({ email, name, passwordHash: `${salt}:${scryptSync(password, salt, 64).toString('hex')}` });
    await createSession(user, res);
  } catch (error) { next(error); }
});
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email });
    if (!user?.passwordHash) return res.status(401).json({ message: 'Email or password is incorrect.' });
    const [salt, stored] = user.passwordHash.split(':');
    const supplied = scryptSync(password, salt, 64);
    if (!timingSafeEqual(supplied, Buffer.from(stored, 'hex'))) return res.status(401).json({ message: 'Email or password is incorrect.' });
    await createSession(user, res);
  } catch (error) { next(error); }
});
app.post('/api/auth/google', async (req, res, next) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ message: 'Google sign-in is not configured. Add GOOGLE_CLIENT_ID to the server environment.' });
    const ticket = await googleClient.verifyIdToken({ idToken: req.body.credential, audience: process.env.GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified || !payload.sub) return res.status(401).json({ message: 'Google account email could not be verified.' });
    let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email: payload.email.toLowerCase() }] });
    if (!user) user = await User.create({ email: payload.email, name: payload.name || payload.email, googleId: payload.sub });
    else if (!user.googleId) { user.googleId = payload.sub; await user.save(); }
    await createSession(user, res);
  } catch (error) { next(error); }
});
async function requireAuth(req, res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Sign in to continue.' });
    const session = await Session.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date() } });
    if (!session) return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
    req.user = await User.findById(session.userId);
    req.session = session;
    if (!req.user) return res.status(401).json({ message: 'Account not found.' });
    next();
  } catch (error) { next(error); }
}
app.get('/api/auth/me', requireAuth, (req, res) => res.json(publicUser(req.user)));
app.post('/api/auth/logout', requireAuth, async (req, res, next) => { try { await req.session.deleteOne(); res.sendStatus(204); } catch (error) { next(error); } });
app.get('/api/habits', requireAuth, async (req, res, next) => {
  try { res.json(await Habit.find({ userId: req.user._id }).sort({ createdAt: 1 })); } catch (error) { next(error); }
});
app.post('/api/habits', requireAuth, async (req, res, next) => {
  try { res.status(201).json(await Habit.create({ ...req.body, userId: req.user._id })); } catch (error) { next(error); }
});
app.patch('/api/habits/:id/completions', requireAuth, async (req, res, next) => {
  try {
    const date = req.body.date;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00.000Z`))) return res.status(400).json({ message: 'A valid date is required in YYYY-MM-DD format.' });
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    const habit = await Habit.findOne({ _id: req.params.id, userId: req.user._id });
    if (!habit) return res.sendStatus(404);
    const existing = habit.completions.some(day => day >= start && day < end);
    habit.completions = existing ? habit.completions.filter(day => !(day >= start && day < end)) : [...habit.completions, start];
    await habit.save(); res.json(habit);
  } catch (error) { next(error); }
});
app.delete('/api/habits/:id', requireAuth, async (req, res, next) => {
  try { const deleted = await Habit.findOneAndDelete({ _id: req.params.id, userId: req.user._id }); return deleted ? res.sendStatus(204) : res.sendStatus(404); } catch (error) { next(error); }
});
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message || 'Server error' }));

const port = process.env.PORT || 4000;
const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) console.warn('MONGODB_URI is not set. Add it to your environment to start the API.');
else mongoose.connect(mongoUri).then(() => app.listen(port, '0.0.0.0', () => console.log(`Habit API listening on ${port}`))).catch(error => { console.error('MongoDB connection failed:', error.message); process.exit(1); });
