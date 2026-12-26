import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../src/errors/AppError';
import { AuthService } from '../../src/modules/auth/auth.service';
import { IUserRepository, UserEntity } from '../../src/modules/auth/user.repository';
import { hashPassword } from '../../src/utils/crypto';

describe('AuthService', () => {
  let mockRepo: IUserRepository;
  let service: AuthService;
  let sampleUser: UserEntity;

  beforeEach(async () => {
    const passwordHash = await hashPassword('Password123!');
    sampleUser = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Alice Dev',
      email: 'alice@example.com',
      password_hash: passwordHash,
      role: 'user',
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    };

    mockRepo = {
      findByEmail: vi.fn(),
      findById: vi.fn(),
      create: vi.fn(),
    };

    service = new AuthService(mockRepo);
  });

  it('registers a new user and returns JWT tokens', async () => {
    vi.mocked(mockRepo.findByEmail).mockResolvedValue(undefined);
    vi.mocked(mockRepo.create).mockResolvedValue(sampleUser);

    const result = await service.register({
      name: 'Alice Dev',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(result.user.email).toBe('alice@example.com');
    expect(result.tokens.accessToken).toBeTruthy();
    expect(result.tokens.refreshToken).toBeTruthy();
    expect(result.tokens.tokenType).toBe('Bearer');
  });

  it('throws ConflictError when registering an existing email', async () => {
    vi.mocked(mockRepo.findByEmail).mockResolvedValue(sampleUser);

    await expect(
      service.register({
        name: 'Alice Dev',
        email: 'alice@example.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    vi.mocked(mockRepo.findByEmail).mockResolvedValue(sampleUser);

    const result = await service.login({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(result.user.id).toBe(sampleUser.id);
    expect(result.tokens.accessToken).toBeTruthy();

    await expect(
      service.login({
        email: 'alice@example.com',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('refreshes tokens using a valid refresh token', async () => {
    vi.mocked(mockRepo.findById).mockResolvedValue(sampleUser);
    const initial = service.generateTokens(sampleUser);

    const refreshed = await service.refresh(initial.refreshToken);
    expect(refreshed.accessToken).toBeTruthy();
    expect(refreshed.refreshToken).toBeTruthy();
  });

  it('throws NotFoundError when profile user does not exist', async () => {
    vi.mocked(mockRepo.findById).mockResolvedValue(undefined);
    await expect(service.getProfile('missing-id')).rejects.toThrow(NotFoundError);
  });
});
