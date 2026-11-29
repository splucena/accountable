import { useMemo } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { createAuthClient, type AuthClient } from "./lib/auth";
import { AuthProvider, useAuth } from "./lib/AuthProvider";
import { DashboardPage } from "./pages/DashboardPage";
import { PipelinePage } from "./pages/PipelinePage";
import { DealsPage } from "./pages/DealsPage";
import { DealPage } from "./pages/DealPage";
import { ContactsPage } from "./pages/ContactsPage";
import { ContactPage } from "./pages/ContactPage";
import { OrganizationsPage } from "./pages/OrganizationsPage";
import { OrganizationPage } from "./pages/OrganizationPage";
import { SignInPage } from "./pages/SignInPage";

function SignedInRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<DashboardPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="deals" element={<DealsPage />} />
        <Route path="deals/:id" element={<DealPage />} />
        <Route path="contacts" element={<ContactsPage />} />
        <Route path="contacts/:id" element={<ContactPage />} />
        <Route path="organizations" element={<OrganizationsPage />} />
        <Route path="organizations/:id" element={<OrganizationPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

/** Signed out, every address shows the sign-in screen and nothing else (R50). */
function Gate() {
  const { session, ready } = useAuth();
  if (!ready) return null;
  return session ? <SignedInRoutes /> : <SignInPage />;
}

/** `auth` is for tests, which pass a fake. */
export function App({ auth }: { auth?: AuthClient }) {
  const client = useMemo(() => auth ?? createAuthClient(), [auth]);
  return (
    <AuthProvider client={client}>
      <Gate />
    </AuthProvider>
  );
}
