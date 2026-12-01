import type { Metadata } from "next";
import { PolicyPage } from "../../components/policy-page";

export const metadata: Metadata = {
  title: "Reward Policy | WorkBit",
  description: "How WorkBit preserves historical reward and wallet records.",
};

export default function RewardPolicyPage() {
  return <PolicyPage policy="reward-policy" />;
}
