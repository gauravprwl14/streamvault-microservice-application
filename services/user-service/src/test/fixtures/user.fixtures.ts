import { Role } from '@prisma/client';

export const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
  username: 'testuser',
  passwordHash: '$2b$12$hashedpassword',
  avatar: null,
  role: 'USER' as Role,
  tenantId: 'default',
  isActive: true,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

export const mockAdminUser = {
  ...mockUser,
  id: 'admin-123',
  email: 'admin@example.com',
  username: 'adminuser',
  role: 'ADMIN' as Role,
};

export const mockInactiveUser = {
  ...mockUser,
  id: 'inactive-123',
  email: 'inactive@example.com',
  username: 'inactiveuser',
  isActive: false,
};

export const mockRefreshToken = {
  id: 'token-123',
  token: 'mock-refresh-token',
  userId: mockUser.id,
  expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
  createdAt: new Date(),
  isRevoked: false,
};

export const mockExpiredRefreshToken = {
  ...mockRefreshToken,
  id: 'expired-token-123',
  expiresAt: new Date(Date.now() - 1000), // Expired
};

export const registerDto = {
  email: 'newuser@example.com',
  username: 'newuser',
  password: 'Password123!',
  tenantId: 'default',
};

export const loginDto = {
  email: 'test@example.com',
  password: 'Password123!',
  tenantId: 'default',
};

export const mockJwtPayload = {
  sub: mockUser.id,
  email: mockUser.email,
  username: mockUser.username,
  role: mockUser.role,
  tenantId: mockUser.tenantId,
};

export const mockAuthResponse = {
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: {
    id: mockUser.id,
    email: mockUser.email,
    username: mockUser.username,
    role: mockUser.role,
    tenantId: mockUser.tenantId,
  },
};
