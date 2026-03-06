import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadOpendosmFileDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  datasetVersion?: string;
}
