"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RagAskResponseDto = exports.RagCitationDto = exports.RagAskRequestDto = exports.RagPriorTurnDto = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
class RagPriorTurnDto {
}
exports.RagPriorTurnDto = RagPriorTurnDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['user', 'assistant'] }),
    (0, class_validator_1.IsIn)(['user', 'assistant']),
    __metadata("design:type", String)
], RagPriorTurnDto.prototype, "role", void 0);
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(4000),
    __metadata("design:type", String)
], RagPriorTurnDto.prototype, "text", void 0);
class RagAskRequestDto {
}
exports.RagAskRequestDto = RagAskRequestDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'How does stress affect my menstrual cycle?' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(2000),
    __metadata("design:type", String)
], RagAskRequestDto.prototype, "query", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'en', description: 'ISO-style language code, e.g. en, am, ar' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(12),
    __metadata("design:type", String)
], RagAskRequestDto.prototype, "languageCode", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Optional display name for Call #2' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], RagAskRequestDto.prototype, "languageName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['auto', 'clinical', 'religion'] }),
    (0, class_validator_1.IsIn)(['auto', 'clinical', 'religion']),
    __metadata("design:type", String)
], RagAskRequestDto.prototype, "domain", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: 'Host religion / tradition. Mapped to catholic | muslim | protestant.',
        example: 'protestant',
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], RagAskRequestDto.prototype, "religionType", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['catholic', 'muslim', 'protestant'] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['catholic', 'muslim', 'protestant']),
    __metadata("design:type", String)
], RagAskRequestDto.prototype, "tradition", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [RagPriorTurnDto] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(12),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => RagPriorTurnDto),
    __metadata("design:type", Array)
], RagAskRequestDto.prototype, "priorTurns", void 0);
class RagCitationDto {
}
exports.RagCitationDto = RagCitationDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", String)
], RagCitationDto.prototype, "chunkId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", String)
], RagCitationDto.prototype, "documentId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", String)
], RagCitationDto.prototype, "title", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    __metadata("design:type", Object)
], RagCitationDto.prototype, "section", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    __metadata("design:type", Object)
], RagCitationDto.prototype, "page", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    __metadata("design:type", Object)
], RagCitationDto.prototype, "sourceFile", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    __metadata("design:type", Number)
], RagCitationDto.prototype, "version", void 0);
class RagAskResponseDto {
}
exports.RagAskResponseDto = RagAskResponseDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['ok', 'refuse', 'emergency'] }),
    __metadata("design:type", String)
], RagAskResponseDto.prototype, "status", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    __metadata("design:type", String)
], RagAskResponseDto.prototype, "answer", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [RagCitationDto] }),
    __metadata("design:type", Array)
], RagAskResponseDto.prototype, "citations", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: 'When true, the client should offer a talk-to-a-person escalate path',
    }),
    __metadata("design:type", Boolean)
], RagAskResponseDto.prototype, "escalate", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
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
    }),
    __metadata("design:type", String)
], RagAskResponseDto.prototype, "refuseKind", void 0);
//# sourceMappingURL=rag-ask.dto.js.map