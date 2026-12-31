export type SectionLayout = {
  visible: boolean;
  sort_order: number;
};

export type SiteContent = {
  brand: {
    site_name: string;
    header_logo_url: string | null;
    footer_logo_url: string | null;
    favicon_url: string | null;
    hero_image_url: string | null;
    hero_image_alt: string;
  };
  header: {
    home_label: string;
    offers_label: string;
    how_it_works_label: string;
    faq_label: string;
    tutorials_label: string;
    login_label: string;
    register_label: string;
  };
  sections: {
    hero: SectionLayout & {
      badge: string;
      title_line_one: string;
      title_line_two: string;
      title_highlight: string;
      description: string;
      primary_button_label: string;
      primary_button_url: string;
      secondary_button_label: string;
      secondary_button_url: string;
      trust_points: string[];
    };
    stats: SectionLayout & {
      registered_users_label: string;
      rating_value: string;
      rating_label: string;
      trust_value: string;
      trust_label: string;
    };
    packages: SectionLayout & {
      eyebrow: string;
      title: string;
      description: string;
      details_link_label: string;
    };
    how_it_works: SectionLayout & {
      eyebrow: string;
      title: string;
      description: string;
      steps: { title: string; description: string }[];
    };
    offers_faq: SectionLayout & {
      offers_eyebrow: string;
      offers_title: string;
      offers_description: string;
      offers_button_label: string;
      apps_label: string;
      games_label: string;
      surveys_label: string;
      faq_eyebrow: string;
      faq_title: string;
      faq_items: { question: string; answer: string }[];
    };
    catalog: SectionLayout & {
      eyebrow: string;
      title: string;
      description: string;
    };
    tutorials: SectionLayout & {
      eyebrow: string;
      title: string;
      description: string;
    };
    footer: SectionLayout & {
      tagline: string;
      description: string;
      explore_heading: string;
      browse_offers_label: string;
      trust_center_label: string;
      packages_label: string;
      how_it_works_label: string;
      account_heading: string;
      create_account_label: string;
      login_label: string;
      faq_label: string;
      policies_heading: string;
      terms_label: string;
      privacy_label: string;
      reward_policy_label: string;
      withdrawal_policy_label: string;
      disclaimer: string;
    };
  };
};

export const defaultSiteContent: SiteContent = {
  brand: {
    site_name: "WorkBit",
    header_logo_url: null,
    footer_logo_url: null,
    favicon_url: null,
    hero_image_url: null,
    hero_image_alt: "WorkBit rewards dashboard preview",
  },
  header: {
    home_label: "Home",
    offers_label: "Offers",
    how_it_works_label: "How it works",
    faq_label: "FAQ",
    tutorials_label: "Tutorials",
    login_label: "Login",
    register_label: "Register",
  },
  sections: {
    hero: {
      visible: true,
      sort_order: 10,
      badge: "A SMART WAY TO EARN",
      title_line_one: "Make your",
      title_line_two: "next task",
      title_highlight: "count.",
      description: "Start for free and discover flexible offers, from app tasks to surveys. Complete eligible tasks and track provider-verified rewards.",
      primary_button_label: "Get Started",
      primary_button_url: "/register",
      secondary_button_label: "Explore Offers",
      secondary_button_url: "/offers",
      trust_points: ["No purchase required", "Provider verified", "Track every reward"],
    },
    stats: {
      visible: true,
      sort_order: 20,
      registered_users_label: "Registered users",
      rating_value: "Not published",
      rating_label: "User rating",
      trust_value: "Provider verified",
      trust_label: "Trust & safety",
    },
    packages: {
      visible: true,
      sort_order: 30,
      eyebrow: "CHOOSE YOUR ACCESS",
      title: "Optional Packages",
      description: "Packages are optional. Offers and earnings depend on eligibility and provider confirmation.",
      details_link_label: "Package details",
    },
    how_it_works: {
      visible: true,
      sort_order: 40,
      eyebrow: "SIMPLE BY DESIGN",
      title: "From offer to verified reward",
      description: "Know what happens at each step, before you get started.",
      steps: [
        { title: "Choose an offer", description: "Explore opportunities available for your country and device." },
        { title: "Complete the task", description: "Follow the offer requirements and complete the activity." },
        { title: "Get verified", description: "The provider confirms the conversion before WorkBit records a reward." },
        { title: "Track your reward", description: "See pending and available amounts in your account ledger." },
      ],
    },
    offers_faq: {
      visible: true,
      sort_order: 50,
      offers_eyebrow: "MORE WAYS TO EARN",
      offers_title: "Offers to explore",
      offers_description: "Find eligible tasks for your country and device, then track verified rewards in one place.",
      offers_button_label: "Explore all offers",
      apps_label: "Apps",
      games_label: "Games",
      surveys_label: "Surveys",
      faq_eyebrow: "FREQUENTLY ASKED QUESTIONS",
      faq_title: "Know what is pending. Know what is available.",
      faq_items: [
        { question: "When does a reward appear?", answer: "After a provider reports a conversion and it passes server-side validation, WorkBit records the reward decision. Some rewards may remain pending." },
        { question: "Can every offer be completed?", answer: "Availability and requirements vary by provider, country, and device. Review the offer details before starting." },
        { question: "Does completing a task guarantee payment?", answer: "No. The provider must confirm the conversion and the reward must satisfy the applicable policy." },
        { question: "Do I need to buy a package to start?", answer: "No. You can explore and complete eligible provider offers without purchasing a package. Packages are optional." },
        { question: "Where can I see reward activity?", answer: "Sign in to view wallet balances, reward decisions, and ledger transactions associated with your account." },
      ],
    },
    catalog: {
      visible: true,
      sort_order: 60,
      eyebrow: "LIVE FROM THE CATALOG",
      title: "Offers to explore",
      description: "Live offers from enabled providers, tailored to your account and country.",
    },
    tutorials: {
      visible: true,
      sort_order: 70,
      eyebrow: "OUR TUTORIALS",
      title: "Learn how WorkBit works",
      description: "Quick guides to help you get started and make the most of WorkBit.",
    },
    footer: {
      visible: true,
      sort_order: 80,
      tagline: "Work. Complete. Earn.",
      description: "A clearer way to track provider-verified rewards.",
      explore_heading: "Explore",
      browse_offers_label: "Browse offers",
      trust_center_label: "Trust center",
      packages_label: "Optional packages",
      how_it_works_label: "How it works",
      account_heading: "Your account",
      create_account_label: "Create account",
      login_label: "Log in",
      faq_label: "FAQs",
      policies_heading: "Policies",
      terms_label: "Terms of service",
      privacy_label: "Privacy policy",
      reward_policy_label: "Reward policy",
      withdrawal_policy_label: "Withdrawal policy",
      disclaimer: "Rewards depend on offer eligibility, provider validation, and applicable policy. No earnings are guaranteed.",
    },
  },
};
