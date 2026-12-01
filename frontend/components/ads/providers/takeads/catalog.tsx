"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Search, ShoppingBag } from "lucide-react";
import { ApiError, api } from "../../../../lib/api";
import { Alert, AlertDescription } from "../../../ui/alert";
import { Badge } from "../../../ui/badge";
import { Button } from "../../../ui/button";
import { Card, CardContent, CardTitle } from "../../../ui/card";
import { Input } from "../../../ui/input";
import { Skeleton } from "../../../ui/skeleton";

type TakeadsMerchant = {
  id: number;
  name: string;
  description: string;
  image_url: string | null;
  currency: string;
  link_url: string | null;
};

type TakeadsCatalogResponse = {
  merchants: TakeadsMerchant[];
  total: number;
};

export function TakeadsCatalog() {
  const [merchants, setMerchants] = useState<TakeadsMerchant[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    api<TakeadsCatalogResponse>("/offers/providers/takeads/catalog")
      .then((result) => {
        if (active) setMerchants(result.merchants);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (reason instanceof ApiError && reason.status === 404) {
          setHidden(true);
          return;
        }
        setError(reason instanceof Error ? reason.message : "Takeads stores could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleMerchants = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return merchants;
    return merchants.filter((merchant) =>
      `${merchant.name} ${merchant.description}`.toLocaleLowerCase().includes(query),
    );
  }, [merchants, search]);

  async function visitMerchant(merchant: TakeadsMerchant) {
    setOpeningId(merchant.id);
    setError("");
    try {
      const linkUrl = merchant.link_url
        ?? (await api<{ link_url: string }>(
          `/offers/providers/takeads/merchants/${merchant.id}/link`,
        )).link_url;
      const link = new URL(linkUrl);
      if (link.protocol !== "https:" || link.hostname !== "tatrck.com") {
        throw new Error("Takeads returned an invalid partner link.");
      }
      window.location.assign(link.toString());
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "The partner link could not be created.");
      setOpeningId(null);
    }
  }

  if (hidden) return null;

  return (
    <section className="offerwall-gg admitad-catalog" aria-labelledby="takeads-catalog-title">
      <div className="offerwall-gg-heading">
        <div>
          <p className="eyebrow">TAKEADS PARTNER DEALS</p>
          <h2 id="takeads-catalog-title">Shop with Takeads stores</h2>
          <p className="muted">
            Visit participating stores through tracked links. These purchases do not earn WorkBit rewards or cashback.
          </p>
        </div>
        {!error && (
          <span className="offerwall-gg-count" aria-live="polite">
            {loading ? "Loading partner stores..." : `${visibleMerchants.length} of ${merchants.length} stores`}
          </span>
        )}
      </div>

      {merchants.length > 0 && (
        <label className="offerwall-gg-search admitad-search">
          <span className="sr-only">Search Takeads stores</span>
          <Search aria-hidden="true" size={17} />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search Takeads stores"
          />
        </label>
      )}

      {error ? (
        <Alert className="offerwall-gg-error" variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : loading ? (
        <div className="offerwall-gg-grid" aria-label="Loading Takeads stores">
          {[1, 2, 3].map((item) => (
            <Card className="offerwall-gg-card offerwall-gg-skeleton" key={item}>
              <CardContent>
                <Skeleton className="h-5 w-3/5" />
                <Skeleton className="mt-3 h-4 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : visibleMerchants.length > 0 ? (
        <div className="offerwall-gg-grid" aria-label="Takeads partner stores">
          {visibleMerchants.map((merchant) => (
            <Card className="offerwall-gg-card" key={merchant.id}>
              <div className="offerwall-gg-art admitad-art">
                {merchant.image_url ? (
                  <Image alt="" height={132} src={merchant.image_url} unoptimized width={300} />
                ) : (
                  <span className="offerwall-gg-art-icon"><ShoppingBag aria-hidden="true" /></span>
                )}
                <div className="offerwall-gg-art-badges">
                  <Badge variant="secondary">Takeads</Badge>
                  {merchant.currency && <Badge>{merchant.currency}</Badge>}
                </div>
              </div>
              <CardContent className="offerwall-gg-card-body">
                <CardTitle>{merchant.name}</CardTitle>
                <p className="offerwall-gg-description">
                  {merchant.description || "Visit this partner store and review its current terms."}
                </p>
                <div className="offerwall-gg-card-footer">
                  <span className="admitad-commission-note">Commission is subject to Takeads and store terms.</span>
                  <Button
                    className="offerwall-gg-start"
                    disabled={openingId !== null}
                    onClick={() => void visitMerchant(merchant)}
                    size="sm"
                    type="button"
                  >
                    {openingId === merchant.id ? "Opening..." : "Visit store"}
                    {openingId !== merchant.id && <ArrowUpRight aria-hidden="true" size={15} />}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="offerwall-gg-empty">
          <ShoppingBag aria-hidden="true" />
          <strong>{merchants.length ? "No matching stores" : "No eligible stores available"}</strong>
          <span>
            {merchants.length
              ? "Try another search."
              : "Takeads stores appear after your platform is approved and eligible merchants are available."}
          </span>
        </div>
      )}

      <p className="offerwall-gg-note">
        WorkBit may earn an affiliate commission from eligible purchases. Prices, promotions, eligibility, and commission are controlled by each store.
      </p>
    </section>
  );
}
