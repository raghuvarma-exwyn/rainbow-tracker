const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// In-memory token storage (use Redis/Database in production)
const tokenBlacklist = new Set();
const activeTokens = new Map(); // userId -> Set of active token IDs
const tokenStore = new Map(); // tokenId -> token metadata

// Configuration
const JWT_CONFIG = {
    secret: '123456',
    expiresIn: '40h', // Token expires in 3 hour
    issuer: 'rainbow',
    audience: 'rainbow'
};

/**
 * Generate unique token ID
 * @returns {string} Unique token identifier
 */
function generateTokenId() {
    return crypto.randomBytes(16).toString('hex');
}

/**
 * Generate JWT token with user data and token tracking
 * @param {Object} userData - User information to include in token
 * @param {Object} options - Additional options for token generation
 * @returns {Object} Token and expiry information
 */
function generateJitsiToken(payload,APP_SECRET) {
    const token = jwt.sign(payload, APP_SECRET, {
        algorithm: "HS256"
    });
    return token;
}
function generateToken(userData, options = {}) {
    try {
        const tokenId = generateTokenId();
        const now = Math.floor(Date.now() / 1000);

        // Prepare payload with user data and token ID
        const payload = {
            jti: tokenId, // JWT ID for tracking
            user: userData,
            iat: now,
            tokenType: options.tokenType || 'access'
        };

        // Token options
        const tokenOptions = {
            expiresIn: options.expiresIn || JWT_CONFIG.expiresIn,
            issuer: JWT_CONFIG.issuer,
            audience: JWT_CONFIG.audience,
            algorithm: 'HS256'
        };

        // Generate the token
        const token = jwt.sign(payload, JWT_CONFIG.secret, tokenOptions);

        // Calculate expiry time
        const expiryTime = new Date();
        const expiresInMs = parseExpiryToMs(tokenOptions.expiresIn);
        expiryTime.setTime(expiryTime.getTime() + expiresInMs);

        // Store token metadata
        tokenStore.set(tokenId, {
            userId: userData.id,
            tokenType: payload.tokenType,
            createdAt: new Date(),
            expiresAt: expiryTime,
            isActive: true
        });
        invalidateOldTokens(userData.id);
        // Track active tokens for user
        if (!activeTokens.has(userData.id)) {
            activeTokens.set(userData.id, new Set());
        }
        activeTokens.get(userData.id).add(tokenId);

        return {
            success: true,
            token: token,
            tokenId: tokenId,
            expiresIn: tokenOptions.expiresIn,
            expiryTime: expiryTime.toISOString(),
            tokenType: 'Bearer'
        };

    } catch (error) {
        return {
            success: false,
            error: 'Token generation failed',
            details: error.message
        };
    }
}

/**
 * Invalidate old tokens when generating new ones
 * @param {number} userId - User ID
 * @param {string} tokenType - Type of token ('access' or 'refresh')
 * @param {boolean} invalidateAll - Whether to invalidate all tokens or just the same type
 */
function invalidateOldTokens(userId, tokenType = 'access', invalidateAll = false) {
    const userTokens = activeTokens.get(userId);
    if (!userTokens) return;

    userTokens.forEach(tokenId => {
        const tokenMeta = tokenStore.get(tokenId);
        if (tokenMeta && (invalidateAll || tokenMeta.tokenType === tokenType)) {
            // Add to blacklist
            tokenBlacklist.add(tokenId);
            // Mark as inactive
            tokenMeta.isActive = false;
            // Remove from active tokens
            userTokens.delete(tokenId);
        }
    });
}

/**
 * Generate new token and invalidate old ones
 * @param {Object} userData - User information
 * @param {Object} options - Token options
 * @returns {Object} New token information
 */
function generateTokenWithInvalidation(userData, options = {}) {
    // Strategy 1: Invalidate old tokens of the same type
    if (options.invalidateOld !== false) {
        invalidateOldTokens(userData.id, options.tokenType || 'access');
    }

    // Strategy 2: Limit concurrent tokens (optional)
    if (options.maxConcurrentTokens) {
        limitConcurrentTokens(userData.id, options.maxConcurrentTokens);
    }

    return generateToken(userData, options);
}

/**
 * Limit number of concurrent active tokens per user
 * @param {number} userId - User ID
 * @param {number} maxTokens - Maximum allowed concurrent tokens
 */
