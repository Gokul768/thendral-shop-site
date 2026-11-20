export interface PlatformService {
  id: string;
  name: string;
  name_i18n?: Record<string, string>;
  price?: number;
  service_fee?: number;
  total_service_fee?: number;
  active?: boolean;
  icon_path?: string;
  service_category_id?: string;
  category_name?: string;
  scheme_id?: string;
  scheme_name?: string;
  description?: string;
}

export interface ServiceCategoryGroup {
  category_id: string;
  category_name: string;
  category_name_i18n?: Record<string, string>;
  category_icon_path?: string;
  services: PlatformService[];
}

export interface SchemeGroup {
  scheme_id: string;
  scheme_name: string;
  scheme_name_i18n?: Record<string, string>;
  categories: ServiceCategoryGroup[];
}

export interface ActiveServicesApiResponse {
  success: boolean;
  message?: string;
  data: SchemeGroup[];
}

export interface ServiceCategoryItem {
  id: string;
  name: string;
  name_i18n?: Record<string, string>;
  icon_path?: string | null;
  scheme_id?: string;
  scheme?: {
    id: string;
    name: string;
  };
  active?: boolean;
}

export interface ServiceCategoriesApiResponse {
  success: boolean;
  message?: string;
  data: {
    meta?: any;
    items?: ServiceCategoryItem[];
  } | ServiceCategoryItem[];
}

export interface ServiceListItem {
  id: string;
  name: string;
  name_i18n?: Record<string, string>;
  description?: string | null;
  service_fee?: string | number;
  total_service_fee?: number;
  service_category_id?: string;
  service_category?: {
    id: string;
    name: string;
    scheme?: {
      id: string;
      name: string;
    };
  };
  active?: boolean;
}

export interface ServicesListApiResponse {
  success: boolean;
  message?: string;
  data: {
    meta?: any;
    items?: ServiceListItem[];
  } | ServiceListItem[];
}

export interface ShopServiceMapping {
  id: string;
  shop: {
    id: string;
    name: string;
  } | null;
  services: string[];
  created_at: string;
  updated_at: string;
  active: boolean;
}

export interface ShopServiceMappingsApiResponse {
  success: boolean;
  message?: string;
  data: ShopServiceMapping[] | { items?: ShopServiceMapping[] };
}

export interface CreateMapShopServicePayload {
  shop_id: string;
  services: string[];
}


