import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  async getUsers(@Request() req: { user: { userId: string } }) {
    const users = await this.usersService.getRegisteredUsers();
    return {
      users: users.filter((user) => user.id !== req.user.userId),
    };
  }
}
