"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import axios from "axios";
import { useShopStore } from "@/store/shopStore";
import {
  getServiceCategories,
  getAllServices,
  getActivePlatformServices,
  getShopServiceMappings,
  createOrUpdateShopServiceMapping,
  softDeleteShopServiceMapping,
  extractApiErrorMessage,
} from "@/lib/api";
import {
  PlatformService,
  SchemeGroup,
  ShopServiceMapping,
  ServiceCategoryItem,
  ServiceListItem,
} from "@/types/service";
import toast from "react-hot-toast";
import {
  Layers,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  X,
  AlertCircle,
  RefreshCw,
  FolderOpen,
  IndianRupee,
  ShieldCheck,
  Check,
  Filter,
} from "lucide-react";

export default function ShopServiceCatalog() {
  const { shop } = useShopStore();
  const shopId = shop?.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [schemes, setSchemes] = useState<SchemeGroup[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryItem[]>([]);
  const [allServicesList, setAllServicesList] = useState<ServiceListItem[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [servicesListError, setServicesListError] = useState<string | null>(null);
  const [mapping, setMapping] = useState<ShopServiceMapping | null>(null);
  const [mappingLoaded, setMappingLoaded] = useState(false);
  const [mappingError, setMappingError] = useState<string | null>(null);

  // Search filter for currently mapped services on main view
  const [mappedSearchQuery, setMappedSearchQuery] = useState("");

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSchemeId, setSelectedSchemeId] = useState<string>("all");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Remove confirmation modal state (for quick card remove)
  const [serviceToRemove, setServiceToRemove] = useState<PlatformService | null>(null);
  const [removing, setRemoving] = useState(false);

  // 1. Load active services, categories, services list, and shop mappings independently
  const loadCatalog = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    setError(null);
    setMappingError(null);
    try {
      const [schemesRes, mappingsRes, categoriesRes, servicesRes] = await Promise.allSettled([
        getActivePlatformServices(),
        getShopServiceMappings(shopId),
        getServiceCategories(),
        getAllServices(),
      ]);

      // Handle active platform services catalog (GET /v2/services/active)
      if (schemesRes.status === "fulfilled") {
        setSchemes(schemesRes.value);
        setError(null);
      } else {
        const errorMsg = extractApiErrorMessage(schemesRes.reason, "Failed to load active platform services");
        setError(errorMsg);
        toast.error(errorMsg, { id: "catalog-load-error" });
      }

      // Handle service categories (GET /v2/service-category/list)
      if (categoriesRes.status === "fulfilled") {
        setCategories(categoriesRes.value);
        setCategoriesError(null);
      } else {
        const catErrMsg = extractApiErrorMessage(categoriesRes.reason, "Failed to load service categories");
        console.warn("Could not retrieve service categories:", categoriesRes.reason);
        setCategoriesError(catErrMsg);
      }

      // Handle all services list (GET /v2/services/list)
      if (servicesRes.status === "fulfilled") {
        setAllServicesList(servicesRes.value);
        setServicesListError(null);
      } else {
        const srvErrMsg = extractApiErrorMessage(servicesRes.reason, "Failed to load all services");
        console.warn("Could not retrieve services list:", servicesRes.reason);
        setServicesListError(srvErrMsg);
      }

      // Handle shop-specific service mappings (GET /v2/map-shop-service/list)
      if (mappingsRes.status === "fulfilled") {
        const rows = mappingsRes.value;
        const shopMappings = rows.filter((m) => {
          const nestedId = m.shop && typeof m.shop === "object" ? m.shop.id : null;
          const shopRaw = (m as unknown as { shop?: unknown; shop_id?: string }).shop;
          const shopAsId = typeof shopRaw === "string" ? shopRaw : null;
          const shopIdField = (m as unknown as { shop_id?: string }).shop_id;
          return nestedId === shopId || shopAsId === shopId || shopIdField === shopId;
        });
        const scoped = shopMappings.length > 0 ? shopMappings : rows;
        const activeMapping = scoped.find((m) => m.active !== false) || scoped[0] || null;
        setMapping(activeMapping);
        setMappingLoaded(true);
        setMappingError(null);
      } else {
        const mapErrMsg = extractApiErrorMessage(
          mappingsRes.reason,
          "Failed to verify existing shop service mappings"
        );
        console.warn("Could not retrieve existing shop service mappings:", mappingsRes.reason);
        setMapping(null);
        setMappingLoaded(false);
        setMappingError(mapErrMsg);
        toast.error(mapErrMsg, { id: "mapping-load-error" });
      }
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, "Failed to load services");
      setError(msg);
      toast.error(msg, { id: "catalog-load-error" });
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // Flatten all services from schemes & categories for lookup and browsing
  const allPlatformServices = useMemo<PlatformService[]>(() => {
    const serviceMap = new Map<string, PlatformService>();

    // 1. Grouped active services from schemes (GET /v2/services/active)
    schemes.forEach((sch) => {
      (sch.categories || []).forEach((cat) => {
        (cat.services || []).forEach((srv) => {
          const serviceId = srv.id || (srv as { service_id?: string }).service_id;
          if (!serviceId) return;
          serviceMap.set(serviceId, {
            ...srv,
            id: serviceId,
            service_category_id: cat.category_id,
            category_name: cat.category_name,
            scheme_id: sch.scheme_id,
            scheme_name: sch.scheme_name,
            description: srv.description || cat.category_name,
          });
        });
      });
    });

    // 2. Augment with services list (GET /v2/services/list)
    allServicesList.forEach((srv) => {
      if (srv.active !== false && !serviceMap.has(srv.id)) {
        const cat = categories.find((c) => c.id === srv.service_category_id);
        const parsedFee =
          typeof srv.total_service_fee === "number"
            ? srv.total_service_fee
            : typeof srv.service_fee === "string"
            ? parseFloat(srv.service_fee)
            : typeof srv.service_fee === "number"
            ? srv.service_fee
            : undefined;

        serviceMap.set(srv.id, {
          id: srv.id,
          name: srv.name,
          name_i18n: srv.name_i18n,
          total_service_fee: parsedFee,
          service_fee: parsedFee,
          service_category_id: srv.service_category_id,
          category_name: cat?.name || srv.service_category?.name,
          scheme_id: cat?.scheme_id || cat?.scheme?.id || srv.service_category?.scheme?.id,
          scheme_name: cat?.scheme?.name || srv.service_category?.scheme?.name,
          description: srv.description || cat?.name,
          active: srv.active,
        });
      }
    });

    return Array.from(serviceMap.values());
  }, [schemes, allServicesList, categories]);

  // Extract unique schemes list
  const availableSchemes = useMemo(() => {
    const schemeMap = new Map<string, string>();
    schemes.forEach((sch) => {
      schemeMap.set(sch.scheme_id, sch.scheme_name);
    });
    categories.forEach((cat) => {
      if (cat.scheme?.id && cat.scheme?.name) {
        schemeMap.set(cat.scheme.id, cat.scheme.name);
      }
    });
    return Array.from(schemeMap.entries()).map(([id, name]) => ({ id, name }));
  }, [schemes, categories]);

  // Extract available categories (from GET /v2/service-category/list and schemes)
  const availableCategories = useMemo(() => {
    const categoriesMap = new Map<string, { id: string; name: string; schemeId: string }>();

    // 1. Populate from GET /v2/service-category/list
    categories.forEach((cat) => {
      if (cat.active !== false) {
        categoriesMap.set(cat.id, {
          id: cat.id,
          name: cat.name,
          schemeId: cat.scheme_id || cat.scheme?.id || "",
        });
      }
    });

    // 2. Populate from GET /v2/services/active schemes
    schemes.forEach((sch) => {
      if (selectedSchemeId === "all" || sch.scheme_id === selectedSchemeId) {
        (sch.categories || []).forEach((cat) => {
          if (!categoriesMap.has(cat.category_id)) {
            categoriesMap.set(cat.category_id, {
              id: cat.category_id,
              name: cat.category_name,
              schemeId: sch.scheme_id,
            });
          }
        });
      }
    });

    const allCats = Array.from(categoriesMap.values());
    if (selectedSchemeId === "all") {
      return allCats;
    }
    return allCats.filter((c) => !c.schemeId || c.schemeId === selectedSchemeId);
  }, [categories, schemes, selectedSchemeId]);

  const mappedServiceIds = useMemo<string[]>(() => {
    if (!mapping || mapping.active === false) return [];
    const raw = mapping.services;
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => (typeof item === "string" ? item : ""))
      .filter((id) => Boolean(id));
  }, [mapping]);

  // Mapped services with full details
  const mappedServices = useMemo<PlatformService[]>(() => {
    return allPlatformServices.filter((srv) => mappedServiceIds.includes(srv.id));
  }, [allPlatformServices, mappedServiceIds]);

  // Filtered mapped services on the main card view
  const filteredMappedServices = useMemo<PlatformService[]>(() => {
    if (!mappedSearchQuery.trim()) return mappedServices;
    const q = mappedSearchQuery.toLowerCase().trim();
    return mappedServices.filter(
      (srv) =>
        srv.name.toLowerCase().includes(q) ||
        (srv.category_name && srv.category_name.toLowerCase().includes(q)) ||
        (srv.scheme_name && srv.scheme_name.toLowerCase().includes(q))
    );
  }, [mappedServices, mappedSearchQuery]);

  // Filtered catalog services inside the modal (by Scheme, Category, and Search Query)
  const modalFilteredServices = useMemo<PlatformService[]>(() => {
    return allPlatformServices.filter((srv) => {
      // Scheme filter
      if (selectedSchemeId !== "all" && srv.scheme_id !== selectedSchemeId) {
        return false;
      }
      // Category filter
      if (selectedCategoryId !== "all" && srv.service_category_id !== selectedCategoryId) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = srv.name.toLowerCase().includes(q);
        const matchesDesc = srv.description ? srv.description.toLowerCase().includes(q) : false;
        const matchesCat = srv.category_name ? srv.category_name.toLowerCase().includes(q) : false;
        const matchesSch = srv.scheme_name ? srv.scheme_name.toLowerCase().includes(q) : false;
        if (!matchesName && !matchesDesc && !matchesCat && !matchesSch) {
          return false;
        }
      }
      return true;
    });
  }, [allPlatformServices, selectedSchemeId, selectedCategoryId, searchQuery]);

  // Open manage modal: pre-populates with currently mapped service IDs
  const handleOpenModal = () => {
    setSelectedServices([...mappedServiceIds]);
    setSearchQuery("");
    setSelectedSchemeId("all");
    setSelectedCategoryId("all");
    setShowModal(true);
  };

  const handleToggleSelect = (id: string) => {
    if (!id) return;
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Save services from modal
  const handleSaveServices = async () => {
    if (!shopId) {
      toast.error("Shop session not found");
      return;
    }

    setSubmitting(true);
    try {
      const distinctSelected = Array.from(new Set(selectedServices));

      if (distinctSelected.length === 0) {
        // If user unchecked all services, soft delete existing mapping
        if (mapping?.id) {
          const res = await softDeleteShopServiceMapping(mapping.id);
          if (!res.success) {
            throw new Error(res.message || "Failed to clear services");
          }
        }
        toast.success("✓ All services removed from shop offerings");
      } else {
        // Upsert services mapping
        const res = await createOrUpdateShopServiceMapping({
          shop_id: shopId,
          services: distinctSelected,
        });

        if (!res.success) {
          throw new Error(res.message || "Failed to save services");
        }

        toast.success("✓ Services We Provide successfully saved");
      }

      setShowModal(false);
      // Reload catalog from backend to confirm persistent state
      await loadCatalog();
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, "Failed to save services");
      toast.error(msg, { id: "save-services-error" });
    } finally {
      setSubmitting(false);
    }
  };

  // Confirm removing a single mapped service from the main card view
  const handleConfirmRemoveSingle = async () => {
    if (!shopId || !serviceToRemove) return;

    if (!mappingLoaded) {
      toast.error("Removal is locked until existing shop mappings are verified from the backend.", {
        id: "remove-locked",
      });
      return;
    }

    setRemoving(true);
    try {
      const remainingServices = mappedServiceIds.filter((id) => id !== serviceToRemove.id);

      if (remainingServices.length === 0) {
        if (!mapping?.id) {
          throw new Error("Unable to identify mapping record ID for soft delete");
        }
        const res = await softDeleteShopServiceMapping(mapping.id);
        if (!res.success) throw new Error(res.message || "Failed to remove service");
      } else {
        const res = await createOrUpdateShopServiceMapping({
          shop_id: shopId,
          services: remainingServices,
        });
        if (!res.success) throw new Error(res.message || "Failed to remove service");
      }

      toast.success(`Removed "${serviceToRemove.name}" from Services We Provide`);
      setServiceToRemove(null);
      await loadCatalog();
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, "Failed to remove service");
      toast.error(msg, { id: "remove-service-error" });
    } finally {
      setRemoving(false);
    }
  };

  // Helper to format service fee amount
  const getServiceFee = (srv: PlatformService): number | null => {
    if (typeof srv.total_service_fee === "number") return srv.total_service_fee;
    if (typeof srv.service_fee === "number") return srv.service_fee;
    if (typeof srv.price === "number") return srv.price;
    return null;
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Services We Provide</h2>
              {loading ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                  Checking...
                </span>
              ) : error ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/40">
                  <AlertCircle className="w-3 h-3" />
                  Catalog Error
                </span>
              ) : !mappingLoaded ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/40">
                  <AlertCircle className="w-3 h-3" />
                  Mapping Unverified
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] border border-blue-200/60 dark:border-blue-900/40">
                  {mappedServices.length} Enabled
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select and manage the services your shop provides. Customer requests are routed only for enabled services.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadCatalog}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            title="Refresh Services We Provide"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#1677FF]" : ""}`} />
          </button>
            <button
              type="button"
              onClick={handleOpenModal}
              disabled={loading || !!error || !shopId}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1677FF] hover:bg-[#0958d9] text-white text-xs font-semibold rounded-xl shadow-xs transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
            >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>{mappingLoaded ? "Select Services" : "Browse Catalog"}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="pt-5">
        {/* Verification Warning Banner (Catalog loaded, but mapping verification failed) */}
        {!error && !mappingLoaded && mappingError && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Mapping verification pending: {mappingError}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  You can browse active catalog services, but saving and removals are locked to prevent accidental overwrite of existing shop services.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadCatalog}
              className="shrink-0 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry Verification</span>
            </button>
          </div>
        )}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-center">
            <div className="w-8 h-8 border-2 border-[#1677FF] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Loading Services We Provide...</p>
          </div>
        ) : error ? (
          /* Error State with Retry Button */
          <div className="py-8 px-6 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 flex flex-col items-center text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Unable to Load Services We Provide</h3>
            <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 mb-4 leading-relaxed">
              {error}
            </p>
            <button
              type="button"
              onClick={loadCatalog}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Connection</span>
            </button>
          </div>
        ) : !mappingLoaded ? (
          /* Mappings Unverified / Catalog Browsing State */
          <div className="py-8 px-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center mx-auto mb-3">
              <FolderOpen className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Platform Services Available ({allPlatformServices.length})</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-4 leading-relaxed">
              Platform catalog loaded successfully. You can open the catalog to browse all available services. Saving and removals will unlock once shop mapping verification succeeds.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleOpenModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#1677FF] hover:bg-[#0958d9] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Browse Platform Catalog</span>
              </button>
              <button
                type="button"
                onClick={loadCatalog}
                className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Verification</span>
              </button>
            </div>
          </div>
        ) : mappedServices.length === 0 ? (
          /* Empty State */
          <div className="py-10 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
              <FolderOpen className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">No Services Currently Enabled</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-4">
              Your shop does not have any services enabled. Select the services your shop actually provides so customers can find your shop and send direct requests.
            </p>
            <button
              type="button"
              onClick={handleOpenModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1677FF] hover:bg-[#0958d9] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Select Services We Provide</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Filter Search for Mapped Services (Shown when shop has multiple services) */}
            {mappedServices.length > 4 && (
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter your enabled services..."
                  value={mappedSearchQuery}
                  onChange={(e) => setMappedSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1677FF]"
                />
              </div>
            )}

            {/* Enabled Services Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredMappedServices.map((srv) => {
                const fee = getServiceFee(srv);
                return (
                  <div
                    key={srv.id}
                    className="group relative p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 hover:border-blue-200 dark:hover:border-blue-900/50 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#1677FF] bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md truncate max-w-[200px]" title={srv.category_name || srv.description}>
                          {srv.category_name || srv.description || "General Service"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!mappingLoaded) return;
                            setServiceToRemove(srv);
                          }}
                          disabled={!mappingLoaded}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed"
                          title={!mappingLoaded ? "Removal is locked until existing mappings are verified" : "Remove from Services We Provide"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {srv.name}
                      </h4>
                      {srv.scheme_name && (
                        <p className="text-[10px] text-slate-400 mt-1 truncate">
                          {srv.scheme_name}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Enabled</span>
                      </div>
                      {typeof fee === "number" && (
                        <div className="flex items-center text-slate-600 dark:text-slate-300 font-bold">
                          <IndianRupee className="w-3 h-3" />
                          <span>{fee}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* SERVICES WE PROVIDE – SELECTION & BROWSING MODAL                          */}
      {/* ========================================================================= */}
      {showModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" aria-hidden="true" />
          <div
            className="relative z-10 w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1677FF]" />
                  <span>Services We Provide – Catalog</span>
                  {!mappingLoaded && (
                    <span className="text-[10px] bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 px-2 py-0.5 rounded-full font-semibold border border-amber-200 dark:border-amber-900/40">
                      Browse Mode (Save Locked)
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {mappingLoaded
                    ? "Select only the services actually provided by your shop. Selections will determine request eligibility."
                    : "Browsing active platform services. Saving is locked because existing shop mappings could not be verified."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Warning banner in modal if !mappingLoaded */}
            {!mappingLoaded && (
              <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/50 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  Existing shop mappings are not verified. You can browse platform services, but saving is disabled to prevent accidental overwrite of existing mappings.
                </span>
              </div>
            )}

            {/* Scheme & Category Filter Bar */}
            <div className="p-3 sm:p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-3">
              {/* Search Box */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search services by name, category, or scheme..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-8 py-2 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1677FF]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Scheme & Category Selector Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {/* Scheme Selector */}
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <div className="w-full">
                    <select
                      value={selectedSchemeId}
                      onChange={(e) => {
                        setSelectedSchemeId(e.target.value);
                        setSelectedCategoryId("all");
                      }}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#1677FF]"
                    >
                      <option value="all">All Schemes ({availableSchemes.length})</option>
                      {availableSchemes.map((sch) => (
                        <option key={sch.id} value={sch.id}>
                          {sch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Category Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-400 shrink-0">Category:</span>
                  <div className="w-full">
                    <select
                      value={selectedCategoryId}
                      onChange={(e) => setSelectedCategoryId(e.target.value)}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#1677FF]"
                    >
                      <option value="all">All Categories ({availableCategories.length})</option>
                      {availableCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Service Selection List */}
            <div className="p-4 overflow-y-auto flex-1 min-h-0 space-y-2.5">
              {modalFilteredServices.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  {allPlatformServices.length === 0
                    ? "No active services are currently published on the platform."
                    : "No services match the selected filter criteria."}
                </div>
              ) : (
                modalFilteredServices.map((srv, idx) => {
                  const serviceKey = srv.id || `service-${idx}`;
                  const isChecked = Boolean(srv.id) && selectedServices.includes(srv.id);
                  const isCurrentlyMapped = Boolean(srv.id) && mappedServiceIds.includes(srv.id);
                  const fee = getServiceFee(srv);

                  return (
                    <button
                      type="button"
                      key={serviceKey}
                      disabled={!srv.id}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleToggleSelect(srv.id);
                      }}
                      className={`w-full p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 text-left disabled:opacity-60 disabled:cursor-not-allowed ${
                        isChecked
                          ? "border-[#1677FF] bg-blue-50/50 dark:bg-blue-950/20"
                          : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-5 h-5 rounded border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                            isChecked
                              ? "bg-[#1677FF] border-[#1677FF] text-white"
                              : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                          }`}
                        >
                          {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {srv.name}
                            </span>
                            {/* Status Pill */}
                            {isCurrentlyMapped && isChecked ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 className="w-3 h-3" />
                                Currently Enabled
                              </span>
                            ) : isChecked && !isCurrentlyMapped ? (
                              <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] border border-blue-200 dark:border-blue-800">
                                + Newly Selected
                              </span>
                            ) : isCurrentlyMapped && !isChecked ? (
                              <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                                Marked for Removal
                              </span>
                            ) : (
                              <span className="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                                Available to Add
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            {srv.scheme_name ? `${srv.scheme_name} • ` : ""}
                            {srv.category_name || srv.description}
                          </p>
                        </div>
                      </div>

                      {typeof fee === "number" && (
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                          ₹{fee}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/30">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <span className="font-bold text-slate-900 dark:text-white">
                  {selectedServices.length}
                </span>{" "}
                services selected{" "}
                <span className="text-slate-400">
                  ({selectedServices.filter((id) => mappedServiceIds.includes(id)).length} currently saved,{" "}
                  {selectedServices.filter((id) => !mappedServiceIds.includes(id)).length} new)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={submitting}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveServices}
                  disabled={submitting || !shopId}
                  className="px-5 py-2 bg-[#1677FF] hover:bg-[#0958d9] text-white rounded-xl text-xs font-semibold transition-all disabled:opacity-50 shadow-xs flex items-center gap-2"
                >
                  {submitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving Services...</span>
                    </>
                  ) : (
                    <span>Save Services</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* QUICK REMOVE CONFIRMATION MODAL                                           */}
      {/* ========================================================================= */}
      {serviceToRemove && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center mb-3">
              <Trash2 className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Remove &quot;{serviceToRemove.name}&quot;?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5 leading-relaxed">
              Disabling this service removes it from your shop&apos;s active offerings. Customers will no longer be able to select or route requests for this service to your shop.
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setServiceToRemove(null)}
                disabled={removing}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold transition-colors"
              >
                Keep Service
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveSingle}
                disabled={removing}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition-all disabled:opacity-50 shadow-xs flex items-center gap-1.5"
              >
                {removing ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <span>Yes, Remove</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
