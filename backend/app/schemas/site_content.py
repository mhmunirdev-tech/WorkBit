from urllib.parse import urlsplit

from pydantic import BaseModel, Field, field_validator


class BrandContent(BaseModel):
    site_name: str = Field(default="WorkBit", min_length=1, max_length=60)
    header_logo_url: str | None = Field(default=None, max_length=1024)
    footer_logo_url: str | None = Field(default=None, max_length=1024)
    favicon_url: str | None = Field(default=None, max_length=1024)
    hero_image_url: str | None = Field(default=None, max_length=1024)
    hero_image_alt: str = Field(
        default="WorkBit rewards dashboard preview",
        min_length=1,
        max_length=200,
    )

    @field_validator("header_logo_url", "footer_logo_url", "favicon_url", "hero_image_url")
    @classmethod
    def validate_asset_urls(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        value = value.strip()
        parsed = urlsplit(value)
        if parsed.scheme != "https" or not parsed.netloc:
            raise ValueError("Brand assets must use secure HTTPS URLs.")
        return value


class HeaderContent(BaseModel):
    home_label: str = "Home"
    offers_label: str = "Offers"
    how_it_works_label: str = "How it works"
    faq_label: str = "FAQ"
    tutorials_label: str = "Tutorials"
    login_label: str = "Login"
    register_label: str = "Register"


class SectionLayout(BaseModel):
    visible: bool = True
    sort_order: int = Field(ge=0, le=10000)


class HeroContent(SectionLayout):
    badge: str = "A SMART WAY TO EARN"
    title_line_one: str = "Make your"
    title_line_two: str = "next task"
    title_highlight: str = "count."
    description: str = "Start for free and discover flexible offers, from app tasks to surveys. Complete eligible tasks and track provider-verified rewards."
    primary_button_label: str = "Get Started"
    primary_button_url: str = "/register"
    secondary_button_label: str = "Explore Offers"
    secondary_button_url: str = "/offers"
    trust_points: list[str] = Field(
        default_factory=lambda: [
            "No purchase required",
            "Provider verified",
            "Track every reward",
        ],
        min_length=3,
        max_length=3,
    )

    @field_validator("primary_button_url", "secondary_button_url")
    @classmethod
    def validate_button_urls(cls, value: str) -> str:
        value = value.strip()
        if value.startswith("/") and not value.startswith("//") and "\\" not in value:
            return value
        parsed = urlsplit(value)
        if parsed.scheme == "https" and parsed.netloc:
            return value
        raise ValueError("Button links must be site paths or secure HTTPS URLs.")


class StatsContent(SectionLayout):
    registered_users_label: str = "Registered users"
    rating_value: str = "Not published"
    rating_label: str = "User rating"
    trust_value: str = "Provider verified"
    trust_label: str = "Trust & safety"


class PackagesContent(SectionLayout):
    eyebrow: str = "CHOOSE YOUR ACCESS"
    title: str = "Optional Packages"
    description: str = "Packages are optional. Offers and earnings depend on eligibility and provider confirmation."
    details_link_label: str = "Package details"


class StepContent(BaseModel):
    title: str
    description: str


class HowItWorksContent(SectionLayout):
    eyebrow: str = "SIMPLE BY DESIGN"
    title: str = "From offer to verified reward"
    description: str = "Know what happens at each step, before you get started."
    steps: list[StepContent] = Field(
        default_factory=lambda: [
            StepContent(title="Choose an offer", description="Explore opportunities available for your country and device."),
            StepContent(title="Complete the task", description="Follow the offer requirements and complete the activity."),
            StepContent(title="Get verified", description="The provider confirms the conversion before WorkBit records a reward."),
            StepContent(title="Track your reward", description="See pending and available amounts in your account ledger."),
        ],
        min_length=4,
        max_length=4,
    )


class FAQItem(BaseModel):
    question: str = Field(min_length=1, max_length=180)
    answer: str = Field(min_length=1, max_length=1000)


class OffersFAQContent(SectionLayout):
    offers_eyebrow: str = "MORE WAYS TO EARN"
    offers_title: str = "Offers to explore"
    offers_description: str = "Find eligible tasks for your country and device, then track verified rewards in one place."
    offers_button_label: str = "Explore all offers"
    apps_label: str = "Apps"
    games_label: str = "Games"
    surveys_label: str = "Surveys"
    faq_eyebrow: str = "FREQUENTLY ASKED QUESTIONS"
    faq_title: str = "Know what is pending. Know what is available."
    faq_items: list[FAQItem] = Field(
        default_factory=lambda: [
            FAQItem(question="When does a reward appear?", answer="After a provider reports a conversion and it passes server-side validation, WorkBit records the reward decision. Some rewards may remain pending."),
            FAQItem(question="Can every offer be completed?", answer="Availability and requirements vary by provider, country, and device. Review the offer details before starting."),
            FAQItem(question="Does completing a task guarantee payment?", answer="No. The provider must confirm the conversion and the reward must satisfy the applicable policy."),
            FAQItem(question="Do I need to buy a package to start?", answer="No. You can explore and complete eligible provider offers without purchasing a package. Packages are optional."),
            FAQItem(question="Where can I see reward activity?", answer="Sign in to view wallet balances, reward decisions, and ledger transactions associated with your account."),
        ],
        min_length=1,
        max_length=10,
    )


class CatalogContent(SectionLayout):
    eyebrow: str = "LIVE FROM THE CATALOG"
    title: str = "Offers to explore"
    description: str = "Live offers from enabled providers, tailored to your account and country."


class TutorialsContent(SectionLayout):
    eyebrow: str = "OUR TUTORIALS"
    title: str = "Learn how WorkBit works"
    description: str = "Quick guides to help you get started and make the most of WorkBit."


class FooterContent(SectionLayout):
    tagline: str = "Work. Complete. Earn."
    description: str = "A clearer way to track provider-verified rewards."
    explore_heading: str = "Explore"
    browse_offers_label: str = "Browse offers"
    trust_center_label: str = "Trust center"
    packages_label: str = "Optional packages"
    how_it_works_label: str = "How it works"
    account_heading: str = "Your account"
    create_account_label: str = "Create account"
    login_label: str = "Log in"
    faq_label: str = "FAQs"
    policies_heading: str = "Policies"
    terms_label: str = "Terms of service"
    privacy_label: str = "Privacy policy"
    reward_policy_label: str = "Reward policy"
    withdrawal_policy_label: str = "Withdrawal policy"
    disclaimer: str = "Rewards depend on offer eligibility, provider validation, and applicable policy. No earnings are guaranteed."


class LandingSectionsContent(BaseModel):
    hero: HeroContent = Field(default_factory=lambda: HeroContent(sort_order=10))
    stats: StatsContent = Field(default_factory=lambda: StatsContent(sort_order=20))
    packages: PackagesContent = Field(default_factory=lambda: PackagesContent(sort_order=30))
    how_it_works: HowItWorksContent = Field(default_factory=lambda: HowItWorksContent(sort_order=40))
    offers_faq: OffersFAQContent = Field(default_factory=lambda: OffersFAQContent(sort_order=50))
    catalog: CatalogContent = Field(default_factory=lambda: CatalogContent(sort_order=60))
    tutorials: TutorialsContent = Field(default_factory=lambda: TutorialsContent(sort_order=70))
    footer: FooterContent = Field(default_factory=lambda: FooterContent(sort_order=80))


class SiteContentPayload(BaseModel):
    brand: BrandContent = Field(default_factory=BrandContent)
    header: HeaderContent = Field(default_factory=HeaderContent)
    sections: LandingSectionsContent = Field(default_factory=LandingSectionsContent)
