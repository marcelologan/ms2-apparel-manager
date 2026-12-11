export interface ProductReferenceBase {
  id: number;
  code: string;
  name: string;
  category: string;
  technicalNotes: string | null;
  isActive: boolean;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReference extends ProductReferenceBase {
  costPrice: number;
  salePrice: number;
}

export type ProductReferenceListItem = ProductReference | ProductReferenceBase;
