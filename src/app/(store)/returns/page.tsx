import { policyMetadata } from "@/cms/policy-metadata";
import { PolicyView } from "@/components/cms/policy-page";

export const generateMetadata = () => policyMetadata("returns");

export default function Page() {
  return <PolicyView policy="returns" />;
}
