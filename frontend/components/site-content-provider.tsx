"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { defaultSiteContent, type SiteContent } from "../lib/site-content";

type SiteContentContextValue = {
  content: SiteContent;
  loading: boolean;
  error: string;
  replaceContent: (content: SiteContent) => void;
};

const SiteContentContext = createContext<SiteContentContextValue | null>(null);

export function SiteContentProvider({ children }: { children: React.ReactNode }) {
  const [content, replaceContent] = useState<SiteContent>(defaultSiteContent);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const initialFavicon = useRef<{ link: HTMLLinkElement | null; href: string | null } | null>(null);
  const createdFavicon = useRef<HTMLLinkElement | null>(null);

  useEffect(() => {
    let active = true;
    api<SiteContent>("/public/site-content")
      .then((result) => {
        if (active) {
          replaceContent(result);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Site content could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const faviconUrl = content.brand.favicon_url;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');

    if (faviconUrl) {
      if (!initialFavicon.current) {
        initialFavicon.current = { link, href: link?.getAttribute("href") ?? null };
      }
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.append(link);
        createdFavicon.current = link;
      }
      link.href = faviconUrl;
      link.removeAttribute("type");
      return;
    }

    const original = initialFavicon.current;
    if (!original) return;
    if (createdFavicon.current) {
      createdFavicon.current.remove();
      createdFavicon.current = null;
    } else if (original.link) {
      if (original.href) original.link.href = original.href;
      else original.link.removeAttribute("href");
    }
    initialFavicon.current = null;
  }, [content.brand.favicon_url]);

  return (
    <SiteContentContext.Provider value={{ content, loading, error, replaceContent }}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  const context = useContext(SiteContentContext);
  if (!context) throw new Error("useSiteContent must be used within SiteContentProvider.");
  return context;
}
