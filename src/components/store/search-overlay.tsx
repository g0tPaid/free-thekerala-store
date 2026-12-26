'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { trackMetaEvent } from '@/lib/meta-pixel';
import { useSearchUi } from '@/lib/search-ui';
import type { StoreProduct } from '@/lib/products';
import { ProductPrice } from '@/components/store/product-price';

type SearchOverlayProps = {
  products: StoreProduct[];
};

export function SearchOverlay({ products }: SearchOverlayProps) {
  const isOpen = useSearchUi((state) => state.isOpen);
  const close = useSearchUi((state) => state.close);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  // Meta Search, debounced so typing does not fire an event per keystroke.
  const lastSearch = useRef('');
  useEffect(() => {
    const term = query.trim();
    if (!isOpen || term.length < 2 || term === lastSearch.current) return;
    const timer = setTimeout(() => {
      lastSearch.current = term;
      trackMetaEvent('Search', { search_string: term });
    }, 900);
    return () => clearTimeout(timer);
  }, [isOpen, query]);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return products.slice(0, 4);

    return products
      .filter((product) =>
        [product.name, product.category, product.description, product.material, ...product.tags]
          .join(' ')
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 8);
  }, [products, query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 bg-white">
      <div className="mx-auto flex min-h-screen max-w-[428px] flex-col bg-white">
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-full border border-hairline bg-[#faf8f3] px-4 py-2.5">
            <Search className="size-4 shrink-0 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="എന്താ നോക്കുന്നേ?"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </div>
          <button
            type="button"
            onClick={close}
            className="grid size-8 place-items-center rounded-full"
            aria-label="Close search"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          <p className="mb-5 text-[11px] font-semibold tracking-[0.22em] text-muted">
            {query ? 'RESULTS' : 'SUGGESTED'}
          </p>
          {results.length ? (
            <div className="space-y-3">
              {results.map((product) => (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  onClick={close}
                  className="grid grid-cols-[56px_1fr_auto] items-center gap-3 border-b border-hairline pb-3"
                >
                  <span
                    className="aspect-[3/4] bg-surface bg-cover bg-center"
                    style={{ backgroundImage: `url("${product.images[0]}")` }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium uppercase tracking-[0.12em]">
                      {product.name}
                    </span>
                    <span className="mt-1 block text-xs text-muted">{product.category}</span>
                  </span>
                  <ProductPrice
                    price={product.price}
                    salePrice={product.salePrice}
                    size="sm"
                  />
                </Link>
              ))}
            </div>
          ) : (
            <div className="pt-20 text-center">
              <p className="font-serif text-3xl tracking-[-0.04em]">No excess found.</p>
              <p className="mt-3 text-sm text-muted">Try a category, material, or product name.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
