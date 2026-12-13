'use client';

import { ImageUploader } from '@/components/admin/ImageUploader';
import { PhotoManager } from '@/components/admin/PhotoManager';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Archive, Check, Edit3, Loader2, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { ActionErrorBanner } from '@/components/admin/ActionErrorBanner';
import { PRODUCT_CATEGORIES, CATEGORY_LABELS, type ProductCategory } from '@/lib/categories';

const productStatuses = ['active', 'draft', 'out_of_stock', 'archived'] as const;

type ProductStatus = (typeof productStatuses)[number];
type AdminVariant = {
  _id?: string;
  id?: string;
  name: string;
  color?: string | null;
  size: string;
  image_url: string;
  price: number;
  currency: string;
  stock: number;
  stock_status?: string;
  description?: string | null;
};

type AdminProduct = {
  _id?: string;
  id?: string;
  name: string;
  slug: string;
  cover_image_url: string;
  images: string[];
  main_description?: string | null;
  category: ProductCategory;
  price?: number | null;
  currency: string;
  material?: string | null;
  sizing?: string | null;
  weight?: string | null;
  item_number?: string | null;
  status: ProductStatus;
  is_active?: boolean;
  variants: AdminVariant[];
  created_at?: string;
  updated_at?: string;
};

type ProductFormVariant = {
  uiId: string;
  backendId?: string;
  name: string;
  color: string;
  size: string;
  image_url: string;
  price: string;
  currency: string;
  stock: string;
  stock_status: string;
  description: string;
};

type ProductFormState = {
  name: string;
  slug: string;
  cover_image_url: string;
  images: string;
  main_description: string;
  category: ProductCategory;
  price: string;
  currency: string;
  material: string;
  sizing: string;
  weight: string;
  item_number: string;
  status: ProductStatus;
  variants: ProductFormVariant[];
};

type StatusFilter = ProductStatus | 'all';

type ApiListResponse = {
  items?: AdminProduct[];
  next_cursor?: string | null;
  detail?: string;
};

type ApiProductResponse = AdminProduct & { detail?: string };

const emptyVariant = (): ProductFormVariant => ({
  uiId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
  name: '',
  color: '',
  size: 'Free Size',
  image_url: '',
  price: '',
  currency: 'PKR',
  stock: '0',
  stock_status: 'In stock',
  description: '',
});

const emptyForm = (): ProductFormState => ({
  name: '',
  slug: '',
  cover_image_url: '',
  images: '',
  main_description: '',
  category: 'shawls',
  price: '',
  currency: 'PKR',
  material: '',
  sizing: '',
  weight: '',
  item_number: '',
  status: 'active',
  variants: [emptyVariant()],
});

const getProductId = (product: AdminProduct) => product._id || product.id || '';
const getVariantId = (variant: AdminVariant) => variant._id || variant.id || '';

const splitLines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const clampInteger = (value: string, fallback = 0) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const toForm = (product?: AdminProduct | null): ProductFormState => {
  if (!product) return emptyForm();

  return {
    name: product.name || '',
    slug: product.slug || '',
    cover_image_url: product.cover_image_url || '',
    images: (product.images || []).join('\n'),
    main_description: product.main_description || '',
    category: product.category || 'shawls',
    price: product.price === null || product.price === undefined ? '' : String(product.price),
    currency: product.currency || 'PKR',
    material: product.material || '',
    sizing: product.sizing || '',
    weight: product.weight || '',
    item_number: product.item_number || '',
    status: product.status || 'active',
    variants: (product.variants || []).map((variant) => ({
      uiId: getVariantId(variant) || `${Date.now()}-${Math.random()}`,
      backendId: getVariantId(variant),
      name: variant.name || '',
      color: variant.color || '',
      size: variant.size || 'Free Size',
      image_url: variant.image_url || '',
      price: String(variant.price ?? 0),
      currency: variant.currency || product.currency || 'PKR',
      stock: String(variant.stock ?? 0),
      stock_status: variant.stock_status || 'In stock',
      description: variant.description || '',
    })),
  };
};

