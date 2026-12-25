import { policyMetadata } from "@/cms/policy-metadata";
import { PolicyView } from "@/components/cms/policy-page";

export const generateMetadata = () => policyMetadata("privacy-policy");

export default function Page() {
  return <PolicyView policy="privacy-policy" />;
}
