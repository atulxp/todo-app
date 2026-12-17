const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Verifies the Bearer token and exposes the authenticated user's id as req.userId.
module.exports = async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Authentication required' });

    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const exists = await User.exists({ _id: id });
    if (!exists) return res.status(401).json({ message: 'Account no longer exists' });

    req.userId = id;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session. Please sign in again.' });
  }
};
