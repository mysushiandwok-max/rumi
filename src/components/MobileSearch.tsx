"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { SearchIcon, CloseIcon, PlusIcon, CheckIcon, ArrowRightIcon } from "@/components/icons";
import { getBrandBySlug } from "@/data/brands";
import { useCart } from "@/lib/cart-context";
import { formatCOP } from "@/lib/format";
import { searchProducts } from "@/lib/search";
import type { Product } from "@/lib/types";

const RECENT_KEY = "rumi:busquedas";
const SUGGESTIONS = ["Protector solar", "Sérum", "Piel grasa", "Piel seca", "Contorno de ojos", "PDRN", "Anua"];
const MAX_RESULTS = 8;

type Recognition = {
  lang: string;
  onresult: (event: { results: { 0: { transcript: string } }[] }) => void;
  onend: () => void;
  start: () => void;
};
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

const chip = "rounded-pill border border-border bg-white px-4 py-2 text-sm font-semibold text-ink/70 active:scale-95";
const heading = "text-xs font-bold uppercase tracking-wide text-ink/40";

export function MobileSearch() {
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const { products, addItem, markAdded, openCart, itemCount } = useCart();

  useEffect(() => {
    const w = window as unknown as SpeechWindow;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- APIs que solo existen en el navegador
    setMounted(true);
    setCanSpeak(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    try {
      setRecent(JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]"));
    } catch {
      // historial dañado o almacenamiento bloqueado: se empieza vacío
    }
  }, []);

  useEffect(() => dialogRef.current?.close(), [pathname]);

  const results = query.trim() ? searchProducts(products, query) : [];
  const popular = products.filter((p) => p.featured).slice(0, 4);

  function saveRecent(next: string[]) {
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // sin almacenamiento el historial solo dura la visita
    }
  }

  const remember = () => {
    const term = query.trim();
    if (term) saveRecent([term, ...recent.filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 5));
  };

  // showModal y focus van dentro del toque: si no, iOS no abre el teclado.
  function open() {
    dialogRef.current?.showModal();
    inputRef.current?.focus();
  }
  const close = () => dialogRef.current?.close();

  function speak() {
    const w = window as unknown as SpeechWindow;
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Speech) return;
    open();
    const recognition = new Speech();
    recognition.lang = "es-CO";
    recognition.onresult = (event) => setQuery(event.results[0][0].transcript.replace(/\.$/, ""));
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    remember();
    close();
    router.push(`/tienda?q=${encodeURIComponent(query.trim())}`);
  }

  function quickAdd(slug: string) {
    addItem(slug, 1);
    markAdded(slug);
    setAdded(slug);
    window.setTimeout(() => setAdded(null), 1400);
  }

  const row = (product: Product) => (
    <li key={product.slug} className="flex items-center gap-3 py-2.5">
      <Link
        href={`/producto/${product.slug}`}
        onClick={() => {
          remember();
          close();
        }}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-blush-50">
          {product.images[0] && <img src={product.images[0]} alt="" loading="lazy" className="h-full w-full object-cover" />}
        </span>
        <span className="min-w-0">
          <span className="block text-xs text-ink/50">{getBrandBySlug(product.brandSlug)?.name}</span>
          <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{product.name}</span>
          <span className="text-sm font-bold text-blush-600">{formatCOP(product.price)}</span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <s className="ml-2 text-xs text-ink/40">{formatCOP(product.compareAtPrice)}</s>
          )}
        </span>
      </Link>
      {product.stock > 0 ? (
        <button
          type="button"
          onClick={() => quickAdd(product.slug)}
          aria-label={`Agregar ${product.name} al carrito`}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white active:scale-90 ${
            added === product.slug ? "bg-mint-600" : "bg-ink"
          }`}
        >
          {added === product.slug ? <CheckIcon className="h-5 w-5" /> : <PlusIcon className="h-5 w-5" />}
        </button>
      ) : (
        <span className="shrink-0 rounded-pill bg-ink/5 px-2.5 py-1 text-xs font-semibold text-ink/50">Agotado</span>
      )}
    </li>
  );

  const chips = (terms: string[]) => (
    <div className="mt-3 flex flex-wrap gap-2">
      {terms.map((term) => (
        <button key={term} type="button" onClick={() => setQuery(term)} className={chip}>
          {term}
        </button>
      ))}
    </div>
  );

  const mic = canSpeak && (
    <button
      type="button"
      onClick={speak}
      aria-label="Buscar por voz"
      aria-pressed={listening}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
        listening ? "animate-pulse bg-blush-500 text-white" : "text-blush-600"
      }`}
    >
      <Mic className="h-5 w-5" />
    </button>
  );

  return (
    <>
      <div className="container-page pb-3 sm:hidden">
        <div className="flex items-center rounded-pill border border-border bg-white pr-1 shadow-card">
          <button type="button" onClick={open} className="flex h-11 min-w-0 flex-1 items-center gap-3 pl-4 text-left">
            <SearchIcon className="h-5 w-5 shrink-0 text-blush-500" />
            <span className="truncate text-sm text-ink/50">Busca productos o marcas…</span>
          </button>
          {mic}
        </div>
      </div>

      {mounted &&
        createPortal(
          <dialog
            ref={dialogRef}
            aria-label="Buscar productos"
            className="m-0 h-dvh max-h-none w-full max-w-none bg-cream p-0 text-ink"
          >
            <div className="flex h-full flex-col">
              <form onSubmit={submit} role="search" className="flex items-center gap-2 border-b border-border/70 p-3">
                <div className="flex min-w-0 flex-1 items-center rounded-pill border border-blush-300 bg-white pl-4 pr-1">
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode="search"
                    enterKeyHint="search"
                    autoComplete="off"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Buscar"
                    placeholder={listening ? "Te escucho…" : "Producto, marca o tipo de piel"}
                    // 16px: con menos, iOS hace zoom al enfocar.
                    className="h-11 min-w-0 flex-1 bg-transparent text-base focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        inputRef.current?.focus();
                      }}
                      aria-label="Borrar texto"
                      className="flex h-10 w-10 items-center justify-center text-ink/40"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  )}
                  {mic}
                </div>
                <button type="button" onClick={close} className="px-1 py-2 text-sm font-semibold text-ink/60">
                  Cerrar
                </button>
              </form>

              <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                {query.trim() ? (
                  <>
                    <p role="status" className={heading}>
                      {results.length} resultado{results.length === 1 ? "" : "s"}
                    </p>
                    <ul className="mt-1 divide-y divide-border/60">{results.slice(0, MAX_RESULTS).map(row)}</ul>
                    {results.length > MAX_RESULTS && (
                      <button type="button" onClick={submit} className={`${chip} mt-3 flex w-full items-center justify-center gap-2`}>
                        Ver los {results.length} resultados <ArrowRightIcon className="h-4 w-4" />
                      </button>
                    )}
                    {results.length === 0 && (
                      <>
                        <p className="mt-3 text-sm text-ink/60">No encontramos “{query.trim()}”. Prueba con:</p>
                        {chips(SUGGESTIONS)}
                      </>
                    )}
                  </>
                ) : (
                  <div className="space-y-6">
                    {recent.length > 0 && (
                      <section>
                        <div className="flex items-center justify-between">
                          <p className={heading}>Búsquedas recientes</p>
                          <button type="button" onClick={() => saveRecent([])} className="text-xs font-semibold text-blush-600">
                            Borrar
                          </button>
                        </div>
                        {chips(recent)}
                      </section>
                    )}
                    <section>
                      <p className={heading}>Lo que más buscan</p>
                      {chips(SUGGESTIONS)}
                    </section>
                    {popular.length > 0 && (
                      <section>
                        <p className={heading}>Lo más amado</p>
                        <ul className="mt-1 divide-y divide-border/60">{popular.map(row)}</ul>
                      </section>
                    )}
                  </div>
                )}
              </div>

              {itemCount > 0 && (
                <div className="border-t border-border/70 p-3">
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      openCart();
                    }}
                    className="h-12 w-full rounded-pill bg-ink text-sm font-bold text-white active:scale-[0.98]"
                  >
                    Ver carrito ({itemCount})
                  </button>
                </div>
              )}
            </div>
          </dialog>,
          document.body
        )}
    </>
  );
}