function limitConcurrentTokens(userId, maxTokens) {
    const userTokens = activeTokens.get(userId);
    if (!userTokens || userTokens.size < maxTokens) return;

    // Sort tokens by creation date and remove oldest
    const tokenList = Array.from(userTokens).map(tokenId => ({
        tokenId,
        createdAt: tokenStore.get(tokenId)?.createdAt || new Date(0)
    })).sort((a, b) => a.createdAt - b.createdAt);

    // Remove excess tokens
    const tokensToRemove = tokenList.slice(0, tokenList.length - maxTokens + 1);
    tokensToRemove.forEach(({ tokenId }) => {
        tokenBlacklist.add(tokenId);
        const tokenMeta = tokenStore.get(tokenId);
        if (tokenMeta) tokenMeta.isActive = false;
        userTokens.delete(tokenId);
    });
}

/**
 * Verify and decode JWT token with blacklist check
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded token data or error
 */
function verifyToken(token) {

    try {
        const cleanToken = token.replace('Bearer ', '');

        const decoded = jwt.verify(cleanToken, JWT_CONFIG.secret, {
            issuer: JWT_CONFIG.issuer,
            audience: JWT_CONFIG.audience
        });

        // //Check if token is blacklisted
        // if (tokenBlacklist.has(decoded.jti)) {
        //     return {
        //         success: false,
        //         error: 'TOKEN_REVOKED',
        //         details: 'Token has been invalidated'
        //     };
        // }
        // //Check token metadata
        // const tokenMeta = tokenStore.get(decoded.jti);
        // if (tokenMeta && !tokenMeta.isActive) {
        //     return {
        //         success: false,
        //         error: 'TOKEN_INACTIVE',
        //         details: 'Token is no longer active'
        //     };
        // }

        return {
            success: true,
            decoded: decoded,
            user: decoded.user,
            tokenId: decoded.jti
        };

    } catch (error) {
        let errorType = 'TOKEN_INVALID';

        if (error.name === 'TokenExpiredError') {
            errorType = 'TOKEN_EXPIRED';
        } else if (error.name === 'JsonWebTokenError') {
            errorType = 'TOKEN_MALFORMED';
        }

        return {
            success: false,
            error: errorType,
            details: error.message
        };
    }
}
/**
 * Verify and decode JWT token with blacklist check
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded token data or error
 */
function validateOrgToken(token) {

    try {
        const cleanToken = token.replace('Bearer ', '');

        if (token !== process.env.HIS_ORG_TOKEN) {
            let errorType = 'TOKEN_INVALID';
            return {
                success: false,
                error: errorType,
                details: 'Invalid organisation token'
            };
        }
        return {
            success: true
        };

    } catch (error) {
        let errorType = 'TOKEN_INVALID';

        if (error.name === 'TokenExpiredError') {
            errorType = 'TOKEN_EXPIRED';
        } else if (error.name === 'JsonWebTokenError') {
            errorType = 'TOKEN_MALFORMED';
        }

        return {
            success: false,
            error: errorType,
            details: error.message
        };
    }
}
/**
 * Manually revoke a specific token
 * @param {string} tokenId - Token ID to revoke
 * @param {number} userId - User ID (optional, for additional security)
 * @returns {boolean} Success status
 */
function revokeToken(tokenId, userId = null) {
    const tokenMeta = tokenStore.get(tokenId);

    if (!tokenMeta) return false;

    // Optional: Check if token belongs to the specified user
    if (userId && tokenMeta.userId !== userId) return false;

    // Add to blacklist and mark inactive
    tokenBlacklist.add(tokenId);
    tokenMeta.isActive = false;

    // Remove from active tokens
    const userTokens = activeTokens.get(tokenMeta.userId);
    if (userTokens) {
        userTokens.delete(tokenId);
    }

    return true;
}

/**
 * Revoke all tokens for a user (useful for logout from all devices)
 * @param {number} userId - User ID
 * @param {string} tokenType - Specific token type to revoke (optional)
 * @returns {number} Number of tokens revoked
 */
function revokeAllUserTokens(userId, tokenType = null) {
    const userTokens = activeTokens.get(userId);
    if (!userTokens) return 0;

    let revokedCount = 0;
    userTokens.forEach(tokenId => {
        const tokenMeta = tokenStore.get(tokenId);
        if (tokenMeta && (!tokenType || tokenMeta.tokenType === tokenType)) {
            tokenBlacklist.add(tokenId);
            tokenMeta.isActive = false;
            revokedCount++;
        }
    });

    // Clear active tokens for this user
    if (!tokenType) {
        activeTokens.delete(userId);
    } else {
        // Remove only tokens of specific type
        Array.from(userTokens).forEach(tokenId => {
            const tokenMeta = tokenStore.get(tokenId);
            if (tokenMeta && tokenMeta.tokenType === tokenType) {
                userTokens.delete(tokenId);
            }
        });
    }

    return revokedCount;
}

/**
 * Clean up expired tokens from storage
 */
