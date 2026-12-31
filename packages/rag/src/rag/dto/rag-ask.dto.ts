import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RagPriorTurnDto {
  @ApiProperty({ enum: ['user', 'assistant'] })
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @ApiProperty()
  @IsString()
  @MaxLength(4000)
  text!: string;
}

export class RagAskRequestDto {
  @ApiProperty({ example: 'How does stress affect my menstrual cycle?' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  query!: string;

  @ApiProperty({ example: 'en', description: 'ISO-style language code, e.g. en, am, ar' })
  @IsString()
  @MinLength(2)
  @MaxLength(12)
  languageCode!: string;

  @ApiPropertyOptional({ description: 'Optional display name for Call #2' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  languageName?: string;

  @ApiProperty({ enum: ['auto', 'clinical', 'religion'] })
  @IsIn(['auto', 'clinical', 'religion'])
  domain!: 'auto' | 'clinical' | 'religion';

  @ApiPropertyOptional({
    description: 'Host religion / tradition. Mapped to catholic | muslim | protestant.',
    example: 'protestant',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  religionType?: string;

  @ApiPropertyOptional({ enum: ['catholic', 'muslim', 'protestant'] })
  @IsOptional()
  @IsIn(['catholic', 'muslim', 'protestant'])
  tradition?: 'catholic' | 'muslim' | 'protestant';

  @ApiPropertyOptional({ type: [RagPriorTurnDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => RagPriorTurnDto)
  priorTurns?: RagPriorTurnDto[];
}

export class RagCitationDto {
  @ApiProperty()
  chunkId!: string;

  @ApiProperty()
  documentId!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional()
  section?: string | null;

  @ApiPropertyOptional()
  page?: number | null;

  @ApiPropertyOptional()
  sourceFile?: string | null;

  @ApiPropertyOptional()
  version?: number;
}

export class RagAskResponseDto {
  @ApiProperty({ enum: ['ok', 'refuse', 'emergency'] })
  status!: 'ok' | 'refuse' | 'emergency';

  @ApiPropertyOptional()
  answer?: string;

  @ApiPropertyOptional({ type: [RagCitationDto] })
  citations?: RagCitationDto[];

  @ApiPropertyOptional({
    description: 'When true, the client should offer a talk-to-a-person escalate path',
  })
  escalate?: boolean;

  @ApiPropertyOptional({
    enum: [
      'emergency',
      'weak_retrieval',
      'dosage_intent',
      'out_of_scope',
      'unsupported_language',
      'validation',
      'infra',
      'feature_disabled',
    ],
  })
  refuseKind?: string;
}
