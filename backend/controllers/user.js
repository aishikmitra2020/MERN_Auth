import { loginSchema, registerSchema } from "../config/zod.js";
import TryCatch from "../middlewares/TryCatch.js";
import { redisClient } from '../index.js'
import sanitize from "mongo-sanitize"; // preventing NoSQL Injection attack
import { User } from "../models/User.js";
import bcrypt from 'bcrypt'
import crypto, { verify } from 'crypto'
import sendMail from "../config/sendMail.js";
import { getOtpHtml, getVerifyEmailHtml } from '../config/html.js'
import { generateAccessToken, generateToken, revokeRefreshToken, verifyRefreshToken } from "../config/generateToken.js";
import { generateCSRFToken } from "../config/csrfMiddleware.js";

export const registerUser = TryCatch(async(req, res) => {
    const sanitizedBody = sanitize(req.body);
    const validation = registerSchema.safeParse(sanitizedBody);

    if (!validation.success) {
        const zodError = validation.error;

        let firstErrorMessage = "Validation failed";
        let allErrors = [];

        if (zodError?.issues && Array.isArray(zodError.issues)){
            allErrors = zodError.issues.map((issue)=>({
                field: issue.path ? issue.path.join(".") : "unknown",
                message: issue.message || "Validation Error",
                code: issue.code,
            }));

            firstErrorMessage = allErrors[0]?.message || "Validation Error";
        }

        return res.status(400).json({
            message: firstErrorMessage,
            error: allErrors,
        })
    }

    const { name, email, password } = validation.data;

    const rateLimitKey = `register-rate-limit:${req.ip}:${email}`;

    if (await redisClient.get(rateLimitKey)) {
        return res.status(429).json({
            message: "Too many requests, try again later",
        });
    }

    const existingUser = await User.findOne({email})

    if (existingUser) {
        return res.status(400).json({
            message: "User already exists",
        });
    }

    const hashPassword = await bcrypt.hash(password, 10);
    
    const verifyToken = crypto.randomBytes(32).toString("hex");

    const verifyKey = `verify:${verifyToken}`;

    const dataStore = JSON.stringify({
        name, email, password: hashPassword
    });

    await redisClient.set(verifyKey, dataStore, { EX: 300 });

    const subject = "verify your email for account creation";
    const html = getVerifyEmailHtml({ email, token: verifyToken });

    await sendMail({ email, subject, html });

    await redisClient.set(rateLimitKey, "true", { EX: 60 });

    res.json({
        message: `Verification link has been sent to ${email}, it will expire in 5 mins`
    });
});

export const verifyUser = TryCatch(async (req, res) => {
    const { token } = req.params;

    if (!token ) {
        return res.status(400).json({
            message: "Verification token is required",
        });
    }

    const verifyKey = `verify:${token}`;

    const userDataJson = await redisClient.get(verifyKey);

    if (!userDataJson) {
        return res.status(400).json({
            message: "Verification link is expired",
        });
    }
    
    await redisClient.del(verifyKey);

    const userData = JSON.parse(userDataJson);

    const existingUser = await User.findOne({ email: userData.email });

    if (existingUser) {
        return res.status(400).json({
            message: "User already exists",
        });
    }

    const newUser = await User.create({
        name: userData.name,
        email: userData.email,
        password: userData.password
    });

    res.status(201).json({
        message: "Email verified successfully! ypur account has been created",
        user: {_id: newUser._id, name: newUser.name, email: newUser.email}
    });
})

