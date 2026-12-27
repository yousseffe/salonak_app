import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { Op } from 'sequelize';
import { User } from '../models/User.js';
import { APIError } from '../ipc/utils/errorHandler.js';

class AuthService {
  constructor() {
    this.model = User;
    this.jwtSecret = process.env.JWT_SECRET || 'your-super-secret-key-change-in-production';
    this.jwtRefreshSecret = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key-change-in-production';
    
    // Initialize Nodemailer Transporter
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: "ahmedamr.45.route@gmail.com",
        pass: "zfwx vfam xqnp wrxz",
      },
      tls: {
          rejectUnauthorized: false
      }
    });
  }

  async login(email, password) {
    if (!email || !password) {
      throw new APIError('Email and password are required', 400);
    }

    const user = await this.model.findOne({ where: { email } });

    if (!user) {
      throw new APIError('Invalid email or password', 401);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new APIError('Invalid email or password', 401);
    }

    // Special case: Auto-promote specific email to admin
    if (email.toLowerCase() === 'admin@salonak.com' && user.role !== 'admin') {
      await user.update({ role: 'admin' });
      user.role = 'admin';
    }

    // Update last login
    await user.update({ lastLogin: new Date() });

    // Generate tokens
    const accessToken = this._generateAccessToken(user);
    const refreshToken = this._generateRefreshToken(user);

    const userJSON = user.get({ plain: true });
    delete userJSON.password;

    return {
      user: userJSON,
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  async register(data) {
    const { email, password, name } = data;

    if (!email || !password || !name) {
      throw new APIError('Email, password, and name are required', 400);
    }

    const existingUser = await this.model.findOne({ where: { email } });

    if (existingUser) {
      throw new APIError('User with this email already exists', 400);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Force admin role for specific email
    const role = email.toLowerCase() === 'admin@salonak.com' ? 'admin' : (data.role || 'staff');

    const user = await this.model.create({
      email,
      password: hashedPassword,
      name,
      role,
    });

    const userJSON = user.get({ plain: true });
    delete userJSON.password;

    return userJSON;
  }

  async getCurrentUser(userId) {
    if (!userId) {
      throw new APIError('User ID is required', 400);
    }

    const user = await this.model.findByPk(userId, {
      attributes: { exclude: ['password'] },
      raw: true
    });

    if (!user) {
      throw new APIError('User not found', 404);
    }

    return user;
  }

  async logout(userId) {
    // Invalidate tokens if you were tracking them in DB
    return true;
  }

  async forgotPassword(email) {
    const user = await this.model.findOne({ where: { email } });

    if (!user) {
      throw new APIError('User not found', 404);
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    await user.update({
      resetOTP: otp,
      resetOTPExpiry: new Date(Date.now() + 15 * 60 * 1000),
    });

    // In dev, log it
    console.log(`🔐 OTP for ${email}: ${otp}`);

    // Send Email
    try {
      if(process.env.SMTP_USER && process.env.SMTP_PASS) {
        await this.transporter.sendMail({
          from: process.env.EMAIL_FROM || '"Salonak System" <system@salonak.app>',
          to: email,
          subject: 'Reset Password OTP - Salonak System',
          html: `
            <div style="font-family: Arial, sans-serif; padding: 20px;">
              <h2>Password Reset Request</h2>
              <p>You requested a password reset. Please use the following OTP code to verify your identity:</p>
              <h1 style="color: #4f46e5; letter-spacing: 5px; background: #f3f4f6; padding: 10px; display: inline-block; border-radius: 8px;">${otp}</h1>
              <p>This code will expire in 15 minutes.</p>
              <p>If you did not request this, please ignore this email.</p>
            </div>
          `
        });
        console.log(`📧 Email sent to ${email}`);
      } else {
        console.warn('⚠️ SMTP credentials not configured. Email not sent.');
      }
    } catch (error) {
      console.error('❌ Failed to send email:', error);
      // We don't throw here to avoid failing the whole request if email fails but OTP was generated
      // But in production you might want to alert the user
      throw new APIError('Failed to send OTP email', 500);
    }

    return true;
  }

  async verifyOTP(email, otp) {
    const user = await this.model.findOne({
      where: {
        email,
        resetOTP: otp,
        resetOTPExpiry: { [Op.gt]: new Date() },
      },
    });

    if (!user) {
      throw new APIError('Invalid or expired OTP', 400);
    }

    const resetToken = jwt.sign(
      { userId: user.id, purpose: 'password-reset' },
      this.jwtSecret,
      { expiresIn: '1h' }
    );

    // Clear OTP
    await user.update({ resetOTP: null, resetOTPExpiry: null });

    return resetToken;
  }

  async resetPassword(resetToken, newPassword) {
    try {
      const decoded = jwt.verify(resetToken, this.jwtSecret);

      if (decoded.purpose !== 'password-reset') {
        throw new APIError('Invalid token', 400);
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await this.model.update(
        { password: hashedPassword },
        { where: { id: decoded.userId } }
      );

      return true;
    } catch (error) {
      throw new APIError('Invalid or expired reset token', 400);
    }
  }

  _generateAccessToken(user) {
    return jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
      },
      this.jwtSecret,
      { expiresIn: '24h' }
    );
  }

  _generateRefreshToken(user) {
    return jwt.sign(
      { userId: user.id },
      this.jwtRefreshSecret,
      { expiresIn: '7d' }
    );
  }

  async getAllWithRoles() {
    return await this.model.findAll({
      attributes: { exclude: ['password'] },
      raw: true
    });
  }

  async updateUser(id, data) {
    const user = await this.model.findByPk(id);
    if (!user) throw new APIError('User not found', 404);

    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }
    
    // If role is being updated, ensure it is valid
    if (data.role && !['admin', 'staff'].includes(data.role)) {
       throw new APIError('Invalid role', 400);
    }

    await user.update(data);
    const updated = user.get({ plain: true });
    delete updated.password;
    return updated;
  }

  async deleteUser(id) {
    const user = await this.model.findByPk(id);
    if (!user) throw new APIError('User not found', 404);
    await user.destroy();
    return true;
  }
}

export const authService = new AuthService();
