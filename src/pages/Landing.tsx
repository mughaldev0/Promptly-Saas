import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Cloud, ArrowRight, ChevronRight, FileText, Calendar, Users, Zap, Globe, Lock, Sparkles, Home, FolderOpen, Clock, Star, Share2, Trash2, Search, User, Upload, Folder, Settings, Bell, ChevronDown, FolderPlus, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedGroup } from "@/components/ui/animated-group";
import { Feature197 } from "@/components/ui/accordion-feature-section";
import { BentoCard, BentoGrid } from "@/components/ui/bento-grid";
import { Testimonials } from "@/components/ui/testimonials-columns";
import cloudlyFiles from "@/assets/cloudly-files.png";
import cloudlyCalendar from "@/assets/cloudly-calendar.png";
import cloudlyTeam from "@/assets/cloudly-team.png";
import heroDashboardFrame from "@/assets/hero-dashboard-frame.png";
import heroCloudsBg from "@/assets/hero-clouds-bg.png";
import { SocialProofPill } from "@/components/ui/social-proof-pill";
import alexPortrait from "@/assets/social-proof-alex.asset.json";
import jordanPortrait from "@/assets/social-proof-jordan.asset.json";
import samPortrait from "@/assets/social-proof-sam.asset.json";
import taylorPortrait from "@/assets/social-proof-taylor.asset.json";
const socialProofAvatars = [
  { src: alexPortrait.url, alt: "Alex portrait", fallback: "AL" },
  { src: jordanPortrait.url, alt: "Jordan portrait", fallback: "JD" },
  { src: samPortrait.url, alt: "Sam portrait", fallback: "SM" },
  { src: taylorPortrait.url, alt: "Taylor portrait", fallback: "TY" },
];
const transitionVariants = {
  item: {
    hidden: {
      opacity: 0,
      filter: 'blur(12px)',
      y: 12
    },
    visible: {
      opacity: 1,
      filter: 'blur(0px)',
      y: 0,
      transition: {
        type: 'spring' as const,
        bounce: 0.3,
        duration: 1.5
      }
    }
  }
};
const trustedCompanies = ["Nvidia", "Figma", "Pixar", "Spotify", "Stripe", "Toyota", "Headspace"];
const accordionFeatures = [{
  id: 1,
  title: "Role · Context · Task",
  image: cloudlyFiles,
  description: "Tell the AI who to be, what it knows and exactly what to do. Structured prompts that get expert-level answers every time."
}, {
  id: 2,
  title: "Chain & Linked Prompts",
  image: cloudlyCalendar,
  description: "Break big jobs into research, outline, draft, review and polish steps — with prompts that pass outputs to each other."
}, {
  id: 3,
  title: "Prompt Variations",
  image: cloudlyTeam,
  description: "Concise, step-by-step, few-shot and critic versions of the same prompt, so you can test what works best."
}];
const testimonials = [{
  text: "Promptly changed how our team uses AI. Our outputs went from generic to genuinely useful overnight.",
  image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop",
  name: "Sarah Chen",
  role: "Product Manager"
}, {
  text: "The collaboration features are incredible. Chain prompting cut our content drafting time in half.",
  image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop",
  name: "Marcus Johnson",
  role: "Engineering Lead"
}, {
  text: "Finally, a prompt tool that actually makes sense. The AI stack suggestions saved us weeks of testing tools.",
  image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop",
  name: "Emily Rodriguez",
  role: "Legal Counsel"
}, {
  text: "We replaced our messy prompt docs with Promptly. Best decision we made this year.",
  image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop",
  name: "David Park",
  role: "CTO"
}, {
  text: "Everything runs in the browser, so our inputs stay private. That gives us peace of mind.",
  image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop",
  name: "Olivia Martinez",
  role: "Security Director"
}, {
  text: "Our remote team feels more connected than ever. Shared prompt ideas got everyone using AI the same way.",
  image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop",
  name: "James Wilson",
  role: "Operations Manager"
}, {
  text: "The onboarding was seamless. Our whole team was up and running in less than a day.",
  image: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&h=150&fit=crop",
  name: "Anna Thompson",
  role: "HR Director"
}, {
  text: "The linked prompts helped us build AI workflows that save hours each week.",
  image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop",
  name: "Michael Lee",
  role: "Customer Success"
}, {
  text: "Works great on my phone too. I generate prompts from anywhere now.",
  image: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop",
  name: "Rachel Kim",
  role: "CEO"
}];
const features = [{
  icon: FileText,
  title: "Role · Context · Task",
  description: "Structured prompts that tell the AI exactly what to do."
}, {
  icon: Calendar,
  title: "Chain prompting",
  description: "Step-by-step prompts that build on each other."
}, {
  icon: Users,
  title: "Variations",
  description: "Multiple versions of one prompt to test and compare."
}];
const bentoFeatures = [{
  Icon: FolderOpen,
  name: "Prompt Ideas Library",
  description: "Hundreds of ready-made starting points for marketing, coding, writing, business and more — search and use instantly.",
  href: "/signup",
  cta: "Get started",
  className: "lg:row-start-1 lg:row-end-3 lg:col-start-1 lg:col-end-2"
}, {
  Icon: Share2,
  name: "AI Stack Search",
  description: "Find the right AI tool for every job.",
  href: "/signup",
  cta: "Learn more",
  className: "lg:col-start-2 lg:col-end-3 lg:row-start-1 lg:row-end-2"
}, {
  Icon: Users,
  name: "Smart Suggestions",
  description: "Get AI tools suggested for your task.",
  href: "/signup",
  cta: "Learn more",
  className: "lg:col-start-2 lg:col-end-3 lg:row-start-2 lg:row-end-3"
}, {
  Icon: Lock,
  name: "Private by Design",
  description: "Your prompts stay in your browser.",
  href: "/signup",
  cta: "Learn more",
  className: "lg:col-start-3 lg:col-end-4 lg:row-start-1 lg:row-end-2"
}, {
  Icon: Zap,
  name: "Instant Generation",
  description: "Ready-to-paste prompts in one click.",
  href: "/signup",
  cta: "Try it now",
  className: "lg:col-start-3 lg:col-end-4 lg:row-start-2 lg:row-end-3"
}];
export default function Landing() {
  return <div className="overflow-hidden bg-background">
      {/* Hero Section */}
      {/* Pull hero background behind the fixed navbar (navbar lives in PublicLayout) */}
      <section className="relative overflow-hidden -mt-16 pt-16">
        {/* Realistic Cloud Background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img 
            src={heroCloudsBg} 
            alt="" 
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-70 dark:opacity-40"
          />
          {/* Top cloud accents */}
          <div className="absolute left-1/4 -top-20 w-[600px] h-[400px] bg-gradient-radial from-white/50 via-white/25 to-transparent rounded-full blur-3xl dark:from-white/25 dark:via-white/12" />
          <div className="absolute right-1/4 -top-16 w-[500px] h-[350px] bg-gradient-radial from-white/45 via-white/20 to-transparent rounded-full blur-3xl dark:from-white/22 dark:via-white/10" />
          <div className="absolute left-1/2 -translate-x-1/2 -top-10 w-[700px] h-[300px] bg-gradient-radial from-white/40 via-white/20 to-transparent rounded-full blur-2xl dark:from-white/20 dark:via-white/10" />
          {/* Left side cloud accent */}
          <div className="absolute -left-32 -top-10 w-[450px] h-[400px] bg-gradient-radial from-white/55 via-white/28 to-transparent rounded-full blur-3xl dark:from-white/28 dark:via-white/14" />
          <div className="absolute -left-32 top-20 w-[500px] h-[500px] bg-gradient-radial from-white/60 via-white/30 to-transparent rounded-full blur-3xl dark:from-white/30 dark:via-white/15" />
          <div className="absolute -left-16 top-40 w-96 h-96 bg-gradient-radial from-white/50 via-white/25 to-transparent rounded-full blur-2xl dark:from-white/25 dark:via-white/10" />
          <div className="absolute left-10 top-64 w-72 h-72 bg-gradient-radial from-white/40 via-white/20 to-transparent rounded-full blur-xl dark:from-white/20 dark:via-white/8" />
          {/* Right side cloud accent */}
          <div className="absolute -right-32 -top-10 w-[450px] h-[400px] bg-gradient-radial from-white/55 via-white/28 to-transparent rounded-full blur-3xl dark:from-white/28 dark:via-white/14" />
          <div className="absolute -right-32 top-24 w-[500px] h-[500px] bg-gradient-radial from-white/60 via-white/30 to-transparent rounded-full blur-3xl dark:from-white/30 dark:via-white/15" />
          <div className="absolute -right-16 top-48 w-96 h-96 bg-gradient-radial from-white/50 via-white/25 to-transparent rounded-full blur-2xl dark:from-white/25 dark:via-white/10" />
          <div className="absolute right-10 top-72 w-72 h-72 bg-gradient-radial from-white/40 via-white/20 to-transparent rounded-full blur-xl dark:from-white/20 dark:via-white/8" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-transparent via-50% to-muted" />
        </div>

        <div className="relative pt-24 md:pt-[96px] overflow-x-hidden">
          <div className="absolute inset-0 -z-10 size-full [background:radial-gradient(125%_125%_at_50%_100%,transparent_0%,var(--color-background)_75%)]" />
          <div className="mx-auto max-w-7xl px-6">
            <div className="text-center sm:mx-auto lg:mr-auto lg:mt-0">
              <AnimatedGroup variants={transitionVariants}>
                {/* Announcement badge */}
                <Link to="/studio" className="group mx-auto flex w-fit items-center gap-2.5 rounded-full border border-border bg-muted dark:bg-muted/50 px-4 py-1.5 transition-all duration-300 hover:bg-accent dark:hover:bg-muted hover:shadow-[0_0_20px_-5px_hsl(var(--primary)/0.3)]">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                  <span className="text-primary font-medium text-sm">Prompt Studio is live</span>
                  <ChevronRight className="size-4 text-primary" />
                </Link>

                {/* Main Headline */}
                <h1 className="mt-8 text-balance text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground">
                  <span className="block">Better prompts,</span>
                  <span className="block mt-2">Better AI answers.</span>
                </h1>

                {/* Description */}
                <p className="mx-auto mt-8 max-w-2xl text-balance text-lg text-muted-foreground md:text-xl">
                  Promptly turns rough ideas into role, context and task prompts, chains, linked prompts and variations — plus suggestions on which AI tools to use.
                </p>

                {/* CTA Buttons */}
                <div className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
                  <Button size="lg" className="h-11 px-6 text-base bg-black hover:bg-black/90" asChild>
                    <Link to="/studio">
                      <span className="text-nowrap">Start generating free</span>
                    </Link>
                  </Button>
                  <Button size="lg" variant="ghost" className="h-11 px-6 text-base bg-muted hover:bg-muted/80 text-foreground" asChild>
                    <Link to="/ideas">
                      <span className="text-nowrap">Browse prompt ideas</span>
                    </Link>
                  </Button>
                </div>
                <div className="mt-7 flex justify-center">
                  <SocialProofPill prefix="Trusted by" highlight="60K+" suffix="developers and vibe coders." avatars={socialProofAvatars} />
                </div>
              </AnimatedGroup>

              {/* Hero Image/Screenshot */}
              <AnimatedGroup variants={{
              container: {
                visible: {
                  transition: {
                    staggerChildren: 0.05,
                    delayChildren: 0.75
                  }
                }
              },
              ...transitionVariants
            }}>
                {/* Exact uploaded screenshot */}
                <div className="relative mx-auto mt-16 sm:mt-20 w-full max-w-5xl md:max-w-[92vw] lg:max-w-6xl xl:max-w-7xl">
                  <img
                    src={heroDashboardFrame}
                    alt="Promptly studio in a browser frame"
                    loading="lazy"
                    className="h-auto w-full rounded-2xl border border-border/60 shadow-2xl shadow-foreground/5"
                  />
                </div>
              </AnimatedGroup>
            </div>
          </div>

          {/* Logo Cloud */}
          <motion.div initial={{
          opacity: 0,
          y: 20
        }} whileInView={{
          opacity: 1,
          y: 0
        }} viewport={{
          once: true
        }} transition={{
          duration: 0.6,
          delay: 0.2
        }} className="mx-auto mt-20 mb-8 max-w-5xl px-6">
            <div className="flex flex-col items-center">
              <p className="text-muted-foreground text-sm font-medium mb-8">
                Meet Our Customers
              </p>
              <div className="flex items-center justify-center flex-wrap gap-x-12 gap-y-8">
                {[{
                src: "https://cdn.worldvectorlogo.com/logos/nvidia-image-logo.svg",
                alt: "Nvidia",
                height: "h-8"
              }, {
                src: "https://upload.wikimedia.org/wikipedia/commons/3/33/Figma-logo.svg",
                alt: "Figma",
                height: "h-6"
              }, {
                src: "https://cdn.worldvectorlogo.com/logos/samsung-8.svg",
                alt: "Samsung",
                height: "h-5"
              }, {
                src: "https://upload.wikimedia.org/wikipedia/commons/2/26/Spotify_logo_with_text.svg",
                alt: "Spotify",
                height: "h-7"
              }, {
                src: "https://upload.wikimedia.org/wikipedia/commons/b/ba/Stripe_Logo%2C_revised_2016.svg",
                alt: "Stripe",
                height: "h-8"
              }, {
                src: "https://upload.wikimedia.org/wikipedia/commons/0/0e/Shopify_logo_2018.svg",
                alt: "Shopify",
                height: "h-7"
              }, {
                src: "/logos/google.svg",
                alt: "Google",
                height: "h-8"
              }].map((logo, index) => <motion.img key={logo.alt} src={logo.src} alt={logo.alt} className={`${logo.height} w-auto opacity-60 hover:opacity-80 transition-opacity grayscale`} initial={{
                opacity: 0,
                y: 10
              }} whileInView={{
                opacity: 0.6,
                y: 0
              }} viewport={{
                once: true
              }} transition={{
                duration: 0.4,
                delay: 0.3 + index * 0.1
              }} whileHover={{
                opacity: 0.8,
                scale: 1.05
              }} />)}
              </div>
            </div>
          </motion.div>
        </div>
      </section>
      {/* Bento Grid Section */}
      <section id="features" className="py-20 lg:py-28 bg-muted/40 dark:bg-muted/20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <motion.div initial={{
            opacity: 0,
            y: 20
          }} whileInView={{
            opacity: 1,
            y: 0
          }} viewport={{
            once: true
          }} className="text-center mb-12">
              <h2 className="text-4xl sm:text-5xl font-bold text-foreground mb-4">
                Everything you need
              </h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                A complete toolkit for writing, chaining and testing AI prompts.
              </p>
            </motion.div>
            <motion.div initial={{
            opacity: 0,
            y: 30
          }} whileInView={{
            opacity: 1,
            y: 0
          }} viewport={{
            once: true
          }} transition={{
            duration: 0.6,
            delay: 0.2
          }}>
              <BentoGrid className="">
                {bentoFeatures.map(feature => <BentoCard key={feature.name} {...feature} />)}
              </BentoGrid>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section - Accordion */}
      <Feature197 features={accordionFeatures} title="Every prompting technique in one place" description="From single prompts to multi-step chains, built for anyone who uses AI." />

      {/* Testimonials Section */}
      <Testimonials title="Testimonials" subtitle="Loved by AI users worldwide" description="See what our customers have to say about their experience with Promptly." testimonials={testimonials} />

      {/* Final CTA */}
      <section className="py-24 lg:py-32 bg-black">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{
          opacity: 0,
          y: 20
        }} whileInView={{
          opacity: 1,
          y: 0
        }} viewport={{
          once: true
        }} transition={{
          duration: 0.6
        }} className="max-w-3xl mx-auto text-center">
            <p className="text-sm font-medium text-background/50 uppercase tracking-widest mb-4">
              Ready to get started?
            </p>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-background tracking-tight mb-6">
              Prompt like a pro
            </h2>
            <p className="text-lg sm:text-xl text-background/60 mb-12 max-w-xl mx-auto leading-relaxed">
              Join thousands of creators, marketers and developers getting better results from AI.
            </p>

            <Button size="lg" className="h-11 px-10 text-base font-semibold bg-background text-foreground hover:bg-background/90 shadow-lg shadow-background/20" asChild>
              <Link to="/studio">
                Start for free
              </Link>
            </Button>
            
            <p className="mt-8 text-sm text-background/40">
              No credit card required · Free forever plan · Runs in your browser
            </p>
          </motion.div>
        </div>
      </section>
    </div>;
}