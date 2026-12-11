export interface ProductReference {
  id: number;
  code: string;
  name: string;
  category: string;
  costPrice?: number;
  salePrice?: number;
  technicalNotes: string | null;
  isActive: boolean;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReferenceRequest {
  code: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  technicalNotes?: string | null;
}

export interface UpdateReferenceRequest {
  code?: string;
  name?: string;
  category?: string;
  costPrice?: number;
  salePrice?: number;
  technicalNotes?: string | null;
  isActive?: boolean;
}
