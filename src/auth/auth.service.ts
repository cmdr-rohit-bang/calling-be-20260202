import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
  private otpStore: Map<string, string> = new Map(); // mobile -> otp

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async sendOtp(mobile: string): Promise<{ success: boolean; mobile: string }> {
    let user = await this.usersService.findByMobile(mobile);
    if (!user) {
      user = await this.usersService.createUser(mobile);
    }

    this.otpStore.set(mobile, '123456');

    setTimeout(() => {
      this.otpStore.delete(mobile);
    }, 5 * 60 * 1000);

    return { success: true, mobile };
  }

  async verifyOtp(
    mobile: string,
    otp: string,
  ): Promise<{ token: string; user: Record<string, unknown> }> {
    let user = await this.usersService.findByMobile(mobile);
    if (!user) {
      await this.usersService.createUser(mobile);
      user = await this.usersService.findByMobile(mobile);
    }

    const payload = { userId: user!.id, mobile: user!.mobile };
    const token = this.jwtService.sign(payload, { expiresIn: '30d' });

    return {
      token,
      user: {
        id: user!.id,
        mobile: user!.mobile,
        name: user!.name,
        isRegistered: user!.isRegistered,
      },
    };
  }

  async registerUser(
    userId: string,
    name: string,
  ): Promise<{
    id: string;
    mobile: string;
    name: string | null;
    isRegistered: boolean;
  }> {
    const user = await this.usersService.updateUser(userId, {
      name,
      isRegistered: true,
    });

    return {
      id: user.id,
      mobile: user.mobile,
      name: user.name,
      isRegistered: user.isRegistered,
    };
  }
}
