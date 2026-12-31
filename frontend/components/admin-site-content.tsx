"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Check, RefreshCw, Save, Upload } from "lucide-react";
import { api } from "../lib/api";
import { defaultSiteContent, type SiteContent } from "../lib/site-content";
import { showToast } from "../lib/toast";
import { useSiteContent } from "./site-content-provider";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

type UploadPurpose = "header-logo" | "footer-logo" | "favicon" | "hero-image";
type BrandField = keyof SiteContent["brand"];
type SectionKey = keyof SiteContent["sections"];
type FooterTextField = Exclude<keyof SiteContent["sections"]["footer"], "visible" | "sort_order">;
type ImageBrandField = "header_logo_url" | "footer_logo_url" | "favicon_url" | "hero_image_url";
const footerTextFields: FooterTextField[] = [
  "tagline",
  "description",
  "explore_heading",
  "browse_offers_label",
  "trust_center_label",
  "packages_label",
  "how_it_works_label",
  "account_heading",
  "create_account_label",
  "login_label",
  "faq_label",
  "policies_heading",
  "terms_label",
  "privacy_label",
  "reward_policy_label",
  "withdrawal_policy_label",
  "disclaimer",
];

function ContentField({
  label,
  value,
  onChange,
  multiline = false,
  maxLength,
  type = "text",
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  maxLength?: number;
  type?: string;
  min?: number;
  max?: number;
}) {
  return (
    <label className="site-content-field">
      <span>{label}</span>
      {multiline ? (
        <Textarea value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} rows={3} />
      ) : (
        <Input type={type} value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} min={min} max={max} />
      )}
    </label>
  );
}

function LayoutFields({
  visible,
  sortOrder,
  onVisibleChange,
  onSortOrderChange,
}: {
  visible: boolean;
  sortOrder: number;
  onVisibleChange: (visible: boolean) => void;
  onSortOrderChange: (sortOrder: number) => void;
}) {
  return (
    <div className="site-content-layout-fields">
      <label className="site-content-checkbox">
        <input type="checkbox" checked={visible} onChange={(event) => onVisibleChange(event.target.checked)} />
        Show this section
      </label>
      <label className="site-content-field">
        <span>Section order</span>
        <Input type="number" value={sortOrder} min={1} max={10000} step={1} onChange={(event) => onSortOrderChange(Number(event.target.value))} required />
      </label>
    </div>
  );
}

function EditorCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="panel site-content-editor-card">
      <h2>{title}</h2>
      {children}
    </Card>
  );
}

