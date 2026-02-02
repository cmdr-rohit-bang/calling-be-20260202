import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('send-otp')
  async sendOtp(@Body(ValidationPipe) sendOtpDto: SendOtpDto) {
    return this.authService.sendOtp(sendOtpDto.mobile);
  }

  @Post('verify-otp')
  async verifyOtp(@Body(ValidationPipe) verifyOtpDto: VerifyOtpDto) {
    console.log('verifyOtpDto', verifyOtpDto);
    return this.authService.verifyOtp(
      verifyOtpDto.mobile,
      verifyOtpDto.otp,
    );
  }

  @Post('register')
  @UseGuards(JwtAuthGuard)
  async register(
    @Request() req: { user: { userId: string } },
    @Body(ValidationPipe) registerDto: RegisterDto,
  ) {
    return this.authService.registerUser(req.user.userId, registerDto.name);
  }
}
