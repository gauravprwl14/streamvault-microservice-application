import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { UsersService } from './users.service';
import { PrismaService } from '../../database/prisma.service';
import { mockUser, mockAdminUser } from '../../test/fixtures/user.fixtures';

describe('UsersService', () => {
  let service: UsersService;
  let prismaService: PrismaService;

  const mockPrismaService = {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    refreshToken: {
      deleteMany: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prismaService = module.get<PrismaService>(PrismaService);
  });

  describe('findById', () => {
    it('should return a user by id', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findById(
        mockUser.id,
        mockUser.id,
        mockUser.tenantId,
      );

      expect(result).toBeDefined();
      expect(result.id).toBe(mockUser.id);
      expect(result.email).toBe(mockUser.email);
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.findById('nonexistent', mockUser.id, mockUser.tenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for different tenant', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        tenantId: 'different-tenant',
      });

      await expect(
        service.findById(mockUser.id, mockUser.id, mockUser.tenantId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('findMe', () => {
    it('should return the current user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findMe(mockUser.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(mockUser.id);
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.findMe('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update user successfully', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.findFirst.mockResolvedValue(null);
      mockPrismaService.user.update.mockResolvedValue({
        ...mockUser,
        username: 'updateduser',
      });

      const result = await service.update(
        mockUser.id,
        { username: 'updateduser' },
        mockUser.id,
        mockUser.tenantId,
      );

      expect(result.username).toBe('updateduser');
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.update(
          'nonexistent',
          { username: 'test' },
          mockUser.id,
          mockUser.tenantId,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for different tenant', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        tenantId: 'different-tenant',
      });

      await expect(
        service.update(
          mockUser.id,
          { username: 'test' },
          mockUser.id,
          mockUser.tenantId,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when updating another user profile', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.update(
          mockUser.id,
          { username: 'test' },
          'different-user-id',
          mockUser.tenantId,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException if username already exists', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.findFirst.mockResolvedValue({
        ...mockUser,
        id: 'another-user-id',
      });

      await expect(
        service.update(
          mockUser.id,
          { username: 'existinguser' },
          mockUser.id,
          mockUser.tenantId,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('delete', () => {
    it('should soft delete user successfully', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });
      mockPrismaService.refreshToken.deleteMany.mockResolvedValue({ count: 0 });

      await service.delete(
        mockUser.id,
        mockUser.id,
        mockUser.tenantId,
        'USER',
      );

      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: { isActive: false },
      });
      expect(mockPrismaService.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
      });
    });

    it('should allow admin to delete any user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });
      mockPrismaService.refreshToken.deleteMany.mockResolvedValue({ count: 0 });

      await service.delete(
        mockUser.id,
        mockAdminUser.id,
        mockUser.tenantId,
        'ADMIN',
      );

      expect(mockPrismaService.user.update).toHaveBeenCalled();
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.delete('nonexistent', mockUser.id, mockUser.tenantId, 'USER'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for different tenant', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        tenantId: 'different-tenant',
      });

      await expect(
        service.delete(mockUser.id, mockUser.id, mockUser.tenantId, 'USER'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when non-admin tries to delete another user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.delete(
          mockUser.id,
          'different-user-id',
          mockUser.tenantId,
          'USER',
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
