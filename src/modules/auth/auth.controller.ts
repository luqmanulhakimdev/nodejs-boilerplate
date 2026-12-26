import { Request, Response } from 'express';
import { UnauthorizedError } from '../../errors/AppError';
import { apiResponse } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { AuthService, authService } from './auth.service';

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.service.register(req.body);
    return apiResponse.created(res, result, 'User registered successfully');
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.service.login(req.body);
    return apiResponse.ok(res, result, 'Login successful');
  });

  refresh = asyncHandler(async (req: Request, res: Response) => {
    const tokens = await this.service.refresh(req.body.refreshToken);
    return apiResponse.ok(res, { tokens }, 'Token refreshed successfully');
  });

  me = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const profile = await this.service.getProfile(req.user.id);
    return apiResponse.ok(res, profile);
  });
}

export const authController = new AuthController();
