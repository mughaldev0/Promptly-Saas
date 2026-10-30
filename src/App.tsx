import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { PublicLayout } from "@/components/layout/PublicLayout";
import Landing from "@/pages/Landing";
import Studio from "@/pages/Studio";
import Ideas from "@/pages/Ideas";
import Stacks from "@/pages/Stacks";
import { Pricing, FAQ, Guide, About, Contact } from "@/pages/Info";
import NotFound from "@/pages/NotFound";
import Login from "@/pages/auth/Login";
import Signup from "@/pages/auth/Signup";
import ForgotPassword from "@/pages/auth/ForgotPassword";
import ResetPassword from "@/pages/auth/ResetPassword";
import { AuthProvider } from "@/contexts/AuthContext";
import Docs from "@/pages/Docs";
import TokensPage from "@/pages/Tokens";
import BuilderPreview from "@/pages/BuilderPreview";
import DesignSystem from "@/pages/DesignSystem";

const App = () => (
  <AuthProvider>
  <TooltipProvider>
    <Sonner />
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/ideas" element={<Ideas />} />
          <Route path="/stacks" element={<Stacks />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/guide" element={<Guide />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
        </Route>
        <Route path="/studio" element={<Studio />} />
        <Route path="/tokens" element={<TokensPage />} />
        <Route path="/tokens/studio/builder" element={<BuilderPreview />} />
        {import.meta.env.DEV && <Route path="/design-system" element={<DesignSystem />} />}
        <Route path="/docs" element={<Docs />} />
        <Route path="/docs/:slug" element={<Docs />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </TooltipProvider>
  </AuthProvider>
);

export default App;
