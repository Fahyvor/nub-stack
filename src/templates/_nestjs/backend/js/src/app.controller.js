import { Controller, Get } from '@nestjs/common';

@Controller('api')
export class AppController {
  @Get('health')
  health() {
    return {
      status: 'online',
      message: 'nub-stack backend is healthy',
      server: 'NestJS',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('hello')
  hello() {
    return {
      greeting: 'Hello from {{PROJECT_NAME}} API!',
    };
  }
}
