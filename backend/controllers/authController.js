const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { sendResponse, sendError } = require('../utils/responseHandler');

const prisma = new PrismaClient();

const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Check if user exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return sendError(res, "User already exists", 400);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: role || 'STUDENT'
      }
    });

    const { password: _, ...userWithoutPassword } = user;
    return sendResponse(res, true, "User registered successfully", userWithoutPassword, 201);
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return sendError(res, "Invalid credentials", 401);
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return sendError(res, "Invalid credentials", 401);
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Set HttpOnly Cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    const { password: _, ...userWithoutPassword } = user;
    return sendResponse(res, true, "Login successful", userWithoutPassword);
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const logout = (req, res) => {
  res.clearCookie('token');
  return sendResponse(res, true, "Logged out successfully");
};

const getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId }
    });
    if (!user) {
      return sendError(res, "User not found", 404);
    }
    const { password: _, ...userWithoutPassword } = user;
    return sendResponse(res, true, "User fetched successfully", userWithoutPassword);
  } catch (error) {
    return sendError(res, "Internal Server Error");
  }
};

module.exports = { register, login, logout, getMe };
