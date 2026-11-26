import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { Public } from '../features/auth/public.decorator';
import { MessageDto } from './app.dto';
import { AppService } from './app.service';

@Public()
@ApiTags('app')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ZodResponse({ type: MessageDto })
  getData() {
    return this.appService.getData();
  }
}