export function AdminSiteContent() {
  const { replaceContent } = useSiteContent();
  const [content, setContent] = useState<SiteContent>(defaultSiteContent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<UploadPurpose | "">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setContent(await api<SiteContent>("/admin/site-content"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Site content could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  function updateBrand<K extends BrandField>(field: K, value: SiteContent["brand"][K]) {
    setContent((current) => ({ ...current, brand: { ...current.brand, [field]: value } }));
  }

  function updateHeader<K extends keyof SiteContent["header"]>(field: K, value: SiteContent["header"][K]) {
    setContent((current) => ({ ...current, header: { ...current.header, [field]: value } }));
  }

  function updateSection<K extends SectionKey, F extends keyof SiteContent["sections"][K]>(
    section: K,
    field: F,
    value: SiteContent["sections"][K][F],
  ) {
    setContent((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [section]: { ...current.sections[section], [field]: value },
      },
    }));
  }

  function updateFooter(field: FooterTextField, value: string) {
    setContent((current) => ({
      ...current,
      sections: {
        ...current.sections,
        footer: { ...current.sections.footer, [field]: value },
      },
    }));
  }

  async function uploadAsset(purpose: UploadPurpose, file: File | undefined) {
    if (!file) return;
    setUploading(purpose);
    setError("");
    setNotice("");
    try {
      const body = new FormData();
      body.set("file", file);
      const result = await api<{ image_url: string }>(`/admin/site-content/upload-image?purpose=${purpose}`, {
        method: "POST",
        body,
      });
      const field: Record<UploadPurpose, ImageBrandField> = {
        "header-logo": "header_logo_url",
        "footer-logo": "footer_logo_url",
        favicon: "favicon_url",
        "hero-image": "hero_image_url",
      };
      updateBrand(field[purpose], result.image_url);
      setNotice("Image uploaded. Save the page settings to publish it.");
      showToast({ title: "Image uploaded", description: "Save the page settings to publish the new image.", variant: "success" });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The image could not be uploaded.");
    } finally {
      setUploading("");
    }
  }

  async function saveContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await api<SiteContent>("/admin/site-content", {
        method: "PUT",
        body: JSON.stringify(content),
      });
      setContent(saved);
      replaceContent(saved);
      setNotice("Home page content and branding have been saved.");
      showToast({ title: "CMS saved", description: "The public home page has been updated.", variant: "success" });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The page settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const sectionLayout = <K extends SectionKey>(
    key: K,
    value: SiteContent["sections"][K],
  ) => (
    <LayoutFields
      visible={value.visible}
      sortOrder={value.sort_order}
      onVisibleChange={(visible) => updateSection(key, "visible", visible)}
      onSortOrderChange={(sortOrder) => updateSection(key, "sort_order", sortOrder)}
    />
  );

  const uploadField = (label: string, purpose: UploadPurpose, url: string | null, accept = "image/png,image/jpeg,image/webp") => (
    <div className="site-content-upload-field">
      <div>
        <strong>{label}</strong>
        <label className="site-content-upload-button">
          <Upload size={15} />
          {uploading === purpose ? "Uploading…" : url ? "Replace image" : "Upload image"}
          <input
            type="file"
            accept={accept}
            disabled={Boolean(uploading)}
            onChange={(event) => {
              void uploadAsset(purpose, event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
      </div>
      {url ? (
        <span className="site-content-image-preview-frame">
          <Image
            className="site-content-image-preview"
            src={url}
            alt={`${label} preview`}
            fill
            sizes="240px"
            unoptimized
          />
        </span>
      ) : (
        <span className="site-content-image-empty">No image selected</span>
      )}
      <ContentField
        label={`${label} URL`}
        value={url ?? ""}
        onChange={(value) => updateBrand(
          purpose === "header-logo" ? "header_logo_url"
            : purpose === "footer-logo" ? "footer_logo_url"
              : purpose === "favicon" ? "favicon_url"
                : "hero_image_url",
          value.trim() || null,
        )}
        maxLength={1024}
      />
    </div>
  );

  return (
    <main className="admin-site-content-page">
      <header className="admin-withdrawals-header">
        <div>
          <p className="eyebrow">CMS &amp; BRANDING</p>
          <h1>Home page content</h1>
          <p>Edit public page copy, section visibility and order, logos, favicon, and hero image.</p>
        </div>
        <div className="admin-withdrawals-links">
          <Button className="secondary-button" variant="outline" type="button" onClick={() => void loadContent()} disabled={loading || saving}>
            <RefreshCw size={15} /> Refresh
          </Button>
          <Button variant="link" asChild><Link href="/">View home page</Link></Button>
        </div>
      </header>

      {error && <Alert className="state error-state" variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
      {notice && <Alert className="state" role="status"><AlertDescription>{notice}</AlertDescription></Alert>}
      <Alert className="state" role="note">
        <AlertDescription>Offer listings, package details, dashboard banners, and tutorial videos stay connected to their live admin-managed data. Use the CMS links in the sidebar to manage them.</AlertDescription>
      </Alert>

      {loading ? (
        <Card className="panel site-content-editor-card" aria-busy="true">Loading home page settings…</Card>
      ) : (
        <form className="site-content-editor" onSubmit={(event) => void saveContent(event)}>
          <div className="site-content-save-bar">
            <span>Changes are published when you save.</span>
            <Button type="submit" disabled={saving || Boolean(uploading)}>
              {saving ? <RefreshCw size={15} /> : <Save size={15} />}
              {saving ? "Saving…" : "Save all changes"}
            </Button>
          </div>

          <EditorCard title="Brand assets">
            <ContentField label="Site name" value={content.brand.site_name} onChange={(value) => updateBrand("site_name", value)} maxLength={60} />
            <ContentField label="Hero image description (alt text)" value={content.brand.hero_image_alt} onChange={(value) => updateBrand("hero_image_alt", value)} maxLength={200} />
            <div className="site-content-upload-grid">
              {uploadField("Header logo", "header-logo", content.brand.header_logo_url)}
              {uploadField("Footer logo", "footer-logo", content.brand.footer_logo_url)}
              {uploadField("Favicon (PNG)", "favicon", content.brand.favicon_url, "image/png")}
              {uploadField("Hero image", "hero-image", content.brand.hero_image_url)}
            </div>
          </EditorCard>

          <EditorCard title="Header labels">
            <div className="site-content-fields">
              <ContentField label="Home" value={content.header.home_label} onChange={(value) => updateHeader("home_label", value)} maxLength={60} />
              <ContentField label="Offers" value={content.header.offers_label} onChange={(value) => updateHeader("offers_label", value)} maxLength={60} />
              <ContentField label="How it works" value={content.header.how_it_works_label} onChange={(value) => updateHeader("how_it_works_label", value)} maxLength={60} />
              <ContentField label="FAQ" value={content.header.faq_label} onChange={(value) => updateHeader("faq_label", value)} maxLength={60} />
              <ContentField label="Tutorials" value={content.header.tutorials_label} onChange={(value) => updateHeader("tutorials_label", value)} maxLength={60} />
              <ContentField label="Login button" value={content.header.login_label} onChange={(value) => updateHeader("login_label", value)} maxLength={60} />
              <ContentField label="Register button" value={content.header.register_label} onChange={(value) => updateHeader("register_label", value)} maxLength={60} />
            </div>
          </EditorCard>

          <EditorCard title="Hero section">
            {sectionLayout("hero", content.sections.hero)}
            <div className="site-content-fields">
              <ContentField label="Eyebrow" value={content.sections.hero.badge} onChange={(value) => updateSection("hero", "badge", value)} maxLength={100} />
              <ContentField label="Headline line 1" value={content.sections.hero.title_line_one} onChange={(value) => updateSection("hero", "title_line_one", value)} maxLength={100} />
              <ContentField label="Headline line 2" value={content.sections.hero.title_line_two} onChange={(value) => updateSection("hero", "title_line_two", value)} maxLength={100} />
              <ContentField label="Headline highlight" value={content.sections.hero.title_highlight} onChange={(value) => updateSection("hero", "title_highlight", value)} maxLength={100} />
              <ContentField label="Description" value={content.sections.hero.description} onChange={(value) => updateSection("hero", "description", value)} multiline maxLength={500} />
              <ContentField label="Primary button label" value={content.sections.hero.primary_button_label} onChange={(value) => updateSection("hero", "primary_button_label", value)} maxLength={60} />
              <ContentField label="Primary button link" value={content.sections.hero.primary_button_url} onChange={(value) => updateSection("hero", "primary_button_url", value)} maxLength={1024} />
              <ContentField label="Secondary button label" value={content.sections.hero.secondary_button_label} onChange={(value) => updateSection("hero", "secondary_button_label", value)} maxLength={60} />
              <ContentField label="Secondary button link" value={content.sections.hero.secondary_button_url} onChange={(value) => updateSection("hero", "secondary_button_url", value)} maxLength={1024} />
            </div>
            <div className="site-content-fields">
              {content.sections.hero.trust_points.map((point, index) => (
                <ContentField
                  label={`Trust point ${index + 1}`}
                  value={point}
                  key={index}
                  onChange={(value) => updateSection("hero", "trust_points", content.sections.hero.trust_points.map((entry, pointIndex) => pointIndex === index ? value : entry))}
                  maxLength={100}
                />
              ))}
            </div>
          </EditorCard>

          <EditorCard title="Statistics strip">
            {sectionLayout("stats", content.sections.stats)}
            <div className="site-content-fields">
              <ContentField label="Registered users label" value={content.sections.stats.registered_users_label} onChange={(value) => updateSection("stats", "registered_users_label", value)} maxLength={80} />
              <ContentField label="Rating value" value={content.sections.stats.rating_value} onChange={(value) => updateSection("stats", "rating_value", value)} maxLength={60} />
              <ContentField label="Rating label" value={content.sections.stats.rating_label} onChange={(value) => updateSection("stats", "rating_label", value)} maxLength={80} />
              <ContentField label="Trust value" value={content.sections.stats.trust_value} onChange={(value) => updateSection("stats", "trust_value", value)} maxLength={60} />
              <ContentField label="Trust label" value={content.sections.stats.trust_label} onChange={(value) => updateSection("stats", "trust_label", value)} maxLength={80} />
            </div>
          </EditorCard>

          <EditorCard title="Packages section heading">
            {sectionLayout("packages", content.sections.packages)}
            <div className="site-content-fields">
              <ContentField label="Eyebrow" value={content.sections.packages.eyebrow} onChange={(value) => updateSection("packages", "eyebrow", value)} maxLength={100} />
              <ContentField label="Title" value={content.sections.packages.title} onChange={(value) => updateSection("packages", "title", value)} maxLength={120} />
              <ContentField label="Description" value={content.sections.packages.description} onChange={(value) => updateSection("packages", "description", value)} multiline maxLength={500} />
              <ContentField label="Details link label" value={content.sections.packages.details_link_label} onChange={(value) => updateSection("packages", "details_link_label", value)} maxLength={80} />
            </div>
          </EditorCard>

          <EditorCard title="How it works">
            {sectionLayout("how_it_works", content.sections.how_it_works)}
            <div className="site-content-fields">
              <ContentField label="Eyebrow" value={content.sections.how_it_works.eyebrow} onChange={(value) => updateSection("how_it_works", "eyebrow", value)} maxLength={100} />
              <ContentField label="Title" value={content.sections.how_it_works.title} onChange={(value) => updateSection("how_it_works", "title", value)} maxLength={120} />
              <ContentField label="Description" value={content.sections.how_it_works.description} onChange={(value) => updateSection("how_it_works", "description", value)} multiline maxLength={500} />
            </div>
            {content.sections.how_it_works.steps.map((step, index) => (
              <div className="site-content-fields" key={index}>
                <ContentField label={`Step ${index + 1} title`} value={step.title} onChange={(value) => updateSection("how_it_works", "steps", content.sections.how_it_works.steps.map((entry, stepIndex) => stepIndex === index ? { ...entry, title: value } : entry))} maxLength={120} />
                <ContentField label={`Step ${index + 1} description`} value={step.description} onChange={(value) => updateSection("how_it_works", "steps", content.sections.how_it_works.steps.map((entry, stepIndex) => stepIndex === index ? { ...entry, description: value } : entry))} multiline maxLength={500} />
              </div>
            ))}
          </EditorCard>

          <EditorCard title="Offers and FAQ">
            {sectionLayout("offers_faq", content.sections.offers_faq)}
            <div className="site-content-fields">
              <ContentField label="Offers eyebrow" value={content.sections.offers_faq.offers_eyebrow} onChange={(value) => updateSection("offers_faq", "offers_eyebrow", value)} maxLength={100} />
              <ContentField label="Offers title" value={content.sections.offers_faq.offers_title} onChange={(value) => updateSection("offers_faq", "offers_title", value)} maxLength={120} />
              <ContentField label="Offers description" value={content.sections.offers_faq.offers_description} onChange={(value) => updateSection("offers_faq", "offers_description", value)} multiline maxLength={500} />
              <ContentField label="Offers button label" value={content.sections.offers_faq.offers_button_label} onChange={(value) => updateSection("offers_faq", "offers_button_label", value)} maxLength={80} />
              <ContentField label="Apps label" value={content.sections.offers_faq.apps_label} onChange={(value) => updateSection("offers_faq", "apps_label", value)} maxLength={40} />
              <ContentField label="Games label" value={content.sections.offers_faq.games_label} onChange={(value) => updateSection("offers_faq", "games_label", value)} maxLength={40} />
              <ContentField label="Surveys label" value={content.sections.offers_faq.surveys_label} onChange={(value) => updateSection("offers_faq", "surveys_label", value)} maxLength={40} />
              <ContentField label="FAQ eyebrow" value={content.sections.offers_faq.faq_eyebrow} onChange={(value) => updateSection("offers_faq", "faq_eyebrow", value)} maxLength={100} />
              <ContentField label="FAQ title" value={content.sections.offers_faq.faq_title} onChange={(value) => updateSection("offers_faq", "faq_title", value)} maxLength={160} />
            </div>
            {content.sections.offers_faq.faq_items.map((item, index) => (
              <div className="site-content-fields" key={index}>
                <ContentField label={`FAQ ${index + 1} question`} value={item.question} onChange={(value) => updateSection("offers_faq", "faq_items", content.sections.offers_faq.faq_items.map((entry, itemIndex) => itemIndex === index ? { ...entry, question: value } : entry))} maxLength={180} />
                <ContentField label={`FAQ ${index + 1} answer`} value={item.answer} onChange={(value) => updateSection("offers_faq", "faq_items", content.sections.offers_faq.faq_items.map((entry, itemIndex) => itemIndex === index ? { ...entry, answer: value } : entry))} multiline maxLength={1000} />
              </div>
            ))}
          </EditorCard>

          <EditorCard title="Live offer catalog heading">
            {sectionLayout("catalog", content.sections.catalog)}
            <div className="site-content-fields">
              <ContentField label="Eyebrow" value={content.sections.catalog.eyebrow} onChange={(value) => updateSection("catalog", "eyebrow", value)} maxLength={100} />
              <ContentField label="Title" value={content.sections.catalog.title} onChange={(value) => updateSection("catalog", "title", value)} maxLength={120} />
              <ContentField label="Description" value={content.sections.catalog.description} onChange={(value) => updateSection("catalog", "description", value)} multiline maxLength={500} />
            </div>
          </EditorCard>

          <EditorCard title="Tutorial section heading">
            {sectionLayout("tutorials", content.sections.tutorials)}
            <div className="site-content-fields">
              <ContentField label="Eyebrow" value={content.sections.tutorials.eyebrow} onChange={(value) => updateSection("tutorials", "eyebrow", value)} maxLength={100} />
              <ContentField label="Title" value={content.sections.tutorials.title} onChange={(value) => updateSection("tutorials", "title", value)} maxLength={120} />
              <ContentField label="Description" value={content.sections.tutorials.description} onChange={(value) => updateSection("tutorials", "description", value)} multiline maxLength={500} />
            </div>
          </EditorCard>

          <EditorCard title="Footer">
            {sectionLayout("footer", content.sections.footer)}
            <div className="site-content-fields">
              {footerTextFields.map((key) => (
                  <ContentField
                    key={key}
                    label={key.replaceAll("_", " ")}
                    value={content.sections.footer[key]}
                    onChange={(value) => updateFooter(key, value)}
                    multiline={key === "description" || key === "disclaimer"}
                    maxLength={500}
                  />
              ))}
            </div>
          </EditorCard>

          <div className="site-content-save-bar">
            <span>Save to publish all page copy and branding.</span>
            <Button type="submit" disabled={saving || Boolean(uploading)}>
              {saving ? <RefreshCw size={15} /> : <Check size={15} />}
              {saving ? "Saving…" : "Save all changes"}
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}
