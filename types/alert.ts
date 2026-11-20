export interface AlertMessageItem {
  id: string;
  title_i18n?: {
    en?: string;
    ta?: string;
    [key: string]: string | undefined;
  };
  description_i18n?: {
    en?: string;
    ta?: string;
    [key: string]: string | undefined;
  };
  image_i18n?: {
    en?: string;
    ta?: string;
    [key: string]: string | undefined;
  };
  active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface AlertMessageApiResponse {
  success: boolean;
  message: string;
  data: {
    items: AlertMessageItem[];
    meta?: {
      totalItems: number;
      itemCount: number;
      itemsPerPage: number;
      totalPages: number;
      currentPage: number;
    };
  };
}