export const loginUser = TryCatch(async (req, res) => {
    const sanitizedBody = sanitize(req.body);
    const validation = loginSchema.safeParse(sanitizedBody);

    if (!validation.success) {
        const zodError = validation.error;

        let firstErrorMessage = "Validation failed";
        let allErrors = [];

        if (zodError?.issues && Array.isArray(zodError.issues)){
            // console.log(zodError?.issues)

            allErrors = zodError.issues.map((issue)=>({
                field: issue.path ? issue.path.join(".") : "unknown",
                message: issue.message || "Validation Error",
                code: issue.code,
            }));

            firstErrorMessage = allErrors[0]?.message || "Validation Error";
        }

        return res.status(400).json({
            message: firstErrorMessage,
            error: allErrors,
        })
    }

    const { email, password } = validation.data;

    const rateLimitKey = `login-rate-limit:${req.ip}:${email}`;

    if (await redisClient.get(rateLimitKey)) {
        return res.status(429).json({
            message: "Too many requests, try again later",
        });
    }

    const user = await User.findOne({email})

    if (!user) {
        return res.status(400).json({
            message: "Invalid Credentials",
        });
    }

    const comparePassword = await bcrypt.compare(password, user.password);

    if (!comparePassword) {
        return res.status(400).json({
            message: "Invalid Credentials",
        });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpKey = `otp:${email}`;

    await redisClient.set(otpKey, JSON.stringify(otp), {
        EX: 300
    });

    const subject = "OTP for verification";

    const html = getOtpHtml({ email, otp });

    await sendMail({ email, subject, html });

    await redisClient.set(rateLimitKey, "true", {
        EX: 60
    });

    res.json({
        message: `Otp is sent to ${email}. It is valid for 5 min`,
    });
})

export const verifyOtp = TryCatch(async (req, res) => {
    const { email, otp } = req.body;

    const submittedOtp = String(otp ?? "").trim();

    if (!email || !/^\d{6}$/.test(submittedOtp)) {
        return res.status(400).json({
            message: "Please provide a valid 6-digit OTP",
        });
    }

    const otpKey = `otp:${email}`;

    const storedOtpString = await redisClient.get(otpKey);

    if (!storedOtpString) {
        return res.status(400).json({
            message: "Otp expired",
        });
    }

    const storedOtp = storedOtpString.startsWith('"')
        ? JSON.parse(storedOtpString)
        : storedOtpString;

    if (String(storedOtp).trim() !== submittedOtp) {
        return res.status(400).json({
            message: "Invalid Otp",
        });
    }

    await redisClient.del(otpKey);

    let user = await User.findOne({ email });

    const tokenData = await generateToken(user._id, res);

    res.status(200).json({
        message: `Welcome ${user.name}`,
        user,
        sessionInfo: {
            sessionId: tokenData.sessionId,
            loginTime: new Date().toISOString(),
            csrfToken: tokenData.csrfToken,
        }
    });
})

export const myProfile = TryCatch(async (req, res) => {
    const user = req.user;

    const sessionId = req.sessionId;
    
    const sessionData = await redisClient.get(`session:${sessionId}`);

    let sessionInfo = null;

    if(sessionData) {
        const parsedSession = JSON.parse(sessionData);
        sessionInfo = {
            sessionId,
            loginTime: parsedSession.createdAt,
            lastActivity: parsedSession.lastActivity,
        }
    }

    res.json({ user, sessionInfo });
})

export const refreshToken = TryCatch(async (req, res) => {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
        return res.status(401).json({
            message: "Invalide refresh token",
        });
    }

    const decode = await verifyRefreshToken(refreshToken);

    if (!decode) {
        res.clearCookie("refreshToken");
        res.clearCookie("accessToken");
        res.clearCookie("csrfToken");

        return res.status(401).json({
            message: "Sesson Expired. Please Login",
        });
    }

    generateAccessToken(decode.id, decode.sessionId, res);

    res.status(200).json({
        message: "Token refreshed",
    });
})

export const logoutUser = TryCatch(async (req, res) => {
    const userId = req.user._id;

    await revokeRefreshToken(userId);

    res.clearCookie("refreshToken");
    res.clearCookie("accessToken");
    res.clearCookie("csrfToken");

    await redisClient.del(`user:${userId}`);

    res.json({
        message: "Logged out successfully",
    });
})

export const refreshCSRF = TryCatch(async(req, res) => {
    const userId = req.user._id;

    const newCSRFToken = await generateCSRFToken(userId, res);

    res.json({
        message: "CSRF token refreshed successfully",
        csrfToken: newCSRFToken,
    });
})

export const adminController = TryCatch(async (req, res) => {
    res.json({
        message: "Hello admin",
    })
})