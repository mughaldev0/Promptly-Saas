import { AnimatedSearch } from "@/components/ui/animated-search";
export function IdeaSearch(props: {
  value: string;
  onChange: (value: string) => void;
  pending: boolean;
}) {
  return <AnimatedSearch {...props} />;
}