const toPayload = (form: ProductFormState) => {
  const images = splitLines(form.images);
  if (form.cover_image_url.trim() && !images.includes(form.cover_image_url.trim())) {
    images.unshift(form.cover_image_url.trim());
  }

  return {
    name: form.name.trim(),
    slug: form.slug.trim().toLowerCase(),
    cover_image_url: form.cover_image_url.trim(),
    images,
    main_description: form.main_description.trim() || undefined,
    category: form.category,
    price: form.price.trim() === '' ? undefined : Number(form.price),
    currency: form.currency.trim().toUpperCase() || 'PKR',
    material: form.material.trim() || undefined,
    sizing: form.sizing.trim() || undefined,
    weight: form.weight.trim() || undefined,
    item_number: form.item_number.trim() || undefined,
    status: form.status,
    variants: form.variants.map((variant) => ({
      // Existing ids let the backend keep variant identity stable across edits.
      id: variant.backendId || undefined,
      name: variant.name.trim(),
      color: variant.color.trim() || undefined,
      size: variant.size.trim() || 'Free Size',
      image_url: variant.image_url.trim(),
      price: Number(variant.price),
      currency: variant.currency.trim().toUpperCase() || 'PKR',
      stock: clampInteger(variant.stock),
      stock_status: variant.stock_status.trim() || 'In stock',
      description: variant.description.trim() || undefined,
    })),
  };
};

const statusLabel: Record<ProductStatus, string> = {
  active: 'Live',
  draft: 'Draft',
  out_of_stock: 'Out of stock',
  archived: 'Archived',
};

const statusClasses: Record<ProductStatus, string> = {
  active: 'bg-sage text-leaf',
  draft: 'bg-gold-soft text-amber-dot',
  out_of_stock: 'bg-[#fbe9e7] text-ruby',
  archived: 'bg-mist text-ink-soft',
};

const normalizeError = (value: unknown) => {
  if (value instanceof Error) return value.message;
  return 'Something went wrong while saving the product.';
};

const requestJson = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, {
    headers: { 'content-type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
    ...init,
  });

  const payload = (await response.json().catch(() => null)) as T & { detail?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.detail || 'The admin API request failed.');
  }
  return payload as T;
};

