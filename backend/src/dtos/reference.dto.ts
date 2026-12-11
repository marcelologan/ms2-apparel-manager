export interface ListReferencesQueryDto {
  search?: string;
  isActive?: boolean;
}

export interface CreateReferenceDto {
  code: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  technicalNotes?: string | null;
}

export interface UpdateReferenceDto {
  code?: string;
  name?: string;
  category?: string;
  costPrice?: number;
  salePrice?: number;
  technicalNotes?: string | null;
  isActive?: boolean;
}