function cleanupExpiredTokens() {
    const now = new Date();

    tokenStore.forEach((tokenMeta, tokenId) => {
        if (tokenMeta.expiresAt < now) {
            tokenStore.delete(tokenId);
            tokenBlacklist.delete(tokenId);

            const userTokens = activeTokens.get(tokenMeta.userId);
            if (userTokens) {
                userTokens.delete(tokenId);
                if (userTokens.size === 0) {
                    activeTokens.delete(tokenMeta.userId);
                }
            }
        }
    });
}

/**
 * Enhanced middleware for Express.js with token invalidation checks
 */
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            error: 'Access token required',
            code: 'NO_TOKEN'
        });
    }

    const verification = verifyToken(token);

    if (!verification.success) {
        const statusCode = ['TOKEN_EXPIRED', 'TOKEN_REVOKED', 'TOKEN_INACTIVE'].includes(verification.error) ? 401 : 403;
        return res.status(statusCode).json({
            error: verification.error,
            details: verification.details
        });
    }

    req.user = verification.user;
    req.tokenId = verification.tokenId;
    next();
}

/**
 * Convert expiry string to milliseconds
 */
function parseExpiryToMs(expiryStr) {
    const units = {
        's': 1000,
        'm': 60 * 1000,
        'h': 60 * 60 * 1000,
        'd': 24 * 60 * 60 * 1000
    };

    const match = expiryStr.match(/^(\d+)([smhd])$/);
    if (!match) return 3600000;

    const [, value, unit] = match;
    return parseInt(value) * units[unit];
}

// Express.js routes with token invalidation
function setupRoutes(app) {
    // Login route - generates new tokens and invalidates old ones
    app.post('/api/login', async (req, res) => {
        try {
            const { email, password } = req.body;

            // Mock user validation
            const userData = {
                id: 1,
                email: email,
                username: 'user123',
                role: 'user'
            };

            // Generate new access token and invalidate old ones
            const accessToken = generateTokenWithInvalidation(userData, {
                tokenType: 'access',
                invalidateOld: true,
                maxConcurrentTokens: 3 // Allow max 3 concurrent sessions
            });

            const refreshToken = generateTokenWithInvalidation(userData, {
                tokenType: 'refresh',
                expiresIn: '7d',
                invalidateOld: true
            });

            if (accessToken.success && refreshToken.success) {
                res.json({
                    message: 'Login successful',
                    accessToken: accessToken.token,
                    refreshToken: refreshToken.token,
                    expiresIn: accessToken.expiresIn,
                    user: userData
                });
            } else {
                res.status(500).json({ error: 'Token generation failed' });
            }

        } catch (error) {
            res.status(500).json({ error: 'Login failed' });
        }
    });

    // Logout route - revokes current token
    app.post('/api/logout', authenticateToken, (req, res) => {
        const revoked = revokeToken(req.tokenId, req.user.id);

        if (revoked) {
            res.json({ message: 'Logged out successfully' });
        } else {
            res.status(400).json({ error: 'Failed to logout' });
        }
    });

    // Logout from all devices
    app.post('/api/logout-all', authenticateToken, (req, res) => {
        const revokedCount = revokeAllUserTokens(req.user.id);
        res.json({
            message: `Logged out from ${revokedCount} devices`,
            revokedTokens: revokedCount
        });
    });

    // Token refresh route with old token invalidation
    app.post('/api/refresh', (req, res) => {
        const { refreshToken } = req.body;

        const verification = verifyToken(refreshToken);

        if (verification.success) {
            // Generate new access token
            const newAccessToken = generateToken(verification.user, {
                tokenType: 'access'
            });

            // Optionally invalidate the used refresh token
            revokeToken(verification.tokenId);

            res.json({
                accessToken: newAccessToken.token,
                expiresIn: newAccessToken.expiresIn
            });
        } else {
            res.status(403).json({ error: 'Invalid refresh token' });
        }
    });

    // Get active sessions
    app.get('/api/sessions', authenticateToken, (req, res) => {
        const userTokens = activeTokens.get(req.user.id) || new Set();
        const sessions = Array.from(userTokens).map(tokenId => {
            const tokenMeta = tokenStore.get(tokenId);
            return {
                tokenId: tokenId,
                createdAt: tokenMeta?.createdAt,
                expiresAt: tokenMeta?.expiresAt,
                tokenType: tokenMeta?.tokenType,
                isActive: tokenMeta?.isActive
            };
        });

        res.json({ sessions });
    });
}

// Set up cleanup interval (run every hour)
setInterval(cleanupExpiredTokens, 60 * 60 * 1000);

module.exports = {
    generateToken,
    generateTokenWithInvalidation,
    verifyToken,
    revokeToken,
    revokeAllUserTokens,
    invalidateOldTokens,
    authenticateToken,
    cleanupExpiredTokens,
    setupRoutes,
    validateOrgToken,
    JWT_CONFIG,
    generateJitsiToken
};