export function AdminProductManager() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(() => emptyForm());
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState<'details' | 'variants' | 'photos'>('details');
  const drawer = useRef<HTMLDialogElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const loadProducts = async (preserveId?: string | null) => {
    setLoading(true);
    setError('');
    try {
      const data = await requestJson<ApiListResponse>('/api/admin/products?limit=100');
      const items = data.items || [];
      setProducts(items);

      if (preserveId) {
        const refreshed = items.find((product) => getProductId(product) === preserveId);
        if (refreshed) {
          setForm(toForm(refreshed));
          setSelectedId(preserveId);
        }
      }
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  };

  const searchParams = useSearchParams();
  const requestedId = searchParams?.get('product') ?? null;

  const wantsNew = searchParams?.get('new') === '1';
  useEffect(() => {
    // Loads on mount and again when the header search deep-links to a product.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProducts(requestedId).then(() => { if (requestedId) setDrawerOpen(true); });
  }, [requestedId]);

  // The editor is a native modal dialog: focus trap, Escape and an inert page behind it come for free.
  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    if (!drawerOpen && dialog.open) dialog.close();
  }, [drawerOpen]);

  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...products]
      .filter((product) => {
        const matchesQuery = !needle
          || [
            product.name,
            product.slug,
            product.material,
            product.sizing,
            product.weight,
            product.item_number,
            product.variants.map((variant) => [variant.name, variant.color, variant.size].filter(Boolean).join(' ')).join(' '),
          ].join(' ').toLowerCase().includes(needle);
        const matchesCategory = categoryFilter === 'all' || product.category === categoryFilter;
        const matchesStatus = statusFilter === 'all' || product.status === statusFilter;
        return matchesQuery && matchesCategory && matchesStatus;
      })
      .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  }, [products, query, categoryFilter, statusFilter]);

  const selectedProduct = products.find((product) => getProductId(product) === selectedId) || null;
  const summary = useMemo(() => {
    const active = products.filter((product) => product.status === 'active').length;
    const draft = products.filter((product) => product.status === 'draft').length;
    const lowStock = products.filter((product) => product.variants.some((variant) => variant.stock < 2)).length;
    return { total: products.length, active, draft, lowStock };
  }, [products]);

  const selectProduct = (product: AdminProduct) => {
    const id = getProductId(product);
    setSelectedId(id);
    setForm(toForm(product));
    setNotice('');
    setTab('details');
    setDrawerOpen(true);
  };

  const startNewProduct = () => {
    setSelectedId(null);
    setForm(emptyForm());
    setNotice('');
    setTab('details');
    setDrawerOpen(true);
  };

  useEffect(() => {
    // The top bar's "New product" links here with ?new=1.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wantsNew) startNewProduct();
  }, [wantsNew]);

  const updateVariant = (uiId: string, field: keyof ProductFormVariant, value: string) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant) => (variant.uiId === uiId ? { ...variant, [field]: value } : variant)),
    }));
  };

  const addVariant = () => {
    setForm((current) => ({ ...current, variants: [...current.variants, emptyVariant()] }));
  };

  const removeVariant = (uiId: string) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.length > 1 ? current.variants.filter((variant) => variant.uiId !== uiId) : current.variants,
    }));
  };

  const validateForm = () => {
    if (!form.name.trim()) return 'Product name is required.';
    if (!form.slug.trim()) return 'Product slug is required.';
    if (!form.cover_image_url.trim()) return 'A cover image is required.';
    if (!form.variants.length) return 'At least one variant is required.';

    for (const variant of form.variants) {
      if (!variant.name.trim()) return 'Every variant needs a name.';
      if (!variant.image_url.trim()) return 'Every variant needs an image.';
      if (variant.price.trim() === '') return 'Every variant needs a price.';
      if (!Number.isFinite(Number(variant.price))) return 'Variant prices must be numeric.';
      if (!Number.isFinite(Number(variant.stock))) return 'Variant stock must be numeric.';
    }

    return null;
  };

  const saveProduct = async () => {
    const validationError = validateForm();
    if (validationError) {
      setActionError(validationError);
      return;
    }

    setSaving(true);
    setActionError('');
    setNotice('');

    try {
      const payload = toPayload(form);
      const isEditing = Boolean(selectedId);
      const endpoint = isEditing ? `/api/admin/products/${selectedId}` : '/api/admin/products';
      const method = isEditing ? 'PUT' : 'POST';
      const saved = await requestJson<ApiProductResponse>(endpoint, {
        method,
        body: JSON.stringify(payload),
      });

      const savedId = getProductId(saved);
      setNotice(`${saved.name} ${isEditing ? 'updated' : 'created'} successfully.`);
      await loadProducts(savedId);
      setSelectedId(savedId);
      setForm(toForm(saved));
      setDrawerOpen(false);
    } catch (err) {
      setActionError(normalizeError(err));
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (product: AdminProduct, nextStatus: ProductStatus) => {
    const productId = getProductId(product);
    setActionError('');
    setNotice('');

    try {
      if (nextStatus === 'archived') {
        const updated = await requestJson<ApiProductResponse>(`/api/admin/products/${productId}`, {
          method: 'DELETE',
        });
        setNotice(`${updated.name} archived.`);
        await loadProducts(selectedId === productId ? null : selectedId);
        if (selectedId === productId) {
          setSelectedId(null);
          setForm(emptyForm());
        }
        return;
      }

      const updated = await requestJson<ApiProductResponse>(`/api/admin/products/${productId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });

      setNotice(`${updated.name} moved to ${statusLabel[nextStatus].toLowerCase()}.`);
      await loadProducts(productId);
    } catch (err) {
      setActionError(normalizeError(err));
    }
  };

  const selectedKey = selectedProduct ? getProductId(selectedProduct) : 'new';
  const field = 'h-11 w-full rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-gold/60';
  const area = 'w-full rounded-lg border border-input bg-white px-3 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-gold/60';
  const set = <K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const photos = useMemo(() => [...new Set([form.cover_image_url.trim(), ...splitLines(form.images)].filter(Boolean))], [form.cover_image_url, form.images]);
  const setPhotos = (list: string[]) => setForm((current) => ({ ...current, cover_image_url: list[0] ?? '', images: list.join('\n') }));
  const tabs = [['details', 'Details'], ['variants', 'Colours and stock'], ['photos', 'Photos']] as const;
  const counts = { all: products.length, active: summary.active, draft: summary.draft, archived: products.filter((p) => p.status === 'archived').length };
  const statusTabs: [StatusFilter, string, number][] = [['all', 'All', counts.all], ['active', 'Live', counts.active], ['draft', 'Draft', counts.draft], ['archived', 'Archived', counts.archived]];
  const quiet = 'inline-flex min-h-10 items-center rounded-lg border border-line bg-white px-3 text-sm font-semibold hover:bg-mist';

  return (
    <main id="main-content" className="space-y-6">
      <div>
        <h1 className="text-3xl">Products</h1>
        <p className="mt-1 text-ink-soft">Edit details, set stock per colour, publish or archive.</p>
      </div>

      {notice ? <p role="status" className="rounded-xl border border-leaf/30 bg-sage px-4 py-3 text-sm font-medium text-leaf">{notice}</p> : null}
      <ActionErrorBanner message={drawerOpen ? '' : actionError} />

      <section aria-label="Product list" className="rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-5">
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-x-6">
            {statusTabs.map(([key, label, count]) => (
              <button key={key} type="button" aria-pressed={statusFilter === key} onClick={() => setStatusFilter(key)} className={`flex min-h-12 items-center gap-2 border-b-2 text-sm font-bold ${statusFilter === key ? 'border-forest' : 'border-transparent text-ink-soft hover:text-forest'}`}>
                {label}<span className="rounded-full bg-mist px-2 py-0.5 text-xs">{count}</span>
              </button>
            ))}
          </div>
          <p className="ml-auto text-sm text-ink-soft">Showing {filteredProducts.length} of {products.length}</p>
        </div>

        <div className="flex flex-wrap gap-3 p-5">
          <div className="relative min-w-60 flex-1">
            <label htmlFor="product-filter" className="sr-only">Search products</label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
            <input id="product-filter" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, slug, material or item number" className={`${field} pl-10`} />
          </div>
          <div>
            <label htmlFor="category-filter" className="sr-only">Category</label>
            <select id="category-filter" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value as ProductCategory | 'all')} className={`${field} w-44`}>
              <option value="all">All categories</option>
              {PRODUCT_CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div role="status" aria-live="polite" className="border-t border-line p-10 text-center text-ink-soft"><Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin" />Loading products…</div>
        ) : error ? (
          <div role="alert" className="m-5 rounded-xl border border-ruby/40 p-5 text-ruby"><p className="font-bold">Unable to load products.</p><p className="mt-1 text-sm">{error}</p></div>
        ) : filteredProducts.length === 0 ? (
          <div className="border-t border-line p-10 text-center"><p className="font-bold">No products match the current filters.</p><p className="mt-1 text-sm text-ink-soft">Add a product or widen the search.</p></div>
        ) : (
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full text-left text-sm">
              <thead className="hidden bg-mist/70 text-ink-soft md:table-header-group"><tr><th scope="col" className="px-5 py-3 font-semibold">Product</th><th scope="col" className="px-3 py-3 font-semibold">Status</th><th scope="col" className="px-3 py-3 text-right font-semibold">Price</th><th scope="col" className="px-3 py-3 text-right font-semibold">Stock</th><th scope="col" className="px-5 py-3 text-right font-semibold">Actions</th></tr></thead>
              <tbody className="block divide-y divide-line md:table-row-group">
                {filteredProducts.map((product) => {
                  const productId = getProductId(product);
                  const totalStock = product.variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0);
                  return (
                    <tr key={productId} className={`grid grid-cols-2 gap-x-4 gap-y-2 px-4 py-4 md:table-row md:p-0 ${productId === selectedId && drawerOpen ? 'bg-sage/40' : ''}`}>
                      <td className="col-span-2 md:table-cell md:px-5 md:py-3">
                        <div className="flex items-center gap-4">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={product.cover_image_url} alt="" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-xl bg-mist object-cover" />
                          <div className="min-w-0"><p className="font-bold">{product.name}</p><p className="truncate text-xs text-ink-soft">{[product.slug, product.item_number, CATEGORY_LABELS[product.category]].filter(Boolean).join(', ')}</p></div>
                        </div>
                      </td>
                      <td className="md:table-cell md:px-3 md:py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusClasses[product.status]}`}>{statusLabel[product.status]}</span></td>
                      <td className="text-right font-semibold md:table-cell md:px-3 md:py-3">{product.currency} {product.price?.toLocaleString() ?? '–'}</td>
                      <td className="col-span-2 text-sm md:table-cell md:px-3 md:py-3 md:text-right">{totalStock}<span className="block text-xs text-ink-soft">{product.variants.length} colour{product.variants.length === 1 ? '' : 's'}</span></td>
                      <td className="col-span-2 md:table-cell md:px-5 md:py-3">
                        <div className="flex flex-wrap gap-2 md:justify-end">
                          <button type="button" onClick={() => selectProduct(product)} className={quiet}><Edit3 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Edit<span className="sr-only"> {product.name}</span></button>
                          {product.status !== 'active' ? <button type="button" onClick={() => updateStatus(product, 'active')} className={quiet}><Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Publish<span className="sr-only"> {product.name}</span></button>
                            : <button type="button" onClick={() => updateStatus(product, 'draft')} className={quiet}><Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Unpublish<span className="sr-only"> {product.name}</span></button>}
                          {product.status !== 'archived' && <button type="button" onClick={() => updateStatus(product, 'archived')} className={`${quiet} text-ruby`}><Archive className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Archive<span className="sr-only"> {product.name}</span></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <dialog ref={drawer} aria-labelledby="drawer-title" onClose={() => setDrawerOpen(false)} onClick={(event) => { if (event.target === drawer.current) setDrawerOpen(false); }} className="m-0 ml-auto h-full max-h-none w-full max-w-[40rem] rounded-none bg-white p-0 text-forest backdrop:bg-forest/60">
        {drawerOpen && (
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between gap-4 px-6 pt-5">
              <div>
                <p className="text-sm text-ink-soft">{selectedProduct ? (selectedProduct.status === 'active' ? 'Live on the storefront' : statusLabel[selectedProduct.status]) : 'New product'}</p>
                <h2 id="drawer-title" className="text-2xl">{selectedProduct ? selectedProduct.name : 'New product'}</h2>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close editor" className="flex h-10 w-10 items-center justify-center rounded-lg bg-mist hover:bg-line"><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
            <div role="tablist" aria-label="Product sections" className="mt-4 flex gap-6 border-b border-line px-6">
              {tabs.map(([key, label]) => (
                <button key={key} id={`tab-${key}`} type="button" role="tab" aria-selected={tab === key} aria-controls={`panel-${key}`} onClick={() => setTab(key)} className={`min-h-12 border-b-2 text-sm font-bold ${tab === key ? 'border-forest' : 'border-transparent text-ink-soft hover:text-forest'}`}>{label}</button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
              <ActionErrorBanner message={actionError} />
              {tab === 'details' && (
                <div role="tabpanel" id="panel-details" aria-labelledby="tab-details" className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-bold"><span>Product name</span><input value={form.name} onChange={(event) => set('name', event.target.value)} className={field} /></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Slug</span><input value={form.slug} onChange={(event) => set('slug', event.target.value)} className={field} placeholder="classic-pashmina" /></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Category</span><select value={form.category} onChange={(event) => set('category', event.target.value as ProductCategory)} className={field}>{PRODUCT_CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}</select></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Status</span><select value={form.status} onChange={(event) => set('status', event.target.value as ProductStatus)} className={field}>{productStatuses.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}</select></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Base price</span><input type="number" min={0} value={form.price} onChange={(event) => set('price', event.target.value)} className={field} placeholder="Optional, taken from the colours" /></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Currency</span><input value={form.currency} onChange={(event) => set('currency', event.target.value)} className={field} placeholder="PKR" /></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Material</span><input value={form.material} onChange={(event) => set('material', event.target.value)} className={field} /></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Sizing</span><input value={form.sizing} onChange={(event) => set('sizing', event.target.value)} className={field} /></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Weight</span><input value={form.weight} onChange={(event) => set('weight', event.target.value)} className={field} /></label>
                  <label className="space-y-1.5 text-sm font-bold"><span>Item number</span><input value={form.item_number} onChange={(event) => set('item_number', event.target.value)} className={field} /></label>
                  <label className="space-y-1.5 text-sm font-bold sm:col-span-2"><span>Main description</span><textarea value={form.main_description} onChange={(event) => set('main_description', event.target.value)} rows={5} className={area} /></label>
                </div>
              )}

              {tab === 'variants' && (
                <div role="tabpanel" id="panel-variants" aria-labelledby="tab-variants" className="space-y-4">
                  {form.variants.map((variant, index) => (
                    <section key={variant.uiId} aria-label={`Colour ${index + 1}`} className="rounded-xl border border-line p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold">Colour {index + 1}</h3>
                        <button type="button" onClick={() => removeVariant(variant.uiId)} disabled={form.variants.length === 1} className={`${quiet} disabled:opacity-40`}><Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Remove</button>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <label className="space-y-1.5 text-sm font-bold"><span>Name</span><input value={variant.name} onChange={(event) => updateVariant(variant.uiId, 'name', event.target.value)} className={field} /></label>
                        <label className="space-y-1.5 text-sm font-bold"><span>Color</span><input value={variant.color} onChange={(event) => updateVariant(variant.uiId, 'color', event.target.value)} className={field} /></label>
                        <label className="space-y-1.5 text-sm font-bold"><span>Size</span><input value={variant.size} onChange={(event) => updateVariant(variant.uiId, 'size', event.target.value)} className={field} placeholder="Free Size" /></label>
                        <label className="space-y-1.5 text-sm font-bold"><span>Price</span><input type="number" min={0} value={variant.price} onChange={(event) => updateVariant(variant.uiId, 'price', event.target.value)} className={field} /></label>
                        <label className="space-y-1.5 text-sm font-bold"><span>Currency</span><input value={variant.currency} onChange={(event) => updateVariant(variant.uiId, 'currency', event.target.value)} className={field} /></label>
                        <label className="space-y-1.5 text-sm font-bold"><span>Stock</span><input type="number" min={0} value={variant.stock} onChange={(event) => updateVariant(variant.uiId, 'stock', event.target.value)} className={field} /></label>
                        <label className="space-y-1.5 text-sm font-bold"><span>Stock status</span><input value={variant.stock_status} onChange={(event) => updateVariant(variant.uiId, 'stock_status', event.target.value)} className={field} /></label>
                        <div className="space-y-1.5 text-sm font-bold"><span>Variant image</span><ImageUploader label="Variant image" values={variant.image_url ? [variant.image_url] : []} onChange={(urls) => updateVariant(variant.uiId, 'image_url', urls[0] ?? '')} /></div>
                        <label className="space-y-1.5 text-sm font-bold sm:col-span-2"><span>Description</span><textarea value={variant.description} onChange={(event) => updateVariant(variant.uiId, 'description', event.target.value)} rows={2} className={area} /></label>
                      </div>
                    </section>
                  ))}
                  <button type="button" onClick={addVariant} className={`${quiet} h-11`}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />Add colour</button>
                </div>
              )}

              {tab === 'photos' && (
                <div role="tabpanel" id="panel-photos" aria-labelledby="tab-photos"><PhotoManager photos={photos} onChange={setPhotos} /></div>
              )}
            </div>

            <div className="flex items-center gap-3 border-t border-line px-6 py-4">
              {selectedProduct && selectedProduct.status !== 'archived' ? <button type="button" onClick={() => { void updateStatus(selectedProduct, 'archived'); setDrawerOpen(false); }} className="min-h-11 px-2 text-sm font-bold text-ruby hover:underline">Archive product</button> : null}
              <button type="button" onClick={() => setDrawerOpen(false)} className="ml-auto min-h-11 rounded-lg border border-line px-5 text-sm font-bold hover:bg-mist">Cancel</button>
              <button type="button" onClick={saveProduct} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-gold px-5 text-sm font-bold text-forest hover:brightness-95 disabled:opacity-60">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {selectedKey === 'new' ? 'Create product' : 'Save changes'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}
