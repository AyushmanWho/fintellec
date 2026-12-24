import { createBrowserRouter, Navigate } from "react-router";
import { SiteLayout } from "./SiteLayout";
import HomePage from "../pages/HomePage";
import { PrivacyPage, TermsPage } from "../pages/LegalPage";
import {
  ContactUsPage,
  DashboardPage,
  FounderPage,
  NotFoundPage,
  OnboardingPage,
  OurAppPage,
  SignInPage,
} from "../pages/ExperiencePages";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: SiteLayout,
    children: [
      { index: true, Component: HomePage },
      { path: "about", Component: FounderPage },
      { path: "founder", Component: FounderPage },
      { path: "contact", Component: ContactUsPage },
      { path: "app", Component: OurAppPage },
      { path: "signin", Component: SignInPage },
      { path: "onboarding", Component: OnboardingPage },
      { path: "dashboard", Component: DashboardPage },
      { path: "student", element: <Navigate to="/app" replace /> },
      { path: "business", element: <Navigate to="/app" replace /> },
      { path: "product", element: <Navigate to="/app" replace /> },
      { path: "how-it-works", element: <Navigate to="/about" replace /> },
      { path: "terms", Component: TermsPage },
      { path: "privacy", Component: PrivacyPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);

