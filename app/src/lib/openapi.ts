/** @brief openapi 3.0.3 specification for the api */

export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ft_transcendence API',
    version: '1.0.0',
    description: `
## Overview
Welcome to the **ft_transcendence** API documentation. 
This API provides full-stack functionality for our pixel/mspaint social network, including:
- **Authentication & Sessions** (Registration, Login, Logout, Password Recovery via Mailpit)
- **User Management** (Profiles, Role-based Access, Online Presence)
- **Friendships & Social Graph** (Requests, Acceptance, Blocking, Friend Lists)
- **Artwork Gallery & Canvas** (Publishing, Feed pagination, Likes, Comments)
- **Real-Time Direct Messaging** (Chat history and message exchange)

### Authentication Schemes
- **Cookie Authentication**: Protected internal routes rely on the HTTP-only \`auth_token\` JWT cookie issued at login.
- **Public API Key**: Public endpoints accept either an \`X-API-Key\` header or \`?api_key=\` query parameter.
    `,
    contact: {
      name: 'Backend Team',
    },
  },
  servers: [
    {
      url: '/',
      description: 'Current Server',
    },
  ],
  tags: [
    { name: 'Auth', description: 'Authentication, registration, and password recovery' },
    { name: '2FA', description: 'Two-Factor Authentication (TOTP / Google Authenticator)' },
    { name: 'Users', description: 'User profile management, directory search, and security' },
    { name: 'Friendships', description: 'Friend requests, approvals, blocking, and social graph' },
    { name: 'Artworks', description: 'Canvas gallery, feed, publishing, likes, and comments' },
    { name: 'Messages', description: 'Direct messaging and conversation history' },
    { name: 'APIKeys', description: 'Generate, list, and revoke personal API keys (ft_live_...)' },
    { name: 'PublicAPI', description: 'Public REST API (v1) secured via X-API-Key header and rate-limited (60 req/min)' },
  ],
  paths: {
    // ========================================================================
    // AUTHENTICATION
    // ========================================================================
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        operationId: 'registerUser',
        summary: 'Register a new user account',
        description: 'Creates a user account, hashes password with bcrypt (10 rounds), sends a welcome email via Mailpit, and returns the profile.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'username', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'artist@example.com' },
                  username: {
                    type: 'string',
                    minLength: 3,
                    maxLength: 20,
                    pattern: '^[a-zA-Z0-9_-]+$',
                    example: 'pixel_master',
                    description: '3-20 characters alphanumeric, underscores, hyphens. System reserved names and profanity are blocked.',
                  },
                  password: {
                    type: 'string',
                    minLength: 8,
                    maxLength: 72,
                    example: 'SecurePass123!',
                    description: '8-72 characters. Requires uppercase, lowercase, number, and special character.',
                  },
                  bio: { type: 'string', maxLength: 500, example: 'Digital canvas explorer' },
                  avatar: {
                    type: 'string',
                    description: 'Optional MS-Paint canvas Base64 Data URI (data:image/png;base64,...). Defaults to /default-avatar.png if omitted.',
                    example: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
                  },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'User registered successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '400': { description: 'Missing or invalid fields', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'Email or username already in use', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        operationId: 'loginUser',
        summary: 'Authenticate and receive session cookie',
        description: 'Verifies credentials, marks user online, updates lastSeenAt, and sets an HTTP-only JWT auth cookie. If 2FA is enabled, returns a 5-minute tempToken for the 2FA challenge instead of setting the cookie.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['identifier', 'password'],
                properties: {
                  identifier: {
                    type: 'string',
                    example: 'alice',
                    description: 'Username or email address (accepts identifier, usernameOrEmail, or username)',
                  },
                  password: { type: 'string', example: 'password123' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Login successful (sets session cookie) OR 2FA challenge required (returns tempToken).',
            headers: {
              'Set-Cookie': {
                schema: { type: 'string', example: 'auth_token=eyJhbG...; Path=/; HttpOnly; SameSite=Lax' },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    requires2FA: { type: 'boolean', example: false },
                    tempToken: { type: 'string', example: 'eyJhbGciOiJIUzI1Ni...' },
                    message: { type: 'string', example: 'Login successful' },
                  },
                },
              },
            },
          },
          '400': { description: 'Missing credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Invalid username/email or password', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        operationId: 'logoutUser',
        summary: 'Logout current user',
        description: 'Marks user offline, updates lastSeenAt, and expires the auth_token cookie.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Logged out successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Logged out successfully' },
                  },
                },
              },
            },
          },
        },
      },
    },

    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        operationId: 'getCurrentUser',
        summary: 'Get current session user',
        description: 'Returns the authenticated user details from the session cookie.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Current session user profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '401': { description: 'Not authenticated', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        operationId: 'forgotPassword',
        summary: 'Request password reset email',
        description: 'Generates a signed single-use 15-minute token and sends a reset email via Mailpit (SMTP).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'alice@example.com' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Generic success message to prevent user enumeration',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'If that email exists in our system, a password reset link has been sent.' },
                  },
                },
              },
            },
          },
          '400': { description: 'Valid email is required', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/auth/reset-password': {
      post: {
        tags: ['Auth'],
        operationId: 'resetPassword',
        summary: 'Reset password using token',
        description: 'Verifies the cryptographic reset token, checks single-use hash snippet, updates password, and dispatches an alert email.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token', 'newPassword'],
                properties: {
                  token: { type: 'string', example: 'eyJhbGciOiJIUzI1Ni...' },
                  newPassword: { type: 'string', minLength: 6, example: 'newSecurePassword456' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Password reset successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Password successfully reset. You may now log in with your new password.' },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid, expired, or already used token', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    // ========================================================================
    // OAUTH 2.0 (42 SCHOOL)
    // ========================================================================
    '/api/auth/oauth/42': {
      get: {
        tags: ['Auth'],
        operationId: 'initiate42OAuth',
        summary: 'Initiate 42 OAuth 2.0 login redirect',
        description: 'Generates a CSRF state cookie and redirects the browser to https://api.intra.42.fr/oauth/authorize with scope=public.',
        parameters: [
          {
            name: 'redirect',
            in: 'query',
            required: false,
            schema: { type: 'string', default: '/profile' },
            description: 'Relative path to redirect to after successful authentication',
          },
        ],
        responses: {
          '307': {
            description: 'Redirects browser to 42 Intra authorization endpoint',
          },
          '500': {
            description: '42 OAuth credentials not configured',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },

    '/api/auth/oauth/42/callback': {
      get: {
        tags: ['Auth'],
        operationId: 'handle42OAuthCallback',
        summary: '42 OAuth 2.0 callback handler',
        description: 'Validates CSRF state, exchanges code for 42 access token, fetches /v2/me profile, provisions/links user account, handles 2FA challenge if enabled, and sets the auth_token session cookie.',
        parameters: [
          { name: 'code', in: 'query', required: true, schema: { type: 'string' }, description: 'Authorization code from 42 Intra' },
          { name: 'state', in: 'query', required: true, schema: { type: 'string' }, description: 'CSRF state token matching oauth_42_state cookie' },
        ],
        responses: {
          '307': {
            description: 'Redirects to /profile (with auth_token cookie set) or /login?requires2FA=true&tempToken=... if 2FA is active',
          },
        },
      },
    },

    // ========================================================================
    // TWO-FACTOR AUTHENTICATION (2FA)
    // ========================================================================
    '/api/auth/2fa/status': {
      get: {
        tags: ['2FA'],
        operationId: 'get2FAStatus',
        summary: 'Check 2FA status',
        description: 'Returns whether two-factor authentication is currently enabled for the authenticated user.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: '2FA status',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    enabled: { type: 'boolean', example: false },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized' },
        },
      },
    },

    '/api/auth/2fa/setup': {
      post: {
        tags: ['2FA'],
        operationId: 'setup2FA',
        summary: 'Initiate 2FA setup',
        description: 'Generates a fresh Base32 TOTP secret and a QR code Data URL to scan with Google Authenticator or Authy.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: '2FA enrollment credentials',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    secret: { type: 'string', example: 'VOUFES4Y5EGSJDH2FKUP7FVHUODPKPD5' },
                    otpauthUrl: { type: 'string', example: 'otpauth://totp/ft_transcendence:alice?secret=...&issuer=ft_transcendence' },
                    qrCodeUrl: { type: 'string', example: 'data:image/png;base64,iVBORw0KGgo...' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
          '400': { description: '2FA already enabled' },
          '401': { description: 'Unauthorized' },
        },
      },
    },

    '/api/auth/2fa/enable': {
      post: {
        tags: ['2FA'],
        operationId: 'enable2FA',
        summary: 'Activate 2FA with 6-digit code',
        description: 'Verifies the initial 6-digit TOTP code generated by the user authenticator app and officially activates 2FA.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code'],
                properties: {
                  code: { type: 'string', minLength: 6, maxLength: 6, example: '123456' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: '2FA activated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Two-factor authentication has been successfully enabled' },
                    enabled: { type: 'boolean', example: true },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid verification code or setup not initiated' },
          '401': { description: 'Unauthorized' },
        },
      },
    },

    '/api/auth/2fa/disable': {
      post: {
        tags: ['2FA'],
        operationId: 'disable2FA',
        summary: 'Disable 2FA',
        description: 'Deactivates 2FA. Verified via either 6-digit TOTP code or current account password.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  code: { type: 'string', example: '123456' },
                  password: { type: 'string', example: 'password123' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: '2FA deactivated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Two-factor authentication has been disabled successfully' },
                    enabled: { type: 'boolean', example: false },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid code, wrong password, or 2FA was not active' },
          '401': { description: 'Unauthorized' },
        },
      },
    },

    '/api/auth/2fa/verify': {
      post: {
        tags: ['2FA'],
        operationId: 'verify2FA',
        summary: 'Complete 2FA login challenge',
        description: 'Validates the temporary 5-minute ticket from initial login or OAuth alongside the 6-digit TOTP code, then issues the final session cookie.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['tempToken', 'code'],
                properties: {
                  tempToken: { type: 'string', example: 'eyJhbGciOiJIUzI1Ni...' },
                  code: { type: 'string', minLength: 6, maxLength: 6, example: '123456' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Authentication successful. Sets session cookie.',
            headers: {
              'Set-Cookie': {
                schema: { type: 'string', example: 'auth_token=eyJ...; HttpOnly; Path=/;' },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Authentication successful' },
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid verification code' },
          '401': { description: 'Invalid or expired temporary 2FA ticket' },
        },
      },
    },

    // ========================================================================
    // USERS
    // ========================================================================
    '/api/users': {
      get: {
        tags: ['Users'],
        operationId: 'listUsers',
        summary: 'List and search users',
        description: 'Returns a paginated list of users with optional search and online status filter.',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Search term for username or email' },
          { name: 'online', in: 'query', schema: { type: 'boolean' }, description: 'Filter by online status (true/false)' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 }, description: 'Page number' },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 }, description: 'Number of users per page (max 50)' },
        ],
        responses: {
          '200': {
            description: 'Paginated user list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    users: { type: 'array', items: { $ref: '#/components/schemas/User' } },
                    pagination: { $ref: '#/components/schemas/Pagination' },
                  },
                },
              },
            },
          },
        },
      },
    },

    '/api/users/{identifier}': {
      get: {
        tags: ['Users'],
        operationId: 'getUserByIdentifier',
        summary: 'Get public user profile',
        description: 'Look up a user profile by numeric ID or username. Includes engagement stats and recent artworks.',
        parameters: [
          { name: 'identifier', in: 'path', required: true, schema: { type: 'string' }, description: 'User ID (e.g. 1) or Username (e.g. alice)' },
        ],
        responses: {
          '200': {
            description: 'User profile with statistics',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/UserProfile' },
                  },
                },
              },
            },
          },
          '404': { description: 'User not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/users/me': {
      get: {
        tags: ['Users'],
        operationId: 'getMyProfile',
        summary: 'Get current user profile',
        description: 'Retrieves complete profile details for the authenticated user.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Current user profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      patch: {
        tags: ['Users'],
        operationId: 'updateMyProfile',
        summary: 'Update current user profile',
        description: 'Updates bio, username, or avatar. If username changes, automatically re-issues an updated session JWT cookie.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  username: { type: 'string', minLength: 3, maxLength: 20, example: 'alice_in_wonderland' },
                  bio: { type: 'string', maxLength: 500, example: 'Pixel artist and game designer' },
                  avatarUrl: { type: 'string', example: '/img/profile1.png' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Profile updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Profile updated successfully' },
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '400': { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'Username already taken', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/users/me/avatar': {
      post: {
        tags: ['Users'],
        operationId: 'uploadAvatar',
        summary: 'Upload or draw user avatar',
        description: 'Accepts either a `multipart/form-data` image file (`file` field: PNG, JPEG, WebP up to 2 MB) or a JSON payload containing an MS-Paint canvas Base64 Data URI (`{"avatar": "data:image/png;base64,..."}`). Validates magic bytes, saves to `/uploads/avatars/`, and updates `user.avatarUrl`.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['avatar'],
                properties: {
                  avatar: {
                    type: 'string',
                    example: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
                  },
                },
              },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  file: { type: 'string', format: 'binary', description: 'PNG, JPEG, or WebP file (max 2 MB)' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Avatar updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Avatar updated successfully' },
                    avatarUrl: { type: 'string', example: '/uploads/avatars/avatar-1-1760000000000-a1b2c3.png' },
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid image format or file exceeds 2 MB' },
          '401': { description: 'Authentication required' },
        },
      },
      delete: {
        tags: ['Users'],
        operationId: 'resetAvatar',
        summary: 'Reset avatar to default',
        description: 'Removes the user custom uploaded avatar file from disk and resets `avatarUrl` back to `/default-avatar.png`.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Avatar reset to default',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Avatar reset to default' },
                    avatarUrl: { type: 'string', example: '/default-avatar.png' },
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '401': { description: 'Authentication required' },
        },
      },
    },

    '/api/users/me/password': {
      patch: {
        tags: ['Users'],
        operationId: 'changePassword',
        summary: 'Change password',
        description: 'Verifies current password, hashes new password with bcrypt (10 rounds), and dispatches a security notification email.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string', example: 'password123' },
                  newPassword: { type: 'string', minLength: 6, example: 'brandNewPassword456' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Password changed successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Password successfully updated' },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid input or new password identical to current', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Incorrect current password or unauthenticated', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/users/me/email': {
      patch: {
        tags: ['Users'],
        operationId: 'requestEmailChange',
        summary: 'Request email change',
        description: 'Validates new email address, generates a signed 60-minute confirmation token, and dispatches a verification email to the new address.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'newartist@example.com' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Confirmation email dispatched',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'A confirmation link has been sent to your new email address.' },
                    newEmail: { type: 'string', example: 'newartist@example.com' },
                  },
                },
              },
            },
          },
          '400': { description: 'Validation error or identical email', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'Email already in use', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/users/me/email/confirm': {
      get: {
        tags: ['Users'],
        operationId: 'confirmEmailChangeGet',
        summary: 'Confirm email change via link click',
        description: 'Verifies the email confirmation token, updates user email in database, and redirects to confirmation page.',
        parameters: [
          { name: 'token', in: 'query', required: true, schema: { type: 'string' }, description: 'Signed verification token from email' },
        ],
        responses: {
          '302': { description: 'Redirect to confirmation UI page' },
          '400': { description: 'Invalid or expired token' },
        },
      },
      post: {
        tags: ['Users'],
        operationId: 'confirmEmailChangePost',
        summary: 'Confirm email change via API call',
        description: 'Verifies the email confirmation token, updates user email in database, and returns updated user details.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token'],
                properties: {
                  token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Email updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Email address updated successfully' },
                    email: { type: 'string', example: 'newartist@example.com' },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid or expired token', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'User not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'Email taken by another user', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },


    // ========================================================================
    // FRIENDSHIPS & SOCIAL
    // ========================================================================
    '/api/friends': {
      get: {
        tags: ['Friendships'],
        operationId: 'listFriends',
        summary: 'List user friends',
        description: 'Retrieves all accepted bidirectional friendships for the logged-in user, with optional online filter.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'online', in: 'query', schema: { type: 'boolean' }, description: 'Filter only online friends' },
        ],
        responses: {
          '200': {
            description: 'List of accepted friends',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    friends: { type: 'array', items: { $ref: '#/components/schemas/FriendItem' } },
                    total: { type: 'integer', example: 12 },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/friends/request': {
      post: {
        tags: ['Friendships'],
        operationId: 'sendFriendRequest',
        summary: 'Send a friend request',
        description: 'Sends a friend request by username or user ID. If an inverse pending request exists, automatically accepts it.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  targetUserId: { type: 'integer', example: 2 },
                  targetUsername: { type: 'string', example: 'bob' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Friend request sent or mutual friendship accepted',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Friend request sent' },
                    friendship: { $ref: '#/components/schemas/Friendship' },
                  },
                },
              },
            },
          },
          '400': { description: 'Cannot friend yourself or missing target', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Target user not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'Relationship already exists (accepted, pending, or blocked)', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/friends/requests': {
      get: {
        tags: ['Friendships'],
        operationId: 'listPendingFriendRequests',
        summary: 'List pending friend requests',
        description: 'Lists all incoming and outgoing pending friend requests for the current user.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Incoming and outgoing requests',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    incoming: { type: 'array', items: { $ref: '#/components/schemas/Friendship' } },
                    outgoing: { type: 'array', items: { $ref: '#/components/schemas/Friendship' } },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/friends/{id}': {
      patch: {
        tags: ['Friendships'],
        operationId: 'respondFriendRequest',
        summary: 'Accept, reject, or block friend request',
        description: 'Updates friendship state. Only the recipient can accept; either party can reject or block.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Friendship record ID' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['action'],
                properties: {
                  action: { type: 'string', enum: ['ACCEPT', 'REJECT', 'BLOCK'], example: 'ACCEPT' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Action applied successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Friend request accepted' },
                    friendship: { $ref: '#/components/schemas/Friendship' },
                  },
                },
              },
            },
          },
          '403': { description: 'Forbidden: only recipient can accept', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Friendship not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      delete: {
        tags: ['Friendships'],
        operationId: 'removeFriend',
        summary: 'Unfriend or cancel request',
        description: 'Removes the friendship or cancels an existing pending request.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Friendship record ID' },
        ],
        responses: {
          '200': {
            description: 'Friendship removed',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Friendship removed successfully' },
                  },
                },
              },
            },
          },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Friendship not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/users/{identifier}/friends': {
      get: {
        tags: ['Friendships'],
        operationId: 'listUserFriends',
        summary: 'Get public friend list of a user',
        description: 'Returns the accepted friends of any user by ID or username.',
        parameters: [
          { name: 'identifier', in: 'path', required: true, schema: { type: 'string' }, description: 'User ID or Username' },
          { name: 'online', in: 'query', schema: { type: 'boolean' }, description: 'Filter only online friends' },
        ],
        responses: {
          '200': {
            description: 'Public friends list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { type: 'object', properties: { id: { type: 'integer' }, username: { type: 'string' } } },
                    friends: { type: 'array', items: { $ref: '#/components/schemas/FriendItem' } },
                    total: { type: 'integer', example: 8 },
                  },
                },
              },
            },
          },
          '404': { description: 'User not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    // ========================================================================
    // ARTWORKS & GALLERY
    // ========================================================================
    '/api/artworks': {
      get: {
        tags: ['Artworks'],
        operationId: 'listArtworks',
        summary: 'List artworks feed',
        description: 'Retrieves a paginated artwork feed. Supports sorting by recent or popular, search, and author filtering by username or ID.',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 }, description: 'Page number' },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 }, description: 'Artworks per page (max 50)' },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['recent', 'popular'], default: 'recent' }, description: 'Sort criteria' },
          { name: 'author', in: 'query', schema: { type: 'string' }, description: 'Filter by author username (e.g. alice) or ID (e.g. 1)' },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Search term for title or description' },
        ],
        responses: {
          '200': {
            description: 'Paginated artwork feed',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    artworks: { type: 'array', items: { $ref: '#/components/schemas/Artwork' } },
                    pagination: { $ref: '#/components/schemas/Pagination' },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Artworks'],
        operationId: 'createArtwork',
        summary: 'Publish a new artwork',
        description: 'Publishes an artwork (canvas base64 export data URI or image URL) associated with the current user session.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'imageUrl'],
                properties: {
                  title: { type: 'string', minLength: 1, maxLength: 100, example: 'Neon Cyberpunk Alley' },
                  description: { type: 'string', maxLength: 1000, example: 'Hand-drawn pixel art canvas' },
                  imageUrl: { type: 'string', example: 'data:image/png;base64,iVBORw0KGgo...' },
                  isPremium: { type: 'boolean', default: false },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Artwork created successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    artwork: { $ref: '#/components/schemas/Artwork' },
                  },
                },
              },
            },
          },
          '400': { description: 'Missing required title or imageUrl', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/artworks/{id}': {
      get: {
        tags: ['Artworks'],
        operationId: 'getArtworkById',
        summary: 'Get artwork details',
        description: 'Returns single artwork details including author profile, like counts, and comments.',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        responses: {
          '200': {
            description: 'Artwork details',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    artwork: { $ref: '#/components/schemas/Artwork' },
                  },
                },
              },
            },
          },
          '404': { description: 'Artwork not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      put: {
        tags: ['Artworks'],
        operationId: 'updateArtwork',
        summary: 'Update artwork details',
        description: 'Updates artwork title or description. Allowed only for the original author.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string', minLength: 1, maxLength: 100, example: 'Updated Title' },
                  description: { type: 'string', maxLength: 1000, example: 'Updated description' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Artwork updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    artwork: { $ref: '#/components/schemas/Artwork' },
                  },
                },
              },
            },
          },
          '403': { description: 'Forbidden: not the author', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Artwork not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      delete: {
        tags: ['Artworks'],
        operationId: 'deleteArtwork',
        summary: 'Delete artwork',
        description: 'Deletes an artwork. Permitted for the author or users with ADMIN/MODERATOR roles.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        responses: {
          '200': {
            description: 'Artwork deleted successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Artwork deleted successfully' },
                  },
                },
              },
            },
          },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Artwork not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/artworks/{id}/like': {
      post: {
        tags: ['Artworks'],
        operationId: 'toggleArtworkLike',
        summary: 'Toggle like on artwork',
        description: 'Idempotent toggle: likes if not liked yet, or unlikes if already liked.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        responses: {
          '200': {
            description: 'Like toggled',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    liked: { type: 'boolean', example: true },
                    likesCount: { type: 'integer', example: 42 },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Artwork not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/artworks/{id}/comments': {
      get: {
        tags: ['Artworks'],
        operationId: 'listArtworkComments',
        summary: 'List comments on artwork',
        description: 'Retrieves all comments on an artwork in chronological order.',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        responses: {
          '200': {
            description: 'List of comments',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    comments: { type: 'array', items: { $ref: '#/components/schemas/Comment' } },
                    total: { type: 'integer', example: 5 },
                  },
                },
              },
            },
          },
          '404': { description: 'Artwork not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      post: {
        tags: ['Artworks'],
        operationId: 'addArtworkComment',
        summary: 'Add a comment to artwork',
        description: 'Creates a new comment on an artwork under the authenticated user.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: {
                  content: { type: 'string', minLength: 1, maxLength: 500, example: 'Incredible use of colors!' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Comment created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    comment: { $ref: '#/components/schemas/Comment' },
                  },
                },
              },
            },
          },
          '400': { description: 'Comment content cannot be empty', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Artwork not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    // ========================================================================
    // MESSAGES
    // ========================================================================
    '/api/messages/conversations': {
      get: {
        tags: ['Messages'],
        operationId: 'listConversations',
        summary: 'List chat conversations inbox',
        description: 'Retrieves all direct message conversation threads for the authenticated user, including the last message snippet, unread count, and user details.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 }, description: 'Maximum conversations to fetch (max 100)' },
        ],
        responses: {
          '200': {
            description: 'List of conversations',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    total: { type: 'integer' },
                    totalUnread: { type: 'integer' },
                    conversations: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          user: {
                            type: 'object',
                            properties: {
                              id: { type: 'integer' },
                              username: { type: 'string' },
                              avatarUrl: { type: 'string', nullable: true },
                              isOnline: { type: 'boolean' },
                              lastSeenAt: { type: 'string', format: 'date-time', nullable: true },
                            },
                          },
                          lastMessage: {
                            type: 'object',
                            properties: {
                              id: { type: 'integer' },
                              content: { type: 'string' },
                              senderId: { type: 'integer' },
                              receiverId: { type: 'integer' },
                              isRead: { type: 'boolean' },
                              createdAt: { type: 'string', format: 'date-time' },
                            },
                          },
                          unreadCount: { type: 'integer' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/messages': {
      get: {
        tags: ['Messages'],
        operationId: 'listMessages',
        summary: 'Get direct message history',
        description: 'Retrieves chronological chat history between current authenticated user and a specific friend (`?withUserId=<id>`). Automatically marks incoming messages as read.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'withUserId', in: 'query', required: true, schema: { type: 'integer' }, description: 'User ID of chat partner' },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 }, description: 'Maximum messages to fetch (max 100)' },
          { name: 'before', in: 'query', schema: { type: 'string', format: 'date-time' }, description: 'Cursor timestamp for pagination' },
        ],
        responses: {
          '200': {
            description: 'Chat history array',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    messages: { type: 'array', items: { $ref: '#/components/schemas/Message' } },
                  },
                },
              },
            },
          },
          '400': { description: 'withUserId query parameter is required', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      post: {
        tags: ['Messages'],
        operationId: 'sendMessage',
        summary: 'Send a direct message',
        description: 'Sends a direct message to another user. Verified against session spoofing.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['receiverId', 'content'],
                properties: {
                  receiverId: { type: 'integer', example: 2 },
                  content: { type: 'string', minLength: 1, maxLength: 2000, example: 'Hey! Loved your new painting!' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Message sent successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { $ref: '#/components/schemas/Message' },
                  },
                },
              },
            },
          },
          '400': { description: 'Cannot message yourself or missing content', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Recipient user not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    // ========================================================================
    // API KEY MANAGEMENT (INTERNAL)
    // ========================================================================
    '/api/keys': {
      get: {
        tags: ['APIKeys'],
        operationId: 'listApiKeys',
        summary: 'List your active API keys',
        description: 'Returns all API keys belonging to the currently logged-in user, including creation and last-used timestamps.',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Array of user API keys',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    keys: { type: 'array', items: { $ref: '#/components/schemas/ApiKey' } },
                  },
                },
              },
            },
          },
          '401': { description: 'Authentication required', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      post: {
        tags: ['APIKeys'],
        operationId: 'createApiKey',
        summary: 'Generate a new API key',
        description: 'Creates a new `ft_live_...` API key tied to the current user session (max 10 keys per user).',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 60, example: 'My Portfolio Bot' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'API key generated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'API key generated successfully' },
                    apiKey: { $ref: '#/components/schemas/ApiKey' },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid key name or max key limit reached', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Authentication required', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },

    '/api/keys/{id}': {
      delete: {
        tags: ['APIKeys'],
        operationId: 'revokeApiKey',
        summary: 'Revoke an API key',
        description: 'Permanently revokes and deletes an API key by ID.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'API key ID' },
        ],
        responses: {
          '200': {
            description: 'API key revoked',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'API key revoked successfully' },
                    id: { type: 'integer', example: 1 },
                  },
                },
              },
            },
          },
          '401': { description: 'Authentication required' },
          '403': { description: 'Forbidden: Not the key owner' },
          '404': { description: 'API key not found' },
        },
      },
    },

    // ========================================================================
    // PUBLIC REST API (v1) - API KEY SECURED & RATE LIMITED
    // ========================================================================
    '/api/v1/artworks': {
      get: {
        tags: ['PublicAPI'],
        operationId: 'publicListArtworks',
        summary: '[Public v1] List artworks feed',
        description: 'Retrieves a paginated public artwork feed. Requires a valid `X-API-Key` header (e.g. `ft_live_your_api_key_here`) or `?api_key=` query param. Rate-limited to 60 requests/min.',
        security: [{ apiKeyHeader: [] }, { apiKeyQuery: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 }, description: 'Page number' },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 }, description: 'Items per page (max 50)' },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['recent', 'popular'], default: 'recent' }, description: 'Sort order' },
          { name: 'author', in: 'query', schema: { type: 'string' }, description: 'Filter by author username or ID' },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Search in title or description' },
        ],
        responses: {
          '200': {
            description: 'Paginated artworks with X-RateLimit-* headers',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    artworks: { type: 'array', items: { $ref: '#/components/schemas/Artwork' } },
                    pagination: { $ref: '#/components/schemas/Pagination' },
                  },
                },
              },
            },
          },
          '401': { description: 'Missing or invalid API key' },
          '429': { description: 'Rate limit exceeded (60 req/min)' },
        },
      },
      post: {
        tags: ['PublicAPI'],
        operationId: 'publicCreateArtwork',
        summary: '[Public v1] Publish a new artwork',
        description: 'Publishes a new artwork authored by the owner of the supplied API key.',
        security: [{ apiKeyHeader: [] }, { apiKeyQuery: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'imageUrl'],
                properties: {
                  title: { type: 'string', minLength: 1, maxLength: 100, example: 'Automated Pixel Sunrise' },
                  description: { type: 'string', maxLength: 1000, example: 'Published via Public REST API v1' },
                  imageUrl: { type: 'string', example: '/img/star.png' },
                  isPremium: { type: 'boolean', default: false },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Artwork published',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string' },
                    artwork: { $ref: '#/components/schemas/Artwork' },
                  },
                },
              },
            },
          },
          '400': { description: 'Validation error' },
          '401': { description: 'Missing or invalid API key' },
          '429': { description: 'Rate limit exceeded' },
        },
      },
    },

    '/api/v1/artworks/{id}': {
      get: {
        tags: ['PublicAPI'],
        operationId: 'publicGetArtworkById',
        summary: '[Public v1] Get single artwork details',
        description: 'Fetches a single artwork by ID, including author metadata, like count, and comments.',
        security: [{ apiKeyHeader: [] }, { apiKeyQuery: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        responses: {
          '200': {
            description: 'Artwork details',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    artwork: { $ref: '#/components/schemas/Artwork' },
                  },
                },
              },
            },
          },
          '401': { description: 'Missing or invalid API key' },
          '404': { description: 'Artwork not found' },
          '429': { description: 'Rate limit exceeded' },
        },
      },
      put: {
        tags: ['PublicAPI'],
        operationId: 'publicUpdateArtwork',
        summary: '[Public v1] Update an artwork',
        description: 'Updates an artwork title, description, or premium flag. Permitted for the author or ADMIN/MODERATOR key owners.',
        security: [{ apiKeyHeader: [] }, { apiKeyQuery: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string', minLength: 1, maxLength: 100, example: 'Updated Pixel Sunrise' },
                  description: { type: 'string', maxLength: 1000, example: 'Updated description via Public API' },
                  isPremium: { type: 'boolean', example: false },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Artwork updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string' },
                    artwork: { $ref: '#/components/schemas/Artwork' },
                  },
                },
              },
            },
          },
          '400': { description: 'Validation error' },
          '401': { description: 'Missing or invalid API key' },
          '403': { description: 'Forbidden: Not the author' },
          '404': { description: 'Artwork not found' },
          '429': { description: 'Rate limit exceeded' },
        },
      },
      delete: {
        tags: ['PublicAPI'],
        operationId: 'publicDeleteArtwork',
        summary: '[Public v1] Delete an artwork',
        description: 'Deletes an artwork by ID. Permitted for the author or ADMIN/MODERATOR key owners.',
        security: [{ apiKeyHeader: [] }, { apiKeyQuery: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Artwork ID' },
        ],
        responses: {
          '200': {
            description: 'Artwork deleted',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Artwork deleted successfully' },
                    id: { type: 'integer', example: 1 },
                  },
                },
              },
            },
          },
          '401': { description: 'Missing or invalid API key' },
          '403': { description: 'Forbidden' },
          '404': { description: 'Artwork not found' },
          '429': { description: 'Rate limit exceeded' },
        },
      },
    },

    '/api/v1/users': {
      get: {
        tags: ['PublicAPI'],
        operationId: 'publicListUsers',
        summary: '[Public v1] List and search users',
        description: 'Returns a paginated list of public user profiles (excluding private fields like email).',
        security: [{ apiKeyHeader: [] }, { apiKeyQuery: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Search by username or bio' },
          { name: 'online', in: 'query', schema: { type: 'boolean' }, description: 'Filter by online status' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 }, description: 'Page number' },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 }, description: 'Items per page (max 100)' },
        ],
        responses: {
          '200': {
            description: 'Paginated public user list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    users: { type: 'array', items: { $ref: '#/components/schemas/User' } },
                    pagination: { $ref: '#/components/schemas/Pagination' },
                  },
                },
              },
            },
          },
          '401': { description: 'Missing or invalid API key' },
          '429': { description: 'Rate limit exceeded' },
        },
      },
    },

    '/api/v1/users/{identifier}': {
      get: {
        tags: ['PublicAPI'],
        operationId: 'publicGetUserByIdentifier',
        summary: '[Public v1] Get public user profile & stats',
        description: 'Fetches a user profile by numeric ID or username, including engagement counts and recent artworks.',
        security: [{ apiKeyHeader: [] }, { apiKeyQuery: [] }],
        parameters: [
          { name: 'identifier', in: 'path', required: true, schema: { type: 'string' }, description: 'User ID (e.g. 1) or username (e.g. alice)' },
        ],
        responses: {
          '200': {
            description: 'Public user profile with stats',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/UserProfile' },
                  },
                },
              },
            },
          },
          '401': { description: 'Missing or invalid API key' },
          '404': { description: 'User not found' },
          '429': { description: 'Rate limit exceeded' },
        },
      },
    },
  },

  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'auth_token',
        description: 'HTTP-only session cookie containing signed JWT token',
      },
      apiKeyHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'X-API-Key',
        description: 'Public API Key header for external integration',
      },
      apiKeyQuery: {
        type: 'apiKey',
        in: 'query',
        name: 'api_key',
        description: 'Public API Key query parameter',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          email: { type: 'string', format: 'email', example: 'alice@example.com' },
          username: { type: 'string', example: 'alice' },
          bio: { type: 'string', nullable: true, example: 'Digital painter & canvas explorer 🎨' },
          avatarUrl: { type: 'string', nullable: true, example: '/img/profile1.png' },
          role: { type: 'string', enum: ['USER', 'MODERATOR', 'ADMIN'], example: 'ADMIN' },
          isOnline: { type: 'boolean', example: true },
          lastSeenAt: { type: 'string', format: 'date-time' },
          twoFactorEnabled: { type: 'boolean', example: false },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      UserProfile: {
        allOf: [
          { $ref: '#/components/schemas/User' },
          {
            type: 'object',
            properties: {
              stats: {
                type: 'object',
                properties: {
                  artworksCount: { type: 'integer', example: 14 },
                  friendsCount: { type: 'integer', example: 5 },
                  likesReceived: { type: 'integer', example: 87 },
                },
              },
              recentArtworks: {
                type: 'array',
                items: { $ref: '#/components/schemas/Artwork' },
              },
            },
          },
        ],
      },
      Artwork: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          title: { type: 'string', example: 'Neon Sunset Boulevard' },
          description: { type: 'string', nullable: true, example: 'Vibrant twilight cityscape' },
          imageUrl: { type: 'string', example: '/img/star.png' },
          isPremium: { type: 'boolean', example: false },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          author: {
            type: 'object',
            properties: {
              id: { type: 'integer', example: 1 },
              username: { type: 'string', example: 'alice' },
              avatarUrl: { type: 'string', example: '/img/profile1.png' },
            },
          },
          likesCount: { type: 'integer', example: 18 },
          commentsCount: { type: 'integer', example: 4 },
          isLiked: { type: 'boolean', example: true },
        },
      },
      Comment: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 10 },
          content: { type: 'string', example: 'The lighting here is stunning!' },
          createdAt: { type: 'string', format: 'date-time' },
          user: {
            type: 'object',
            properties: {
              id: { type: 'integer', example: 2 },
              username: { type: 'string', example: 'bob' },
              avatarUrl: { type: 'string', example: '/img/profile2.png' },
            },
          },
        },
      },
      FriendItem: {
        type: 'object',
        properties: {
          friendshipId: { type: 'integer', example: 4 },
          id: { type: 'integer', example: 2 },
          username: { type: 'string', example: 'bob' },
          avatarUrl: { type: 'string', example: '/img/profile2.png' },
          bio: { type: 'string', example: 'Generative code artist 🚀' },
          isOnline: { type: 'boolean', example: true },
          lastSeenAt: { type: 'string', format: 'date-time' },
          friendsSince: { type: 'string', format: 'date-time' },
        },
      },
      Friendship: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          requesterId: { type: 'integer', example: 1 },
          addresseeId: { type: 'integer', example: 2 },
          status: { type: 'string', enum: ['PENDING', 'ACCEPTED', 'BLOCKED'], example: 'ACCEPTED' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          partner: { $ref: '#/components/schemas/User' },
        },
      },
      Message: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 101 },
          senderId: { type: 'integer', example: 1 },
          receiverId: { type: 'integer', example: 2 },
          content: { type: 'string', example: 'Hey Bob! Ready for canvas?' },
          isRead: { type: 'boolean', example: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 12 },
          total: { type: 'integer', example: 100 },
          totalPages: { type: 'integer', example: 9 },
        },
      },
      ApiKey: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          name: { type: 'string', example: 'Alice Portfolio Bot' },
          key: { type: 'string', example: 'ft_live_your_api_key_here' },
          createdAt: { type: 'string', format: 'date-time' },
          lastUsedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Resource not found' },
        },
      },
    },
  },
};
